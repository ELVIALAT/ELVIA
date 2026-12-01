// features/interview/useEntrevista.js
// Estado, refs, efectos (TTS premium OpenAI + fallback navegador, STT/reconocimiento
// de voz, carga de CV base y vacantes) y handlers del Simulador de Entrevista,
// extraídos VERBATIM desde pages/Entrevista.jsx. Persistencia intacta:
// localStorage['entrevista_muted'] y sessionStorage['entrevista_prefill'] (NO tocar).
// EntrevistaApp llama useEntrevista() y provee el resultado por EntrevistaContext.
import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useProfile } from '../../context/ProfileContext'
import { entrevistaApi } from './api'
import { api } from '../../services/api'
import { useTrackEvent } from '../../hooks/useTrackEvent'
import { getEntrevistadorMeta } from './constants'
import { useMediaRecorder } from './useMediaRecorder'
import { analizarEntregaRespuesta, resumirEntregaGlobal } from './speechMetrics'
import { analizarFrameLocal, medirRuidoAmbiental, capturarSnapshotJpeg } from './environmentCheck'

export function useEntrevista() {
  const { user } = useAuth()
  const { jpData } = useProfile()
  const navigate = useNavigate()
  const track = useTrackEvent()

  // Paso: 'setup' | 'entrevista' | 'feedback'
  const [paso, setPaso]           = useState('setup')
  const [vacantesGuardadas, setVacantesGuardadas] = useState([])
  const [vacanteSel, setVacanteSel] = useState(null) // vacante seleccionada de guardadas

  // Config
  const [empresa, setEmpresa]             = useState('')
  const [cargo, setCargo]                 = useState('')
  const [entrevistador, setEntrevistador] = useState('HR')
  const [descripcion, setDescripcion]     = useState('')
  const [numPreguntas, setNumPreguntas]   = useState(10)
  const [tipoFeedback, setTipoFeedback]   = useState('final')

  // Entrevista
  const [preguntas, setPreguntas]         = useState([])
  const [preguntaIdx, setPreguntaIdx]     = useState(0)
  const [respuestas, setRespuestas]       = useState([])
  const [inputRespuesta, setInputRespuesta] = useState('')
  const [escuchando, setEscuchando]       = useState(false)
  const [hablando, setHablando]           = useState(false)
  const [nivelVoz, setNivelVoz]           = useState(0)
  const [muted, setMuted]                 = useState(() => localStorage.getItem('entrevista_muted') === '1')
  const [feedbackInmediato, setFeedbackInmediato] = useState(null)
  const [loadingFeedbackInm, setLoadingFeedbackInm] = useState(false)
  const [duraciones, setDuraciones]       = useState({})
  const [metricasEntrega, setMetricasEntrega] = useState({})
  const [entornoLocal, setEntornoLocal]   = useState(null)
  const [entornoIA, setEntornoIA]         = useState(null)
  const [loadingEntornoLocal, setLoadingEntornoLocal] = useState(false)
  const [loadingEntornoIA, setLoadingEntornoIA]       = useState(false)
  const [errorEntorno, setErrorEntorno]   = useState('')

  const recorder = useMediaRecorder()
  const audioCtxRef = useRef(null)
  const rafVozRef   = useRef(null)
  const synthWaveRef = useRef(null)
  const respuestaStartRef = useRef(0)
  const ttsBackendFallidoRef = useRef(false)

  // Estados de carga
  const [loadingPreguntas, setLoadingPreguntas] = useState(false)
  const [loadingEval, setLoadingEval]           = useState(false)
  const [error, setError]                       = useState('')

  // Feedback final
  const [evaluacion, setEvaluacion] = useState(null)
  const [guardadoEnPipeline, setGuardadoEnPipeline] = useState(false)

  const [respuestaCorta, setRespuestaCorta] = useState(false)
  const [confirmSalir, setConfirmSalir]     = useState(false)
  const [activeBrowserTab, setActiveBrowserTab] = useState('chrome')
  const [cvBase, setCvBase]                 = useState('')
  // Brave bloquea Speech Recognition por política de privacidad
  const esBrave = typeof navigator !== 'undefined' && navigator.brave?.isBrave != null
  const recognitionRef = useRef(null)
  const textareaRef    = useRef(null)
  const vocesRef       = useRef([])
  const audioRef       = useRef(null)   // <audio> para la voz premium (OpenAI TTS)

  // Cargar CV Base (tipo=optimize sin subtipo especial ni reportes JSON) para contexto de entrevista
  useEffect(() => {
    if (!user) return
    const SUBTIPOS_EXCLUIDOS = [
      'infografia_proyecto',
      'linkedin_analysis',
      'entrevista_simulada',
      'reporte_compensacion',
      'reporte_gastos',
      'desde_cero',
    ]
    entrevistaApi.getCvBase(user.id).then(({ data }) => {
      const base = (data || []).find(r => {
        const subtipo = (typeof r.metadata === 'string' ? JSON.parse(r.metadata) : r.metadata)?.subtipo
        if (SUBTIPOS_EXCLUIDOS.includes(subtipo) || r.tipo === 'match') return false
        const raw = String(r.contenido || '').trim()
        if (!raw) return false
        if (raw.startsWith('{')) {
          try {
            const p = JSON.parse(raw)
            return Boolean(p?.contenido_cv || p?.cv_text || p?.texto)
          } catch { return false }
        }
        return true
      })
      if (base?.contenido) {
        try {
          const parsed = typeof base.contenido === 'string' ? JSON.parse(base.contenido) : base.contenido
          const texto = parsed?.contenido_cv || parsed?.cv_text || parsed?.texto || ''
          setCvBase(typeof texto === 'string' ? texto : JSON.stringify(texto))
        } catch {
          if (typeof base.contenido === 'string') setCvBase(base.contenido)
        }
      }
    })
  }, [user])

  // Cargar vacantes guardadas con score ≥ 75 y título disponible
  useEffect(() => {
    if (!user) return
    entrevistaApi.getVacantesYChecks(user.id).then(({ saved, checks }) => {
      const checkMap = {}
      checks.forEach(c => { if (c.job_key) checkMap[c.job_key] = c.score })
      const filtradas = saved
        .filter(s => {
          const titulo = s.job_data?.title
          if (!titulo) return false
          const score = checkMap[s.job_key] ?? checkMap[s.id]
          return score !== undefined && score >= 75
        })
        .map(s => ({ ...s, score: checkMap[s.job_key] ?? checkMap[s.id] }))
      setVacantesGuardadas(filtradas)
    })
  }, [user])

  // Pre-cargar cargo objetivo desde el Gerente de Proyecto
  useEffect(() => {
    const cargoObjetivo = jpData?.perfil?.cargo_objetivo?.trim()
    if (cargoObjetivo) {
      setCargo(prev => prev || cargoObjetivo)
    }
  }, [jpData])

  // 6.1 — Auto-load job description from Pipeline (runs on every mount AND on location change)
  useEffect(() => {
    const prefill = sessionStorage.getItem('entrevista_prefill')
    if (prefill) {
      try {
        const data = JSON.parse(prefill)
        setEmpresa(data.empresa || '')
        setCargo(data.cargo || '')
        setDescripcion(data.descripcion || data.job_data?.full_description || data.job_data?.description || '')
        if (data.jobId) {
          setVacanteSel({ id: data.jobId })
        }
        sessionStorage.removeItem('entrevista_prefill')
      } catch {
        // silently ignore
      }
    }
  }) // sin dependencias → corre en cada render; sessionStorage.removeItem garantiza 1 sola ejecución efectiva

  // Seleccionar vacante guardada
  const seleccionarVacante = (v) => {
    setVacanteSel(v)
    setEmpresa(v.job_data?.company || '')
    setCargo(v.job_data?.title || '')
    setDescripcion(v.job_data?.full_description || v.job_data?.description || v.job_data?.snippet || '')
  }

  // ── Cargar voces disponibles + cleanup de audio/WebAudio al desmontar ───
  const detenerAnimacionVoz = () => {
    if (rafVozRef.current) { cancelAnimationFrame(rafVozRef.current); rafVozRef.current = null }
    if (synthWaveRef.current) { clearInterval(synthWaveRef.current); synthWaveRef.current = null }
    setNivelVoz(0)
  }

  useEffect(() => {
    const cargarVoces = () => { vocesRef.current = window.speechSynthesis?.getVoices() || [] }
    cargarVoces()
    window.speechSynthesis?.addEventListener('voiceschanged', cargarVoces)
    return () => {
      window.speechSynthesis?.removeEventListener('voiceschanged', cargarVoces)
      detenerAnimacionVoz()
      try { audioRef.current?.pause() } catch { /* noop */ }
      try { audioCtxRef.current?.close() } catch { /* noop */ }
      window.speechSynthesis?.cancel()
    }
  }, [])

  // Toggle mute (persistente en localStorage)
  const toggleMute = () => {
    setMuted(prev => {
      const next = !prev
      localStorage.setItem('entrevista_muted', next ? '1' : '0')
      if (next) detenerVoz()
      return next
    })
  }

  // Conecta Web Audio API AnalyserNode para mover labios/ondas del avatar con el audio real
  const iniciarAnalizadorAudio = (audioEl) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      const source = ctx.createMediaElementSource(audioEl)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.65
      source.connect(analyser)
      analyser.connect(ctx.destination)
      const buf = new Uint8Array(analyser.frequencyBinCount)

      const tick = () => {
        if (!audioRef.current || audioRef.current.paused || audioRef.current.ended) {
          setNivelVoz(0)
          return
        }
        analyser.getByteTimeDomainData(buf)
        let sum = 0
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128
          sum += v * v
        }
        const rms = Math.sqrt(sum / buf.length)
        setNivelVoz(Math.min(1, rms * 4.5))
        rafVozRef.current = requestAnimationFrame(tick)
      }
      rafVozRef.current = requestAnimationFrame(tick)
    } catch {
      // Fallback: onda suave mientras habla
      iniciarOndaSintetica()
    }
  }

  const iniciarOndaSintetica = () => {
    if (synthWaveRef.current) clearInterval(synthWaveRef.current)
    let phase = 0
    synthWaveRef.current = setInterval(() => {
      phase += 0.55
      const val = 0.35 + Math.abs(Math.sin(phase)) * 0.55
      setNivelVoz(val)
    }, 90)
  }

  // ── TTS premium (OpenAI) con voz diferenciada por entrevistador ─────────
  const leerEnVoz = async (texto, rolOverride = null) => {
    if (muted || !texto) return
    detenerVoz()
    // Si el TTS del backend ya respondió no disponible en esta sesión, usar voz del navegador directo sin repetir requests
    if (ttsBackendFallidoRef.current) {
      leerEnVozBrowser(texto)
      return
    }
    const meta = getEntrevistadorMeta(rolOverride || entrevistador)
    try {
      const accessToken = await entrevistaApi.getAccessToken()
      const rawUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3001').trim().replace(/\/+$/, '')
      const apiUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`
      const res = await fetch(`${apiUrl}/api/interview/tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ text: texto, voice: meta.voice }),
      })
      if (!res.ok) {
        if (res.status >= 500) ttsBackendFallidoRef.current = true
        throw new Error(`TTS ${res.status}`)
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      audioRef.current = audio
      audio.onplay  = () => { setHablando(true); iniciarAnalizadorAudio(audio) }
      audio.onended = () => { setHablando(false); detenerAnimacionVoz(); URL.revokeObjectURL(url) }
      audio.onerror = () => { setHablando(false); detenerAnimacionVoz(); URL.revokeObjectURL(url); leerEnVozBrowser(texto) }
      await audio.play()
    } catch {
      // Backend TTS no disponible → fallback a la voz del navegador
      leerEnVozBrowser(texto)
    }
  }

  // Detiene cualquier voz en curso (premium o navegador).
  const detenerVoz = () => {
    detenerAnimacionVoz()
    try { audioRef.current?.pause(); audioRef.current = null } catch { /* noop */ }
    window.speechSynthesis?.cancel()
    setHablando(false)
  }

  // ── Fallback: voz femenina neuronal del navegador (coherente con avatar ELVIA®) ──
  const leerEnVozBrowser = (texto) => {
    if (muted) return
    if (!window.speechSynthesis) return
    const voces = vocesRef.current

    const esLatam = v => /es-(MX|US|419|AR|CO|CL|PE)/i.test(v.lang)
    const esNeural = v => /Natural|Online|Neural/i.test(v.name)
    const esGoogle = v => /Google/i.test(v.name)
    const esEspanol = v => /^es/i.test(v.lang)
    const esVozMasculina = v => /\b(Jorge|Alonso|Ra[uú]l|Pablo|Diego|Emilio|Tom[aá]s|Gonzalo|[AÁ]lvaro|Carlos|Juan|Miguel|Dario|Gerardo|Male|Hombre)\b/i.test(v.name)
    const esFemenina = v => !esVozMasculina(v)

    const vozBuena =
         voces.find(v => esLatam(v) && esNeural(v) && esFemenina(v))
      || voces.find(v => esLatam(v) && esGoogle(v) && esFemenina(v))
      || voces.find(v => esEspanol(v) && esNeural(v) && esFemenina(v))
      || voces.find(v => esEspanol(v) && esGoogle(v) && esFemenina(v))
      || voces.find(v => esEspanol(v) && esFemenina(v))
      || voces.find(v => esLatam(v) && esNeural(v))
      || voces.find(v => esEspanol(v))

    if (!vozBuena) return

    window.speechSynthesis.cancel()
    const utt = new SpeechSynthesisUtterance(texto)
    utt.voice = vozBuena
    utt.lang  = vozBuena.lang
    utt.rate  = 0.95
    utt.pitch = 1.0
    utt.onstart = () => { setHablando(true); iniciarOndaSintetica() }
    utt.onend   = () => { setHablando(false); detenerAnimacionVoz() }
    utt.onerror = () => { setHablando(false); detenerAnimacionVoz() }
    window.speechSynthesis.speak(utt)
  }

  // ── Coach de entorno: Nivel 1 local ($0) + Nivel 2 opt-in (Claude Haiku Vision) ──
  const analizarEntornoLocal = async () => {
    const videoEl = recorder.getVideoElement()
    const stream = recorder.getStream()
    if (!videoEl && !stream) return null
    setErrorEntorno('')
    setLoadingEntornoLocal(true)
    try {
      const luz = videoEl ? analizarFrameLocal(videoEl) : null
      const ruido = stream ? await medirRuidoAmbiental(stream, 900) : null
      const resultado = { luz, ruido }
      setEntornoLocal(resultado)
      return resultado
    } finally {
      setLoadingEntornoLocal(false)
    }
  }

  // Dispara una medición local ($0) automática poco después de encender la cámara
  useEffect(() => {
    if (!recorder.camaraActiva) return
    const t = setTimeout(() => { analizarEntornoLocal() }, 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder.camaraActiva])

  const analizarEntornoConIA = async () => {
    const videoEl = recorder.getVideoElement()
    if (!videoEl) {
      setErrorEntorno('Enciende primero tu cámara para analizar el entorno.')
      return
    }
    setErrorEntorno('')
    setLoadingEntornoIA(true)
    try {
      const locales = entornoLocal || (await analizarEntornoLocal())
      const snapshot = capturarSnapshotJpeg(videoEl, 480, 0.62)
      if (!snapshot) {
        setErrorEntorno('Espera un segundo a que cargue la imagen de tu cámara e intenta de nuevo.')
        return
      }
      const res = await api.post('/api/interview/analizar-entorno', {
        consentimiento: true,
        imageBase64: snapshot,
        mediaType: 'image/jpeg',
        metricasLocales: locales
          ? {
              estadoRuido: locales.ruido?.estadoRuido,
              nivelRuidoDb: locales.ruido?.nivelRuidoDb ?? null,
              estadoLuz: locales.luz?.estadoLuz,
              brillo: locales.luz?.brillo ?? null,
              contraluz: Boolean(locales.luz?.contraluz),
            }
          : undefined,
      })
      setEntornoIA(res)
    } catch {
      setErrorEntorno('No pudimos completar el análisis visual ahora. Puedes seguir usando las lecturas locales de luz y audio.')
    } finally {
      setLoadingEntornoIA(false)
    }
  }

  // ── STT + Grabación local sincronizada ──────────────────────────────────
  const toggleEscucha = async () => {
    if (escuchando) {
      recognitionRef.current?.stop()
      const segs = recorder.detenerGrabacion()
      if (segs > 0) {
        setDuraciones((prev) => ({ ...prev, [preguntaIdx]: (prev[preguntaIdx] || 0) + segs }))
      }
      setEscuchando(false)
      return
    }

    setError('')

    try {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition
      if (!SR) { setError('Tu navegador no soporta reconocimiento de voz. Usa Chrome o Edge.'); return }

      // Verificar permiso explícitamente si no tenemos ya stream de cámara activo
      if (!recorder.camaraActiva) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          stream.getTracks().forEach(t => t.stop())
        } catch (err) {
          setError(`Micrófono inaccesible [${err?.name}]: ${err?.message}. Verifica el permiso en el candado de la barra de dirección y recarga.`)
          return
        }
      }

      // Detener TTS (premium o navegador) antes de escuchar
      detenerVoz()
      respuestaStartRef.current = Date.now()
      recorder.iniciarGrabacion(preguntaIdx)

      const rec = new SR()
      rec.lang = 'es-MX'
      rec.continuous = true
      rec.interimResults = true
      rec.onstart  = () => { setEscuchando(true); setError('') }
      rec.onresult = (e) => {
        let parcial = ''
        let final   = ''
        for (let i = 0; i < e.results.length; i++) {
          if (e.results[i].isFinal) final   += e.results[i][0].transcript + ' '
          else                       parcial += e.results[i][0].transcript
        }
        setInputRespuesta(prev => {
          const base = prev.endsWith('…') ? prev.slice(0, -1) : prev
          return (final || (base + parcial)).trim()
        })
      }
      rec.onend   = () => {
        setEscuchando(false)
        if (recorder.grabando) {
          const segs = recorder.detenerGrabacion()
          if (segs > 0) {
            setDuraciones((prev) => ({ ...prev, [preguntaIdx]: (prev[preguntaIdx] || 0) + segs }))
          }
        }
      }
      rec.onerror = (e) => {
        setEscuchando(false)
        recorder.detenerGrabacion()
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          setError('Micrófono bloqueado. Si usas Brave: desactiva Shields para este sitio. En Chrome: candado → Micrófono → Permitir y recarga.')
        } else if (e.error === 'no-speech') {
          setError('No se detectó voz. Asegúrate de hablar cerca del micrófono.')
        } else if (e.error === 'network') {
          setError('Error de red con el servicio de voz. Brave bloquea este servicio — prueba en Chrome o Edge.')
        } else {
          setError(`Error de micrófono [${e.error}]. Prueba en Chrome o Edge.`)
        }
      }
      try {
        rec.start()
        recognitionRef.current = rec
      } catch (err) {
        setEscuchando(false)
        recorder.detenerGrabacion()
        if (err?.name === 'InvalidStateError') {
          recognitionRef.current?.stop()
          setError('El micrófono ya estaba activo. Intenta de nuevo.')
        } else {
          setError(`No se pudo iniciar el micrófono [${err?.name}]: ${err?.message}`)
        }
      }
    } catch (err) {
      setEscuchando(false)
      recorder.detenerGrabacion()
      setError(`Error inesperado [${err?.name}]: ${err?.message}`)
    }
  }

  // ── Generar preguntas ──────────────────────────────────────────────────
  const iniciarEntrevista = async () => {
    if (!cargo.trim()) { setError('Escribe el cargo para continuar'); return }
    setError('')
    setLoadingPreguntas(true)
    track('feature_used', 'entrevista', { cargo, entrevistador })
    try {
      const { preguntas: qs } = await api.post('/api/interview/preguntas', {
        empresa, cargo, entrevistador, descripcion, numPreguntas,
        ...(cvBase ? { cv_base: cvBase } : {}),
      })
      setPreguntas(qs)
      setRespuestas(new Array(qs.length).fill(''))
      setPreguntaIdx(0)
      setFeedbackInmediato(null)
      setPaso('entrevista')
      setTimeout(() => leerEnVoz(qs[0].pregunta), 600)
    } catch {
      setError('Error al generar las preguntas. Intenta de nuevo.')
    } finally {
      setLoadingPreguntas(false)
    }
  }

  // ── Validar respuesta antes de avanzar ────────────────────────────────
  const MIN_CHARS = 30
  const validarRespuesta = () => {
    const txt = inputRespuesta.trim()
    if (!txt) { setError('Debes responder antes de continuar.'); return false }
    if (txt.length < MIN_CHARS) { setRespuestaCorta(true); return false }
    setRespuestaCorta(false)
    setError('')
    return true
  }

  // ── Guardar respuesta actual + métricas locales de entrega ───────────────
  const guardarRespuesta = () => {
    recognitionRef.current?.stop()
    let segsExtra = 0
    if (recorder.grabando) {
      segsExtra = recorder.detenerGrabacion()
    }
    const textoLimpio = inputRespuesta.trim()
    const durTotal = (duraciones[preguntaIdx] || 0) + segsExtra
    if (segsExtra > 0) {
      setDuraciones((prev) => ({ ...prev, [preguntaIdx]: durTotal }))
    }
    setMetricasEntrega((prev) => ({
      ...prev,
      [preguntaIdx]: analizarEntregaRespuesta(textoLimpio, durTotal),
    }))
    const nuevas = [...respuestas]
    nuevas[preguntaIdx] = textoLimpio
    setRespuestas(nuevas)
    return nuevas
  }

  // ── Siguiente pregunta ────────────────────────────────────────────────
  const siguientePregunta = async () => {
    if (!validarRespuesta()) return
    const nuevas = guardarRespuesta()
    setFeedbackInmediato(null)

    // Feedback por pregunta
    if (tipoFeedback === 'pregunta' && nuevas[preguntaIdx]) {
      setLoadingFeedbackInm(true)
      try {
        const res = await api.post('/api/interview/evaluar', {
          empresa, cargo, entrevistador,
          preguntas: [preguntas[preguntaIdx]],
          respuestas: [nuevas[preguntaIdx]],
          feedbackPorPregunta: true,
          ...(cvBase ? { cv_base: cvBase.slice(0, 6000) } : {}),
        })
        setFeedbackInmediato(res.detalle?.[0] || null)
      } catch {
        setError('No pudimos evaluar esta respuesta ahora. Puedes intentarlo de nuevo o continuar.')
      } finally { setLoadingFeedbackInm(false) }
    }

    if (feedbackInmediato || tipoFeedback === 'final') {
      const next = preguntaIdx + 1
      if (next >= preguntas.length) {
        await finalizarEntrevista(nuevas)
      } else {
        setPreguntaIdx(next)
        setInputRespuesta(nuevas[next] || '')
        setTimeout(() => leerEnVoz(preguntas[next].pregunta), 300)
      }
    }
  }

  const avanzarTraseFeedback = () => {
    setFeedbackInmediato(null)
    const next = preguntaIdx + 1
    if (next >= preguntas.length) {
      finalizarEntrevista(respuestas)
    } else {
      setPreguntaIdx(next)
      setInputRespuesta(respuestas[next] || '')
      setTimeout(() => leerEnVoz(preguntas[next].pregunta), 300)
    }
  }

  // ── Finalizar y evaluar ───────────────────────────────────────────────
  const finalizarEntrevista = async (resp = respuestas) => {
    detenerVoz()
    recognitionRef.current?.stop()
    if (recorder.grabando) recorder.detenerGrabacion()
    // Apagar cámara en vivo al salir de la sala, conservando los clips en memoria para autoevaluación
    recorder.desactivarCamara()
    // Asegurar métricas de entrega calculadas para todas las respuestas respondidas
    const metricasFinales = { ...metricasEntrega }
    resp.forEach((txt, idx) => {
      if (txt && !metricasFinales[idx]) {
        const dur = recorder.grabaciones[idx]?.duracionSeg || duraciones[idx] || 0
        metricasFinales[idx] = analizarEntregaRespuesta(txt, dur)
      }
    })
    setMetricasEntrega(metricasFinales)

    setLoadingEval(true)
    try {
      const resultado = await api.post('/api/interview/evaluar', {
        empresa, cargo, entrevistador, preguntas,
        respuestas: resp,
        feedbackPorPregunta: tipoFeedback === 'pregunta',
        ...(cvBase ? { cv_base: cvBase.slice(0, 6000) } : {}),
      })
      setEvaluacion(resultado)
      setPaso('feedback')
      // El reporte se guarda automáticamente en el backend (cv_results, TTL 14 días)
      setGuardadoEnPipeline(true)
    } catch {
      setError('Error al evaluar la entrevista.')
    } finally {
      setLoadingEval(false)
    }
  }

  const reiniciar = () => {
    detenerVoz()
    recognitionRef.current?.stop()
    recorder.limpiarGrabaciones()
    setPreguntas([]); setRespuestas([]); setPreguntaIdx(0)
    setInputRespuesta(''); setEvaluacion(null); setFeedbackInmediato(null)
    setDuraciones({}); setMetricasEntrega({})
    setEntornoLocal(null); setEntornoIA(null); setErrorEntorno('')
    setError('')
    setGuardadoEnPipeline(false)
    setConfirmSalir(false)
    setPaso('setup')
  }

  const resumenEntrega = useMemo(
    () => resumirEntregaGlobal(Object.values(metricasEntrega)),
    [metricasEntrega],
  )

  const preguntaActual = preguntas[preguntaIdx]
  const progreso = preguntas.length ? ((preguntaIdx) / preguntas.length) * 100 : 0

  // ── API expuesto por context (solo lo que consumen los componentes) ──────────
  return {
    // base
    user, navigate, textareaRef, esBrave, MIN_CHARS, preguntaActual, progreso,
    // estado
    paso, vacantesGuardadas, vacanteSel, empresa, cargo, entrevistador, descripcion,
    numPreguntas, tipoFeedback, preguntas, preguntaIdx, inputRespuesta,
    escuchando, hablando, nivelVoz, muted, feedbackInmediato, loadingFeedbackInm, loadingPreguntas,
    loadingEval, error, evaluacion, guardadoEnPipeline, respuestaCorta, confirmSalir,
    activeBrowserTab,
    // cámara local, grabaciones y métricas de comunicación
    camaraActiva: recorder.camaraActiva,
    camaraError: recorder.camaraError,
    grabando: recorder.grabando,
    duracionActual: recorder.duracionActual,
    grabaciones: recorder.grabaciones,
    metricasEntrega,
    resumenEntrega,
    attachPreview: recorder.attachPreview,
    activarCamara: recorder.activarCamara,
    desactivarCamara: recorder.desactivarCamara,
    descargarClip: recorder.descargarClip,
    // coach de entorno (Nivel 1 local + Nivel 2 opt-in IA)
    entornoLocal,
    entornoIA,
    loadingEntornoLocal,
    loadingEntornoIA,
    errorEntorno,
    analizarEntornoLocal,
    analizarEntornoConIA,
    // setters consumidos por componentes
    setConfirmSalir, setVacanteSel, setEmpresa, setCargo, setDescripcion, setEntrevistador,
    setNumPreguntas, setTipoFeedback, setInputRespuesta, setRespuestaCorta, setPreguntaIdx,
    setError, setActiveBrowserTab,
    // handlers
    seleccionarVacante, toggleMute, leerEnVoz, toggleEscucha, iniciarEntrevista,
    validarRespuesta, guardarRespuesta, siguientePregunta, avanzarTraseFeedback,
    finalizarEntrevista, reiniciar,
  }
}
