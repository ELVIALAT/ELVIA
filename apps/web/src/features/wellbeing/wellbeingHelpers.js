// features/wellbeing/wellbeingHelpers.js
// Helpers determinísticos ($0 costo IA) para Bienestar unificado y bot proactivo diario.

export const LOW_MOODS = ['cansado', 'ansioso', 'frustrado', 'triste']

export function getTodayKey(date = new Date()) {
  return new Date(date).toISOString().slice(0, 10)
}

export function getCurrentWeekKey(date = new Date()) {
  const d = new Date(date)
  const jan1 = new Date(d.getFullYear(), 0, 1)
  const weekNum = Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7)
  return `semana_${weekNum}_${d.getFullYear()}`
}

export function isLowWellbeing({ emocion = '', radar = {} } = {}) {
  if (LOW_MOODS.includes(emocion)) return true
  const energia = Number(radar?.energia || 0)
  const confianza = Number(radar?.confianza || 0)
  const ansiedad = Number(radar?.ansiedad || 0)
  if (energia > 0 && energia <= 2) return true
  if (confianza > 0 && confianza <= 2) return true
  if (ansiedad >= 4) return true
  return false
}

export function getSupportSuggestion({ emocion = '', radar = {} } = {}) {
  const ansiedad = Number(radar?.ansiedad || 0)
  const energia = Number(radar?.energia || 0)
  const confianza = Number(radar?.confianza || 0)

  if (emocion === 'ansioso' || ansiedad >= 4) {
    return { breathingId: '478', readingIndex: 1, reasonKey: 'anxiety' }
  }
  if (emocion === 'cansado' || (energia > 0 && energia <= 2)) {
    return { breathingId: 'box', readingIndex: 2, reasonKey: 'fatigue' }
  }
  if (emocion === 'frustrado' || emocion === 'triste' || (confianza > 0 && confianza <= 2)) {
    return { breathingId: 'cardiaca', readingIndex: 0, reasonKey: 'lowMood' }
  }
  return { breathingId: 'box', readingIndex: 0, reasonKey: 'general' }
}

export function getDismissKey(userId, todayKey = getTodayKey()) {
  return `elvia_wellbeing_prompt_dismissed_${userId}_${todayKey}`
}

export function shouldShowDailyWellbeingPrompt({
  userId,
  bienestarData,
  pathname = '',
  now = new Date(),
}) {
  if (!userId) return false
  if (pathname === '/bienestar') return false
  const todayKey = getTodayKey(now)
  if (bienestarData?.checkins?.[todayKey]) return false
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(getDismissKey(userId, todayKey)) === '1') {
      return false
    }
  } catch {
    // storage no disponible
  }
  return true
}

export function dismissDailyWellbeingPrompt(userId, now = new Date()) {
  if (!userId) return
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getDismissKey(userId, getTodayKey(now)), '1')
    }
  } catch {
    // no bloqueante
  }
}
