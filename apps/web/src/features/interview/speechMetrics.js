// features/interview/speechMetrics.js
// Analizador puro (100% cliente, cero PII saliente) de métricas de comunicación oral:
// duración, palabras por minuto (WPM) y muletillas frecuentes en español LATAM.

const MULETILLAS_PATTERNS = [
  { termino: 'o sea',        regex: /\bo\s+sea\b/gi },
  { termino: 'como que',     regex: /\bcomo\s+que\b/gi },
  { termino: 'este / estee', regex: /\bestee+\b|\b(?:^|[,.;:!?]\s*)este(?:\s*,|\s+pues|\s+yo|\s+en|\s+que)\b/gi },
  { termino: 'eh / ehh',     regex: /\beh+\b|\bemm+\b|\bmmm+\b/gi },
  { termino: 'básicamente',  regex: /\bb[aá]sicamente\b/gi },
  { termino: 'digamos',      regex: /\bdigamos\b/gi },
  { termino: 'literalmente', regex: /\bliteral(?:mente)?\b/gi },
  { termino: 'la verdad',    regex: /\bla\s+verdad\b/gi },
  { termino: 'pues',         regex: /\bpues\b/gi },
  { termino: 'tipo',         regex: /\btipo\s+(?:que|as[ií]|como)\b/gi },
]

export function contarPalabras(texto = '') {
  const limpio = String(texto || '').trim()
  if (!limpio) return 0
  return limpio.split(/\s+/).filter(Boolean).length
}

export function formatearDuracion(segundos = 0) {
  const s = Math.max(0, Math.round(Number(segundos) || 0))
  const min = Math.floor(s / 60)
  const rem = s % 60
  if (min === 0) return `${rem}s`
  return `${min}m ${String(rem).padStart(2, '0')}s`
}

/**
 * Analiza una respuesta individual a partir de su texto transcrito/escrito y su duración en segundos.
 */
export function analizarEntregaRespuesta(texto = '', duracionSeg = 0) {
  const palabras = contarPalabras(texto)
  const dur = Math.max(0, Math.round(Number(duracionSeg) || 0))
  const wpm = dur >= 5 && palabras > 0 ? Math.round((palabras / dur) * 60) : null

  let estadoRitmo = 'sin_datos'
  if (wpm !== null) {
    if (wpm < 105) estadoRitmo = 'lento'
    else if (wpm <= 165) estadoRitmo = 'optimo'
    else estadoRitmo = 'rapido'
  }

  const muletillas = []
  let totalMuletillas = 0
  const src = String(texto || '')
  for (const { termino, regex } of MULETILLAS_PATTERNS) {
    const matches = src.match(regex)
    if (matches && matches.length > 0) {
      muletillas.push({ termino, count: matches.length })
      totalMuletillas += matches.length
    }
  }
  muletillas.sort((a, b) => b.count - a.count)

  const consejos = []
  if (dur > 0 && dur < 20) {
    consejos.push('Respuesta breve (<20s): profundiza con contexto y resultados cuantificados (método STAR).')
  } else if (dur > 150) {
    consejos.push('Respuesta extensa (>2m 30s): busca sintetizar en 60–120 segundos para mantener atención ejecutiva.')
  }
  if (estadoRitmo === 'rapido') {
    consejos.push(`Ritmo acelerado (${wpm} ppm): haz pausas breves entre ideas clave (rango ejecutivo: 115–165 ppm).`)
  } else if (estadoRitmo === 'lento') {
    consejos.push(`Ritmo pausado (${wpm} ppm): mantén fluidez y seguridad en tus transiciones (rango ejecutivo: 115–165 ppm).`)
  }
  if (totalMuletillas >= 3) {
    const top = muletillas.slice(0, 2).map((m) => `"${m.termino}"`).join(' y ')
    consejos.push(`Detectamos ${totalMuletillas} muletillas (${top}): sustitúyelas por pausas breves en silencio.`)
  }

  return {
    palabras,
    duracionSeg: dur,
    wpm,
    estadoRitmo,
    muletillas,
    totalMuletillas,
    consejos,
  }
}

/**
 * Consolida las métricas de entrega de todas las respuestas de la sesión.
 */
export function resumirEntregaGlobal(listaMetricas = []) {
  const validas = (listaMetricas || []).filter((m) => m && m.palabras > 0)
  if (!validas.length) return null

  const conDuracion = validas.filter((m) => m.duracionSeg > 0)
  const conWpm = validas.filter((m) => typeof m.wpm === 'number')

  const duracionPromedioSeg = conDuracion.length
    ? Math.round(conDuracion.reduce((s, m) => s + m.duracionSeg, 0) / conDuracion.length)
    : null
  const wpmPromedio = conWpm.length
    ? Math.round(conWpm.reduce((s, m) => s + m.wpm, 0) / conWpm.length)
    : null

  const muletillasMap = {}
  let totalMuletillas = 0
  for (const m of validas) {
    totalMuletillas += m.totalMuletillas || 0
    for (const item of m.muletillas || []) {
      muletillasMap[item.termino] = (muletillasMap[item.termino] || 0) + item.count
    }
  }
  const topMuletillas = Object.entries(muletillasMap)
    .map(([termino, count]) => ({ termino, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)

  let estadoRitmoGlobal = 'sin_datos'
  if (wpmPromedio !== null) {
    if (wpmPromedio < 105) estadoRitmoGlobal = 'lento'
    else if (wpmPromedio <= 165) estadoRitmoGlobal = 'optimo'
    else estadoRitmoGlobal = 'rapido'
  }

  return {
    respuestasAnalizadas: validas.length,
    duracionPromedioSeg,
    wpmPromedio,
    estadoRitmoGlobal,
    totalMuletillas,
    topMuletillas,
  }
}
