const express = require('express')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const role = require('../../middleware/requireAdmin')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { hasStaffPermission } = require('../identity/staffPermissions')
const tenant = require('../../middleware/requireTenantContext')
const mfa = require('../../middleware/requireMFA')
const auditAdmin = require('../../middleware/auditAdmin')
const { validate } = require('../../middleware/validate')
const logAudit = require('../../lib/logAudit')
const { recordAuditEvent } = require('../admin/audit.service')
const {
  computeRenewalMeta,
  computeCompanyHealthScore,
  computeOnboardingChecklist,
} = require('../admin/healthScore')
const { getClient } = require('./tenancy.client')
const repo = require('./contracts.repository')
const licenses = require('./managedLicenses.service')
const { person: licensePersonSchema } = require('./managedLicenses.schemas')

const router = express.Router()
const staff = [auth, role('super_admin'), mfa.requireSuperAdminMFA, auditAdmin]
const portfolioStaff = [auth, requireStaffPermission('companies:view_assigned'), mfa.requireSuperAdminMFA, auditAdmin]
const optionalIsoDate = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  z.string().date().nullable().optional()
)
const schema = z.object({
  kam_id: z.string().uuid(), seat_count: z.number().int().min(0).max(1000000),
  license_days: z.number().int().min(1).max(3650),
  activation_calendar_days: z.number().int().min(1).max(365), timezone: z.string().min(1).max(80),
  contract_starts_on: optionalIsoDate,
  contract_ends_on: optionalIsoDate,
}).refine(
  (v) => !v.contract_starts_on || !v.contract_ends_on || v.contract_ends_on >= v.contract_starts_on,
  { message: 'La fecha de término debe ser igual o posterior al inicio.', path: ['contract_ends_on'] }
)
const companyParam = validate(z.object({ companyId: z.string().uuid() }), 'params')
function handle(fn) {
  return async (req, res, next) => {
    const db = getClient()
    if (!db) return res.status(503).json({ error: 'Servicio de contratos no disponible' })
    res.set('Cache-Control', 'no-store')
    try { await fn(db, req, res) } catch (e) {
      if (e.code === '23514' || e.code === '23503') return res.status(409).json({ error: 'Revisa el responsable, la zona horaria y los cupos ocupados.' })
      next(e)
    }
  }
}
async function enrichPortfolioRows(db, rows) {
  if (!Array.isArray(rows) || rows.length === 0) return []
  const companyIds = rows.map((r) => r.company_id).filter(Boolean)
  const hrAdminCounts = new Map()
  const moduleSums = new Map()
  const feedbackAgg = new Map()
  const staleTicketCounts = new Map()

  if (companyIds.length > 0) {
    try {
      const staleCutoff = new Date(Date.now() - 86400000).toISOString()
      const [hrRes, modRes, fbRes, tkRes] = await Promise.all([
        db.from('profiles')
          .select('company_id')
          .in('company_id', companyIds)
          .eq('role', 'company_admin')
          .eq('suspended', false)
          .range(0, 1999),
        db.from('company_module_progress')
          .select('company_id,autoconocimiento,cv,linkedin')
          .in('company_id', companyIds)
          .range(0, 1999),
        db.from('company_feedback_summary')
          .select('company_id,score,responses')
          .in('company_id', companyIds)
          .range(0, 1999),
        db.from('company_support_tickets')
          .select('company_id')
          .in('company_id', companyIds)
          .eq('status', 'open')
          .lt('created_at', staleCutoff)
          .range(0, 1999),
      ])

      for (const r of hrRes?.data || []) {
        if (!r?.company_id) continue
        hrAdminCounts.set(r.company_id, (hrAdminCounts.get(r.company_id) || 0) + 1)
      }
      for (const r of modRes?.data || []) {
        if (!r?.company_id) continue
        const avgRow = (Number(r.autoconocimiento || 0) + Number(r.cv || 0) + Number(r.linkedin || 0)) / 3
        const prev = moduleSums.get(r.company_id) || { sum: 0, count: 0 }
        moduleSums.set(r.company_id, { sum: prev.sum + avgRow, count: prev.count + 1 })
      }
      for (const r of fbRes?.data || []) {
        if (!r?.company_id || r.score === null || r.score === undefined) continue
        const weight = Math.max(1, Number(r.responses ?? 1))
        const prev = feedbackAgg.get(r.company_id) || { weighted: 0, responses: 0 }
        feedbackAgg.set(r.company_id, {
          weighted: prev.weighted + Number(r.score) * weight,
          responses: prev.responses + weight,
        })
      }
      for (const r of tkRes?.data || []) {
        if (!r?.company_id) continue
        staleTicketCounts.set(r.company_id, (staleTicketCounts.get(r.company_id) || 0) + 1)
      }
    } catch {
      // Fallback seguro a valores por defecto cuando las vistas secundarias no están disponibles.
    }
  }

  const nowMs = Date.now()
  return rows.map((row) => {
    const cid = row.company_id
    const mod = moduleSums.get(cid)
    const moduleAvgPct = mod && mod.count > 0 ? mod.sum / mod.count : null
    const fb = feedbackAgg.get(cid)
    const avgCsat = fb && fb.responses > 0 ? fb.weighted / fb.responses : null
    const staleOpenTickets = staleTicketCounts.get(cid) || 0
    const daysSinceCreated = row.created_at
      ? Math.max(0, Math.floor((nowMs - Date.parse(row.created_at)) / 86400000))
      : 30

    const health = computeCompanyHealthScore({
      hasContract: Boolean(row.has_contract),
      seatCount: Number(row.seat_count || 0),
      activated: Number(row.activated || 0),
      moduleAvgPct,
      avgCsat,
      staleOpenTickets,
      daysSinceCreated,
    })

    const onboarding = computeOnboardingChecklist({
      hasContract: Boolean(row.has_contract),
      hasLogo: Boolean(row.logo_url),
      activeHrAdminsCount: hrAdminCounts.get(cid) || 0,
      invitedOrReservedCount:
        Number(row.pending || 0) + Number(row.reserved || 0) + Number(row.expired || 0),
      activatedCount: Number(row.activated || 0),
    })

    const { daysUntilRenewal, renewalStatus } = computeRenewalMeta(row.contract_ends_on, nowMs)
    return {
      ...row,
      health,
      onboarding,
      daysUntilRenewal,
      renewalStatus,
    }
  })
}

router.get('/admin/responsables', ...portfolioStaff, handle(async (db, req, res) => res.json(await repo.managers(db))))
router.get('/admin/cartera', ...portfolioStaff, handle(async (db, req, res) => {
  const rows = await repo.portfolio(db)
  const scoped = hasStaffPermission(req.staffRole, 'companies:view_all')
    ? (rows || [])
    : (rows || []).filter(row => row.kam_id === req.user.id)
  return res.json(await enrichPortfolioRows(db, scoped))
}))
router.post('/admin/:companyId/preview', ...staff, companyParam,
  validate(z.object({ emails: z.array(z.string().trim().toLowerCase().email()).min(1).max(25) }).strict()),
  handle(async (db, req, res) => res.json(await repo.previewParticipants(db, req.params.companyId, req.body.emails))))
router.get('/admin/:companyId', ...staff, companyParam, handle(async (db, req, res) => res.json(await repo.getContract(db, req.params.companyId))))
router.put('/admin/:companyId', ...staff, companyParam, validate(schema), handle(async (db, req, res) => {
  const companyId = req.params.companyId
  const contract = await repo.saveContract(db, companyId, req.body)
  await logAudit(db, { company_id: companyId, user_id: req.user.id, action: 'contract_saved',
    entity: 'company_contracts', entity_id: companyId })
  await recordAuditEvent(
    {
      category: 'tenant',
      action: 'contract.updated',
      companyId,
      targetType: 'company_contract',
      targetId: companyId,
      metadata: {
        seat_count: req.body.seat_count,
        contract_starts_on: req.body.contract_starts_on || null,
        contract_ends_on: req.body.contract_ends_on || null,
      },
      req,
      statusCode: 200,
    },
    { db }
  )
  res.json(contract)
}))
router.get('/kam', auth, mfa.requireSuperAdminMFA, handle(async (db, req, res) => {
  const offset = Number(req.query.offset || 0)
  if (!Number.isSafeInteger(offset) || offset < 0) return res.status(400).json({ error: 'Página inválida' })
  const accounts = await repo.assignedContracts(db, req.user.id, offset)
  if (!accounts) return res.status(403).json({ error: 'Acceso restringido a ELVIA' })
  res.json(accounts)
}))
router.get('/hr', auth, role('company_admin'), tenant, mfa, handle(async (db, req, res) => {
  res.json(await repo.hrSummary(db, req.companyId))
}))
router.get('/hr/admins', auth, role('company_admin'), tenant, mfa, handle(async (db, req, res) => {
  res.json(await repo.hrProgramAdmins(db, req.companyId))
}))
const licenseParam = validate(z.object({ licenseId: z.string().uuid('Identificador de licencia inválido.') }), 'params')
const hrLicensesFilterSchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  limit: z.coerce.number().int().refine(v => [10, 30, 50].includes(v), { message: 'Límite inválido' }).optional().default(10),
  status: z.enum(['all', 'active', 'pending', 'pending_all', 'reassignable', 'completed', 'revoked']).optional().default('all'),
  area: z.string().trim().max(100).optional().default(''),
  q: z.string().trim().max(120).optional().default(''),
})

router.get('/hr/licenses', auth, role('company_admin'), tenant, mfa, handle(async (db, req, res) => {
  if (!await repo.getContract(db, req.companyId)) return res.status(404).json({ error: 'Contrato pendiente de configuración' })
  if (req.query.paginated === '1') {
    const parsed = hrLicensesFilterSchema.safeParse(req.query)
    if (!parsed.success) return res.status(400).json({ error: 'Filtros de licencias inválidos' })
    return res.json(await repo.hrLicensesPaginated(db, req.companyId, parsed.data))
  }
  const offset = Number(req.query.offset || 0)
  if (!Number.isSafeInteger(offset) || offset < 0) return res.status(400).json({ error: 'Página inválida' })
  res.json(await repo.hrLicenses(db, req.companyId, offset))
}))
router.post('/hr/licenses/:licenseId/reassign', auth, role('company_admin'), tenant, mfa, licenseParam, validate(licensePersonSchema), handle(async (db, req, res) => {
  if (!await repo.getContract(db, req.companyId)) return res.status(404).json({ error: 'Contrato pendiente de configuración' })
  const outcome = await licenses.invite(db, req.companyId, req.user.id, [req.body], req.params.licenseId)
  const first = outcome?.results?.[0]
  if (!first || first.status === 'error') {
    return res.status(409).json({ error: first?.message || 'No se pudo reasignar la licencia.' })
  }
  return res.json({ ok: true, result: first })
}))
router.post('/hr/licenses/:licenseId/release', auth, role('company_admin'), tenant, mfa, licenseParam, handle(async (db, req, res) => {
  if (!await repo.getContract(db, req.companyId)) return res.status(404).json({ error: 'Contrato pendiente de configuración' })
  const released = await licenses.release(db, req.companyId, req.params.licenseId, req.user.id)
  return res.json({ ok: true, id: released.id })
}))
module.exports = router
