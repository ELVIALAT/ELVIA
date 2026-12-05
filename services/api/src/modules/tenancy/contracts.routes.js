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
const { getClient } = require('./tenancy.client')
const repo = require('./contracts.repository')

const router = express.Router()
const staff = [auth, role('super_admin'), mfa.requireSuperAdminMFA, auditAdmin]
const portfolioStaff = [auth, requireStaffPermission('companies:view_assigned'), mfa.requireSuperAdminMFA, auditAdmin]
const schema = z.object({
  kam_id: z.string().uuid(), seat_count: z.number().int().min(0).max(1000000),
  license_days: z.number().int().min(1).max(3650),
  activation_calendar_days: z.number().int().min(1).max(365), timezone: z.string().min(1).max(80),
}).strict()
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
router.get('/admin/responsables', ...portfolioStaff, handle(async (db, req, res) => res.json(await repo.managers(db))))
router.get('/admin/cartera', ...portfolioStaff, handle(async (db, req, res) => {
  const rows = await repo.portfolio(db)
  if (!hasStaffPermission(req.staffRole, 'companies:view_all')) {
    return res.json((rows || []).filter(row => row.kam_id === req.user.id))
  }
  return res.json(rows)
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
router.get('/hr/licenses', auth, role('company_admin'), tenant, mfa, handle(async (db, req, res) => {
  const offset = Number(req.query.offset || 0)
  if (!Number.isSafeInteger(offset) || offset < 0) return res.status(400).json({ error: 'Página inválida' })
  if (!await repo.getContract(db, req.companyId)) return res.status(404).json({ error: 'Contrato pendiente de configuración' })
  res.json(await repo.hrLicenses(db, req.companyId, offset))
}))
module.exports = router
