// @vitest-environment jsdom
import { describe, test, expect, beforeEach } from 'vitest'
import {
  LOW_MOODS,
  getTodayKey,
  getCurrentWeekKey,
  isLowWellbeing,
  getSupportSuggestion,
  shouldShowDailyWellbeingPrompt,
  dismissDailyWellbeingPrompt,
} from './wellbeingHelpers'

describe('wellbeingHelpers — detección de nivel bajo y prompt diario', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  test('isLowWellbeing detecta emociones y ejes críticos', () => {
    expect(LOW_MOODS).toEqual(['cansado', 'ansioso', 'frustrado', 'triste'])
    expect(isLowWellbeing({ emocion: 'confiado', radar: { energia: 4, confianza: 4, ansiedad: 2 } })).toBe(false)
    expect(isLowWellbeing({ emocion: 'ansioso' })).toBe(true)
    expect(isLowWellbeing({ emocion: 'motivado', radar: { energia: 2 } })).toBe(true)
    expect(isLowWellbeing({ emocion: 'motivado', radar: { confianza: 1 } })).toBe(true)
    expect(isLowWellbeing({ emocion: 'tranquilo', radar: { ansiedad: 4 } })).toBe(true)
  })

  test('getSupportSuggestion selecciona respiración y lectura según estado', () => {
    expect(getSupportSuggestion({ emocion: 'ansioso' })).toEqual({ breathingId: '478', readingIndex: 1, reasonKey: 'anxiety' })
    expect(getSupportSuggestion({ radar: { ansiedad: 5 } })).toEqual({ breathingId: '478', readingIndex: 1, reasonKey: 'anxiety' })
    expect(getSupportSuggestion({ emocion: 'cansado' })).toEqual({ breathingId: 'box', readingIndex: 2, reasonKey: 'fatigue' })
    expect(getSupportSuggestion({ radar: { energia: 1 } })).toEqual({ breathingId: 'box', readingIndex: 2, reasonKey: 'fatigue' })
    expect(getSupportSuggestion({ emocion: 'frustrado' })).toEqual({ breathingId: 'cardiaca', readingIndex: 0, reasonKey: 'lowMood' })
    expect(getSupportSuggestion({ emocion: 'confiado' })).toEqual({ breathingId: 'box', readingIndex: 0, reasonKey: 'general' })
  })

  test('shouldShowDailyWellbeingPrompt respeta ruta, check-in existente y dismiss diario', () => {
    const now = new Date('2026-12-21T15:00:00.000Z')
    const today = getTodayKey(now)
    expect(today).toBe('2026-12-21')
    expect(getCurrentWeekKey(now)).toMatch(/^semana_\d+_2026$/)

    expect(shouldShowDailyWellbeingPrompt({ userId: 'u-1', bienestarData: {}, pathname: '/dashboard', now })).toBe(true)
    expect(shouldShowDailyWellbeingPrompt({ userId: null, bienestarData: {}, pathname: '/dashboard', now })).toBe(false)
    expect(shouldShowDailyWellbeingPrompt({ userId: 'u-1', bienestarData: {}, pathname: '/bienestar', now })).toBe(false)
    expect(shouldShowDailyWellbeingPrompt({
      userId: 'u-1',
      bienestarData: { checkins: { [today]: { emocion: 'tranquilo' } } },
      pathname: '/dashboard',
      now,
    })).toBe(false)

    dismissDailyWellbeingPrompt('u-1', now)
    expect(shouldShowDailyWellbeingPrompt({ userId: 'u-1', bienestarData: {}, pathname: '/dashboard', now })).toBe(false)
  })
})
