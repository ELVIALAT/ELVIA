// features/competencies/gapClosure.js
// Helpers determinísticos (costo IA $0) para calcular avance de cierre de brechas
// (0/4 -> 4/4) y ganancia proyectada dentro de /plan-semanal.

export const ACTION_KEYS = ['action_0', 'action_1', 'action_2', 'star_sim']

/**
 * Calcula el avance de cierre de una competencia y su ganancia proyectada.
 * - Si gap < 0: permite recuperar hasta min(|gap|, 1.5) pts proporcionalmente a acciones 0..4.
 * - Si gap >= 0: no hay brecha que cerrar (projectedGain = 0).
 */
export function computeGapClosure(competency, actionProgress = []) {
  const safeProgress = Array.isArray(actionProgress) ? actionProgress : []
  const compId = competency?.id

  const completedCount = compId
    ? ACTION_KEYS.filter((key) =>
        safeProgress.some((r) => r?.competency_id === compId && r?.action_key === key && r?.completed),
      ).length
    : 0

  const totalActions = ACTION_KEYS.length
  const pct = Math.round((completedCount / totalActions) * 100)
  const baseScore = Number(competency?.score || 0)
  const expected = Number(competency?.expected || 0)
  const baseGap = Number(competency?.gap ?? (baseScore - expected))

  let projectedGain = 0
  if (baseGap < 0) {
    const maxRecoverable = Math.min(Math.abs(baseGap), 1.5)
    projectedGain = Number((maxRecoverable * (completedCount / totalActions)).toFixed(1))
  }

  const projectedScore = Math.min(10, Number((baseScore + projectedGain).toFixed(1)))
  const projectedGap = Number((projectedScore - expected).toFixed(1))
  const isClosed = completedCount >= totalActions || baseGap >= 0
  const readyToConfirm = completedCount >= totalActions && baseGap < 0
  const status = isClosed ? 'closed' : completedCount > 0 ? 'in_progress' : 'pending'

  return {
    completedCount,
    totalActions,
    pct,
    baseScore,
    expected,
    baseGap,
    projectedGain,
    projectedScore,
    projectedGap,
    isClosed,
    readyToConfirm,
    status,
  }
}

/**
 * Resume el estado de cierre de brechas de toda una evaluación.
 */
export function summarizeGapClosures(scores = [], actionProgress = []) {
  const safeScores = Array.isArray(scores) ? scores : []
  const closures = safeScores.map((c) => computeGapClosure(c, actionProgress))
  const gapClosures = closures.filter((c) => c.baseGap < 0)

  const closedGaps = gapClosures.filter((c) => c.isClosed).length
  const inProgressGaps = gapClosures.filter((c) => c.status === 'in_progress').length
  const avgProjectedGain = gapClosures.length > 0
    ? Number((gapClosures.reduce((sum, c) => sum + c.projectedGain, 0) / gapClosures.length).toFixed(1))
    : 0

  return {
    totalCompetencies: safeScores.length,
    gapCompetencies: gapClosures.length,
    closedGaps,
    inProgressGaps,
    avgProjectedGain,
  }
}
