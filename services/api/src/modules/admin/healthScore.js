// healthScore.js — Funciones puras y deterministas para Empresas 2.0:
// vigencia contractual, Customer Health Score (0-100) y Checklist de Onboarding B2B.

const DAY_MS = 86400000
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function computeRenewalMeta(contractEndsOn, nowMs = Date.now()) {
  if (!contractEndsOn) {
    return { daysUntilRenewal: null, renewalStatus: 'no_date' }
  }
  const cleanDate = String(contractEndsOn).trim().slice(0, 10)
  if (!ISO_DATE_RE.test(cleanDate)) {
    return { daysUntilRenewal: null, renewalStatus: 'no_date' }
  }
  const endMs = Date.parse(`${cleanDate}T23:59:59.999Z`)
  if (Number.isNaN(endMs)) {
    return { daysUntilRenewal: null, renewalStatus: 'no_date' }
  }

  const daysUntilRenewal = Math.ceil((endMs - nowMs) / DAY_MS)
  let renewalStatus = 'active'
  if (daysUntilRenewal < 0) {
    renewalStatus = 'expired'
  } else if (daysUntilRenewal <= 30) {
    renewalStatus = 'expiring_soon'
  }

  return { daysUntilRenewal, renewalStatus }
}

function computeCompanyHealthScore({
  hasContract,
  seatCount = 0,
  activated = 0,
  moduleAvgPct = null,
  avgCsat = null,
  staleOpenTickets = 0,
  daysSinceCreated = 30,
} = {}) {
  if (!hasContract || Number(seatCount) <= 0) {
    return {
      score: 0,
      status: 'unconfigured',
      breakdown: { activationPts: 0, adoptionPts: 0, supportPts: 0 },
    }
  }

  const safeSeats = Math.max(1, Number(seatCount) || 0)
  const safeActivated = Math.max(0, Number(activated) || 0)
  const inGraceWindow = safeActivated === 0 && Number(daysSinceCreated) <= 14

  const activationPts = inGraceWindow
    ? 20
    : Math.min(50, Math.round((safeActivated / safeSeats) * 50))

  let adoptionPts = 0
  if (typeof moduleAvgPct === 'number' && !Number.isNaN(moduleAvgPct)) {
    adoptionPts = Math.min(30, Math.max(0, Math.round(moduleAvgPct * 0.3)))
  } else if (inGraceWindow) {
    adoptionPts = 15
  }

  const baseSupport =
    typeof avgCsat === 'number' && !Number.isNaN(avgCsat) && avgCsat > 0
      ? Math.min(20, Math.round((avgCsat / 5) * 20))
      : 20
  const supportPts = Math.max(0, baseSupport - Math.max(0, Number(staleOpenTickets) || 0) * 8)

  const score = Math.min(100, Math.max(0, activationPts + adoptionPts + supportPts))
  const status = score >= 75 ? 'healthy' : score >= 45 ? 'attention' : 'risk'

  return {
    score,
    status,
    breakdown: { activationPts, adoptionPts, supportPts },
  }
}

function computeOnboardingChecklist({
  hasContract,
  hasLogo,
  activeHrAdminsCount = 0,
  invitedOrReservedCount = 0,
  activatedCount = 0,
} = {}) {
  const safeHrAdmins = Number(activeHrAdminsCount) || 0
  const safeInvitedOrReserved = Number(invitedOrReservedCount) || 0
  const safeActivated = Number(activatedCount) || 0

  const steps = [
    { key: 'contract', label: 'Contrato configurado', done: Boolean(hasContract) },
    { key: 'branding', label: 'Identidad visual (logo)', done: Boolean(hasLogo) },
    { key: 'hr_admin', label: 'Responsable HR habilitado', done: safeHrAdmins > 0 },
    { key: 'roster', label: 'Nómina inicial cargada', done: safeInvitedOrReserved > 0 || safeActivated > 0 },
    { key: 'first_activation', label: 'Primera licencia activada', done: safeActivated > 0 },
  ]

  return {
    completed: steps.filter((s) => s.done).length,
    total: 5,
    steps,
  }
}

module.exports = {
  computeRenewalMeta,
  computeCompanyHealthScore,
  computeOnboardingChecklist,
}
