// features/interview/environmentCheck.js
// Nivel 1 ($0, 100% local en el navegador): análisis de iluminación/contraluz (Canvas 2D)
// y piso de ruido ambiental (Web Audio API AnalyserNode), más captura JPEG comprimida
// para el Nivel 2 opcional (Claude Haiku Vision, con consentimiento explícito).
import i18n from '../../i18n'
import './constants'

export function clasificarIluminacion({ brilloCentro = 128, brilloBorde = 128 } = {}) {
  const centro = Math.round(brilloCentro)
  const borde = Math.round(brilloBorde)
  const diffContraluz = borde - centro

  if (centro < 62) {
    return {
      estadoLuz: 'oscura',
      estado: 'mejorar',
      label: i18n.t('interview:environment.light.oscura.label'),
      brillo: centro,
      contraluz: diffContraluz > 55,
      sugerencia: i18n.t('interview:environment.light.oscura.suggestion'),
    }
  }

  if (diffContraluz > 55 && centro < 140) {
    return {
      estadoLuz: 'contraluz',
      estado: 'atencion',
      label: i18n.t('interview:environment.light.contraluz.label'),
      brillo: centro,
      contraluz: true,
      sugerencia: i18n.t('interview:environment.light.contraluz.suggestion'),
    }
  }

  if (centro > 225) {
    return {
      estadoLuz: 'sobreexpuesta',
      estado: 'atencion',
      label: i18n.t('interview:environment.light.sobreexpuesta.label'),
      brillo: centro,
      contraluz: false,
      sugerencia: i18n.t('interview:environment.light.sobreexpuesta.suggestion'),
    }
  }

  return {
    estadoLuz: 'optima',
    estado: 'ok',
    label: i18n.t('interview:environment.light.optima.label'),
    brillo: centro,
    contraluz: false,
    sugerencia: i18n.t('interview:environment.light.optima.suggestion'),
  }
}

export function clasificarRuidoAmbiental(rms = 0) {
  const val = Math.max(0, Number(rms) || 0)
  const db = Math.round(20 * Math.log10(Math.max(val, 1e-5)))

  if (val >= 0.08) {
    return {
      estadoRuido: 'alto',
      estado: 'mejorar',
      label: i18n.t('interview:environment.noise.alto.label'),
      nivelRuidoDb: db,
      sugerencia: i18n.t('interview:environment.noise.alto.suggestion'),
    }
  }

  if (val >= 0.03) {
    return {
      estadoRuido: 'moderado',
      estado: 'atencion',
      label: i18n.t('interview:environment.noise.moderado.label'),
      nivelRuidoDb: db,
      sugerencia: i18n.t('interview:environment.noise.moderado.suggestion'),
    }
  }

  return {
    estadoRuido: 'bajo',
    estado: 'ok',
    label: i18n.t('interview:environment.noise.bajo.label'),
    nivelRuidoDb: db,
    sugerencia: i18n.t('interview:environment.noise.bajo.suggestion'),
  }
}

// Analiza brillo y contraluz de un frame del <video> sin enviar nada a internet ($0)
export function analizarFrameLocal(videoEl) {
  if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) return null
  try {
    const w = 120
    const h = 68
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(videoEl, 0, 0, w, h)
    const { data } = ctx.getImageData(0, 0, w, h)

    let sumCentro = 0
    let countCentro = 0
    let sumBorde = 0
    let countBorde = 0

    const xMin = Math.floor(w * 0.3)
    const xMax = Math.floor(w * 0.7)
    const yMin = Math.floor(h * 0.18)
    const yMax = Math.floor(h * 0.72)

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4
        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
        if (x >= xMin && x <= xMax && y >= yMin && y <= yMax) {
          sumCentro += lum
          countCentro++
        } else {
          sumBorde += lum
          countBorde++
        }
      }
    }

    const brilloCentro = countCentro ? sumCentro / countCentro : 128
    const brilloBorde = countBorde ? sumBorde / countBorde : 128
    return clasificarIluminacion({ brilloCentro, brilloBorde })
  } catch {
    return null
  }
}

// Mide el piso de ruido ambiental del micrófono durante ~1s usando Web Audio API ($0)
export async function medirRuidoAmbiental(stream, duracionMs = 1000) {
  if (!stream || !stream.getAudioTracks?.().some((t) => t.readyState === 'live')) return null
  const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
  if (!AudioCtx) return null

  let ctx = null
  try {
    ctx = new AudioCtx()
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {})
    const source = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 512
    source.connect(analyser)

    const buf = new Uint8Array(analyser.fftSize)
    const muestras = []
    const pasos = Math.max(4, Math.round(duracionMs / 120))

    for (let i = 0; i < pasos; i++) {
      await new Promise((r) => setTimeout(r, 120))
      analyser.getByteTimeDomainData(buf)
      let sum = 0
      for (let j = 0; j < buf.length; j++) {
        const v = (buf[j] - 128) / 128
        sum += v * v
      }
      muestras.push(Math.sqrt(sum / buf.length))
    }

    // Usamos el percentil 35 para medir el piso ambiental sin sesgar por un sonido puntual
    muestras.sort((a, b) => a - b)
    const p35 = muestras[Math.floor(muestras.length * 0.35)] ?? 0
    return clasificarRuidoAmbiental(p35)
  } catch {
    return null
  } finally {
    try { await ctx?.close() } catch { /* noop */ }
  }
}

// Captura 1 snapshot JPEG ligero (480px ancho, ~15-35 KB) solo cuando el usuario hace opt-in
export function capturarSnapshotJpeg(videoEl, maxWidth = 480, quality = 0.62) {
  if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) return null
  try {
    const ratio = videoEl.videoHeight / videoEl.videoWidth
    const w = Math.min(maxWidth, videoEl.videoWidth)
    const h = Math.max(120, Math.round(w * ratio))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(videoEl, 0, 0, w, h)
    return canvas.toDataURL('image/jpeg', quality)
  } catch {
    return null
  }
}
