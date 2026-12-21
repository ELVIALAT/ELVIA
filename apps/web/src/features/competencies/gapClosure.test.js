import { describe, test, expect } from 'vitest'
import { ACTION_KEYS, computeGapClosure, summarizeGapClosures } from './gapClosure'

describe('gapClosure — avance 0/4 a 4/4 y ganancia proyectada', () => {
  test('ACTION_KEYS contiene las 4 acciones estándar', () => {
    expect(ACTION_KEYS).toEqual(['action_0', 'action_1', 'action_2', 'star_sim'])
  })

  test('computa 0/4, 2/4 y 4/4 respetando tope +1.5 pts', () => {
    const comp = { id: 'ai_fluency', score: 6.0, expected: 8.5, gap: -2.5 }

    const c0 = computeGapClosure(comp, [])
    expect(c0.completedCount).toBe(0)
    expect(c0.pct).toBe(0)
    expect(c0.projectedGain).toBe(0)
    expect(c0.projectedScore).toBe(6.0)
    expect(c0.status).toBe('pending')
    expect(c0.isClosed).toBe(false)
    expect(c0.readyToConfirm).toBe(false)

    const c2 = computeGapClosure(comp, [
      { competency_id: 'ai_fluency', action_key: 'action_0', completed: true },
      { competency_id: 'ai_fluency', action_key: 'action_1', completed: true },
      { competency_id: 'ai_fluency', action_key: 'action_2', completed: false },
    ])
    expect(c2.completedCount).toBe(2)
    expect(c2.pct).toBe(50)
    expect(c2.projectedGain).toBe(0.8)
    expect(c2.projectedScore).toBe(6.8)
    expect(c2.status).toBe('in_progress')

    const c4 = computeGapClosure(comp, ACTION_KEYS.map((k) => ({ competency_id: 'ai_fluency', action_key: k, completed: true })))
    expect(c4.completedCount).toBe(4)
    expect(c4.pct).toBe(100)
    expect(c4.projectedGain).toBe(1.5)
    expect(c4.projectedScore).toBe(7.5)
    expect(c4.projectedGap).toBe(-1.0)
    expect(c4.isClosed).toBe(true)
    expect(c4.readyToConfirm).toBe(true)
    expect(c4.status).toBe('closed')
  })

  test('competencia con techo 10.0 y competencia sin brecha (gap >= 0)', () => {
    const highGap = { id: 'c_high', score: 9.2, expected: 9.8, gap: -0.6 }
    const done = computeGapClosure(highGap, ACTION_KEYS.map((k) => ({ competency_id: 'c_high', action_key: k, completed: true })))
    expect(done.projectedGain).toBe(0.6)
    expect(done.projectedScore).toBe(9.8)

    const strength = { id: 'c_ok', score: 8.5, expected: 8.0, gap: 0.5 }
    const okRes = computeGapClosure(strength, [])
    expect(okRes.projectedGain).toBe(0)
    expect(okRes.isClosed).toBe(true)
    expect(okRes.readyToConfirm).toBe(false)
    expect(okRes.status).toBe('closed')
  })

  test('summarizeGapClosures consolida brechas cerradas, en progreso y ganancia promedio', () => {
    const scores = [
      { id: 'g1', score: 6.0, expected: 8.0, gap: -2.0 },
      { id: 'g2', score: 7.0, expected: 8.0, gap: -1.0 },
      { id: 's1', score: 8.5, expected: 8.0, gap: 0.5 },
    ]
    const progress = [
      ...ACTION_KEYS.map((k) => ({ competency_id: 'g1', action_key: k, completed: true })),
      { competency_id: 'g2', action_key: 'action_0', completed: true },
      { competency_id: 'g2', action_key: 'action_1', completed: true },
    ]
    const summary = summarizeGapClosures(scores, progress)
    expect(summary).toEqual({
      totalCompetencies: 3,
      gapCompetencies: 2,
      closedGaps: 1,
      inProgressGaps: 1,
      avgProjectedGain: 1.0,
    })
  })
})
