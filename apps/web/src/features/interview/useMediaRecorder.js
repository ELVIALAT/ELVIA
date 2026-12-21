// features/interview/useMediaRecorder.js
// Grabación 100% local en memoria del navegador (MediaRecorder + blob URLs).
// PRIVACIDAD B2B: ningún archivo de video ni audio sale del dispositivo del candidato;
// todos los streams y objectURLs se revocan al reiniciar o desmontar.
import { useState, useRef, useCallback, useEffect } from 'react'

function pickSupportedMimeType(tieneVideo) {
  if (typeof MediaRecorder === 'undefined') return ''
  const candidatos = tieneVideo
    ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
    : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
  return candidatos.find((t) => MediaRecorder.isTypeSupported?.(t)) || ''
}

export function useMediaRecorder() {
  const [camaraActiva, setCamaraActiva] = useState(false)
  const [camaraError, setCamaraError]   = useState('')
  const [grabando, setGrabando]         = useState(false)
  const [duracionActual, setDuracionActual] = useState(0)
  // Mapa { [preguntaIdx]: { url, duracionSeg, tieneVideo, mimeType, ext } }
  const [grabaciones, setGrabaciones]   = useState({})

  const streamRef       = useRef(null)
  const recorderRef     = useRef(null)
  const chunksRef       = useRef([])
  const startTimeRef    = useRef(0)
  const timerRef        = useRef(null)
  const activeIdxRef    = useRef(null)
  const grabacionesRef  = useRef({})
  const videoPreviewRef = useRef(null)

  useEffect(() => { grabacionesRef.current = grabaciones }, [grabaciones])

  // Vincular el MediaStream al elemento <video> cuando el nodo monta o cambia camaraActiva
  const attachPreview = useCallback((videoEl) => {
    videoPreviewRef.current = videoEl
    if (videoEl && streamRef.current) {
      videoEl.muted = true
      videoEl.playsInline = true
      videoEl.setAttribute('playsinline', '')
      videoEl.srcObject = streamRef.current
      videoEl.play?.().catch(() => {})
    }
  }, [])

  // Garantiza re-vincular srcObject tras re-renders o cambios de pregunta en Safari/Chrome
  useEffect(() => {
    const videoEl = videoPreviewRef.current
    if (camaraActiva && videoEl && streamRef.current && videoEl.srcObject !== streamRef.current) {
      videoEl.muted = true
      videoEl.playsInline = true
      videoEl.setAttribute('playsinline', '')
      videoEl.srcObject = streamRef.current
      videoEl.play?.().catch(() => {})
    }
  }, [camaraActiva])

  const detenerStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null
    }
    setCamaraActiva(false)
  }, [])

  const activarCamara = useCallback(async () => {
    setCamaraError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamaraError('Tu navegador no soporta acceso a cámara/micrófono.')
      return false
    }
    const intentos = [
      { video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' }, audio: true },
      { video: { facingMode: 'user' }, audio: false },
      { video: true, audio: false },
    ]
    let lastErr = null
    for (const constraints of intentos) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints)
        const videoTrack = stream.getVideoTracks?.()[0]
        if (videoTrack) {
          videoTrack.onended = () => {
            streamRef.current = null
            setCamaraActiva(false)
          }
        }
        streamRef.current = stream
        setCamaraActiva(true)
        if (videoPreviewRef.current) {
          videoPreviewRef.current.muted = true
          videoPreviewRef.current.playsInline = true
          videoPreviewRef.current.setAttribute('playsinline', '')
          videoPreviewRef.current.srcObject = stream
          videoPreviewRef.current.play?.().catch(() => {})
        }
        return true
      } catch (err) {
        lastErr = err
        // Si el usuario denegó explícitamente el permiso, no reintentar
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') break
      }
    }
    const err = lastErr
    const msg = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError'
      ? 'Permiso de cámara/micrófono denegado. Revisa el candado en la barra de dirección y recarga.'
      : err?.name === 'NotFoundError'
        ? 'No se detectó cámara conectada. Puedes practicar usando solo micrófono o texto.'
        : err?.name === 'NotReadableError'
          ? 'Tu cámara está siendo usada por otra aplicación (como Zoom, Teams o Meet). Ciérrala ahí e intenta de nuevo.'
          : `No se pudo activar la cámara (${err?.name || 'Error'}).`
    setCamaraError(msg)
    setCamaraActiva(false)
    return false
  }, [])

  const desactivarCamara = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try { recorderRef.current.stop() } catch { /* noop */ }
    }
    detenerStream()
  }, [detenerStream])

  const iniciarGrabacion = useCallback(async (preguntaIdx) => {
    if (typeof MediaRecorder === 'undefined') return false
    if (recorderRef.current && recorderRef.current.state !== 'inactive') return true

    let recStream = streamRef.current
    let tieneVideo = Boolean(recStream && recStream.getVideoTracks().some((t) => t.readyState === 'live'))
    let tempAudioStream = null

    // Si la cámara está apagada, intentamos capturar solo audio local para autoevaluación
    if (!recStream && navigator.mediaDevices?.getUserMedia) {
      try {
        tempAudioStream = await navigator.mediaDevices.getUserMedia({ audio: true })
        recStream = tempAudioStream
        tieneVideo = false
      } catch {
        return false
      }
    }
    if (!recStream) return false

    const mimeType = pickSupportedMimeType(tieneVideo)
    let recorder
    try {
      recorder = mimeType ? new MediaRecorder(recStream, { mimeType }) : new MediaRecorder(recStream)
    } catch {
      if (tempAudioStream) tempAudioStream.getTracks().forEach((t) => t.stop())
      return false
    }

    chunksRef.current = []
    activeIdxRef.current = preguntaIdx
    startTimeRef.current = Date.now()
    setDuracionActual(0)
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setDuracionActual(Math.round((Date.now() - startTimeRef.current) / 1000))
    }, 500)

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
    }

    recorder.onstop = () => {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
      if (tempAudioStream) tempAudioStream.getTracks().forEach((t) => t.stop())
      setGrabando(false)

      const duracionSeg = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000))
      const idx = activeIdxRef.current
      if (chunksRef.current.length === 0 || idx === null || idx === undefined) return

      const finalMime = recorder.mimeType || mimeType || (tieneVideo ? 'video/webm' : 'audio/webm')
      const blob = new Blob(chunksRef.current, { type: finalMime })
      const url = URL.createObjectURL(blob)
      const ext = finalMime.includes('mp4') ? 'mp4' : 'webm'

      setGrabaciones((prev) => {
        if (prev[idx]?.url) URL.revokeObjectURL(prev[idx].url)
        return { ...prev, [idx]: { url, duracionSeg, tieneVideo, mimeType: finalMime, ext } }
      })
    }

    recorderRef.current = recorder
    recorder.start(500)
    setGrabando(true)
    return true
  }, [])

  const detenerGrabacion = useCallback(() => {
    const elapsed = startTimeRef.current
      ? Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000))
      : 0
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try { recorderRef.current.stop() } catch { /* noop */ }
    } else {
      setGrabando(false)
    }
    return elapsed
  }, [])

  const descargarClip = useCallback((preguntaIdx, cargo = 'Entrevista') => {
    const clip = grabacionesRef.current[preguntaIdx]
    if (!clip?.url) return
    const safeCargo = String(cargo || 'Entrevista').replace(/[^a-zA-Z0-9\s-]/g, '').trim().replace(/\s+/g, '_')
    const a = document.createElement('a')
    a.href = clip.url
    a.download = `ELVIA_${safeCargo}_Pregunta_${preguntaIdx + 1}.${clip.ext || 'webm'}`
    a.click()
  }, [])

  const limpiarGrabaciones = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try { recorderRef.current.stop() } catch { /* noop */ }
    }
    detenerStream()
    Object.values(grabacionesRef.current).forEach((g) => {
      if (g?.url) URL.revokeObjectURL(g.url)
    })
    setGrabaciones({})
    setGrabando(false)
    setDuracionActual(0)
  }, [detenerStream])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try { recorderRef.current.stop() } catch { /* noop */ }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
      }
      Object.values(grabacionesRef.current).forEach((g) => {
        if (g?.url) URL.revokeObjectURL(g.url)
      })
    }
  }, [])

  const getVideoElement = useCallback(() => videoPreviewRef.current, [])
  const getStream       = useCallback(() => streamRef.current, [])

  return {
    camaraActiva,
    camaraError,
    grabando,
    duracionActual,
    grabaciones,
    attachPreview,
    activarCamara,
    desactivarCamara,
    iniciarGrabacion,
    detenerGrabacion,
    descargarClip,
    limpiarGrabaciones,
    getVideoElement,
    getStream,
  }
}
