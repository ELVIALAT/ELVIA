// Utilidades puras para bandas de perfil y estilos de nivel (DESIGN.md)

export const BAND_ORDER = ['ic', 'supervisor', 'manager', 'director']

const ROLE_TO_BAND = {
  'Asesor externo': 'ic',
  'Analista': 'ic',
  'Asistente': 'ic',
  'Jefe': 'supervisor',
  'Coordinador': 'supervisor',
  'Gerente': 'manager',
  'Director': 'director',
  'C-Level': 'director',
}

export const BAND_PRIORITY = {
  director: 4,
  manager: 3,
  supervisor: 2,
  ic: 1,
}

export function inferBandFromRoleLevels(nivelesCargo = []) {
  const list = Array.isArray(nivelesCargo) ? nivelesCargo : [nivelesCargo]
  let bestBand = 'ic'
  let bestPriority = 0
  for (const raw of list) {
    const key = String(raw || '').trim()
    const band = ROLE_TO_BAND[key]
    if (band && BAND_PRIORITY[band] > bestPriority) {
      bestBand = band
      bestPriority = BAND_PRIORITY[band]
    }
  }
  return bestBand
}

export function resolveAssessmentBands(perfilData = {}) {
  const currentRole = String(perfilData?.nivel_cargo_actual || '').trim()
  const targetRoles = Array.isArray(perfilData?.niveles_cargo) ? perfilData.niveles_cargo.filter(Boolean) : []
  const hasExplicitCurrent = Boolean(currentRole && ROLE_TO_BAND[currentRole])
  const targetBand = targetRoles.length > 0 ? inferBandFromRoleLevels(targetRoles) : (hasExplicitCurrent ? ROLE_TO_BAND[currentRole] : 'ic')
  const currentBand = hasExplicitCurrent ? ROLE_TO_BAND[currentRole] : targetBand
  const isGrowthJump = BAND_PRIORITY[targetBand] > BAND_PRIORITY[currentBand]
  return {
    currentRole,
    targetRoles,
    currentBand,
    targetBand,
    hasExplicitCurrent,
    isGrowthJump,
  }
}

export function getLevelBadgeStyle(level) {
  switch (level) {
    case 'strength':
      return {
        bg: 'bg-[#EBF8F8]',
        text: 'text-[#007A7D]',
        border: 'border-[#00B4B8]/30',
        bar: 'bg-[#00B4B8]',
      }
    case 'aligned':
      return {
        bg: 'bg-[#F4F8FB]',
        text: 'text-[#0B1F36]',
        border: 'border-[#0B1F36]/15',
        bar: 'bg-[#0B1F36]',
      }
    case 'developing':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-200',
        bar: 'bg-amber-500',
      }
    case 'priority_gap':
    default:
      return {
        bg: 'bg-rose-50',
        text: 'text-rose-800',
        border: 'border-rose-200',
        bar: 'bg-rose-500',
      }
  }
}

export function formatGap(gap) {
  const n = Number(gap || 0)
  const rounded = Math.round(n * 10) / 10
  return rounded > 0 ? `+${rounded.toFixed(1)}` : rounded.toFixed(1)
}

export function computeRecommendedWeeklyHours(scores = []) {
  const list = Array.isArray(scores) ? scores : []
  const gapCount = list.filter((s) => Number(s?.gap || 0) < 0).length
  const priorityGapCount = list.filter((s) => Number(s?.gap || 0) <= -1.5).length
  const totalHours = 16
  let gapHours = 2
  if (gapCount === 0) gapHours = 2
  else if (gapCount <= 2 && priorityGapCount < 2) gapHours = 4
  else if (gapCount <= 4) gapHours = 6
  else gapHours = 8
  return {
    totalHours,
    gapHours,
    searchHours: totalHours - gapHours,
    gapCount,
    priorityGapCount,
  }
}
