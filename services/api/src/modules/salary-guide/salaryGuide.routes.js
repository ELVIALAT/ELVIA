const express = require('express')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const requireMFA = require('../../middleware/requireMFA')
const auditAdmin = require('../../middleware/auditAdmin')
const { dailyCap } = require('../../middleware/dailyCap')
const { validate } = require('../../middleware/validate')
const { getClient } = require('../tenancy/tenancy.client')
const svc = require('./salaryGuide.service')
const {
  compareSchema,
  negotiationBriefSchema,
  createEditionSchema,
  updateEditionSchema,
  importBenchmarksSchema,
} = require('./salaryGuide.schemas')

const salaryGuideRouter = express.Router()
const adminSalaryGuideRouter = express.Router()

function handler(fn) {
  return async (req, res, next) => {
    try {
      const db = getClient()
      if (!db) {
        return res.status(503).json({ error: 'Servicio no disponible' })
      }
      res.set('Cache-Control', 'no-store')
      const out = await fn(db, req, res)
      if (!res.headersSent) res.json(out)
    } catch (err) {
      next(err)
    }
  }
}

// ── Rutas de Participante (/api/salary-guides) ───────────────────────────────
salaryGuideRouter.get('/meta', auth, handler((db) => svc.getPublishedMeta(db)))

salaryGuideRouter.get('/benchmarks', auth, handler((db, req) => svc.searchBenchmarks(db, {
  country: String(req.query.country || ''),
  area: String(req.query.area || ''),
  seniority: String(req.query.seniority || ''),
  companySize: String(req.query.companySize || ''),
  q: String(req.query.q || '').slice(0, 120),
})))

salaryGuideRouter.post('/compare', auth, validate(compareSchema), handler((db, req) => svc.compareAndSave(db, {
  userId: req.user?.id,
  companyId: req.companyId || req.user?.company_id || null,
  input: req.body,
})))

salaryGuideRouter.get('/reports', auth, handler((db, req) => svc.listUserReports(db, req.user?.id)))

salaryGuideRouter.post('/negotiation-brief', auth, dailyCap, validate(negotiationBriefSchema), handler((db, req) => svc.generateNegotiationBrief(db, {
  userId: req.user?.id,
  input: req.body,
})))

// ── Rutas Administrativas (/api/admin/salary-guides) ─────────────────────────
const adminView = [auth, requireStaffPermission('platform:knowledge_view'), requireMFA.requireSuperAdminMFA, auditAdmin]
const adminManage = [auth, requireStaffPermission('platform:knowledge_manage'), requireMFA.requireSuperAdminMFA, auditAdmin]

adminSalaryGuideRouter.get('/template.csv', ...adminView, (req, res) => {
  res.set('Cache-Control', 'no-store')
  res.set('Content-Type', 'text/csv; charset=utf-8')
  res.set('Content-Disposition', 'attachment; filename="plantilla-guia-salarial-elvia.csv"')
  res.send(svc.getTemplateCsv())
})

adminSalaryGuideRouter.get('/editions', ...adminView, handler((db) => svc.listEditions(db)))

adminSalaryGuideRouter.post('/editions', ...adminManage, validate(createEditionSchema), handler((db, req) => svc.createEdition(db, {
  actor: { id: req.user?.id, role: req.staffRole || req.user?.role },
  input: req.body,
  req,
})))

adminSalaryGuideRouter.patch('/editions/:id', ...adminManage, validate(updateEditionSchema), handler(async (db, req) => {
  if (!z.string().uuid().safeParse(req.params.id).success) {
    throw Object.assign(new Error('ID de edición inválido'), { status: 400 })
  }
  return svc.updateEdition(db, {
    actor: { id: req.user?.id, role: req.staffRole || req.user?.role },
    editionId: req.params.id,
    input: req.body,
    req,
  })
}))

adminSalaryGuideRouter.post('/editions/:id/import', ...adminManage, validate(importBenchmarksSchema), handler(async (db, req, res) => {
  if (!z.string().uuid().safeParse(req.params.id).success) {
    throw Object.assign(new Error('ID de edición inválido'), { status: 400 })
  }
  const result = await svc.importBenchmarks(db, {
    actor: { id: req.user?.id, role: req.staffRole || req.user?.role },
    editionId: req.params.id,
    mode: req.body.mode,
    rows: req.body.rows,
    req,
  })
  if (result.errors?.length > 0) {
    return res.status(400).json(result)
  }
  return result
}))

module.exports = { salaryGuideRouter, adminSalaryGuideRouter }
