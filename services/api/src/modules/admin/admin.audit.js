// admin.audit — consulta inmutable y exportación CSV de platform_audit_logs (SOC 2 / ISO 27001).
// Requiere permiso granular `audit:view` (exclusivo super_admin).

const express = require('express')
const auth = require('../../middleware/auth')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { supabaseAdmin } = require('../../lib/supabase')
const { recordAuditEvent, sanitizeAuditMetadata } = require('./audit.service')

const router = express.Router()

const FORMULA_INJECTION_RE = /^[\s]*[=+\-@]/
const ISO_DATE_FILTER_RE = /^\d{4}-\d{2}-\d{2}(T[\d:.+Z-]+)?$/

function isValidDateFilter(raw) {
  if (raw === undefined || raw === null || raw === '') return true
  const val = String(raw).trim()
  if (!ISO_DATE_FILTER_RE.test(val) || Number.isNaN(Date.parse(val))) {
    return false
  }
  return true
}

function applyAuditFilters(query, queryParams = {}) {
  const { category, severity, company_id, actor_role, action, from, to } = queryParams
  let q = query
  if (category) q = q.eq('category', String(category).trim())
  if (severity) q = q.eq('severity', String(severity).trim())
  if (company_id) q = q.eq('company_id', String(company_id).trim())
  if (actor_role) q = q.eq('actor_role', String(actor_role).trim())
  if (action) q = q.ilike('action', `%${String(action).trim()}%`)
  if (from) q = q.gte('created_at', String(from).trim())
  if (to) q = q.lte('created_at', String(to).trim())
  return q
}

function escapeCsvCell(raw) {
  if (raw === null || raw === undefined) return ''
  let str = String(raw)
  if (FORMULA_INJECTION_RE.test(str)) {
    str = `'${str}`
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

router.get('/audit-log', auth, requireStaffPermission('audit:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!isValidDateFilter(req.query.from) || !isValidDateFilter(req.query.to)) {
    return res.status(400).json({ error: 'Formato de fecha inválido en filtro.' })
  }
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio de auditoría no disponible' })
  }

  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50))
    const offset = Math.max(0, Number(req.query.offset) || 0)
    const since24h = new Date(Date.now() - 86400000).toISOString()

    const baseQuery = applyAuditFilters(
      supabaseAdmin
        .from('platform_audit_logs')
        .select('*, companies:company_id(name, slug)')
        .order('created_at', { ascending: false }),
      req.query
    ).range(offset, offset + limit - 1)

    const [
      { data, error },
      { count: total24h, error: errTotal },
      { count: critical24h, error: errCrit },
      { count: denied24h, error: errDenied },
    ] = await Promise.all([
      baseQuery,
      supabaseAdmin
        .from('platform_audit_logs')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', since24h),
      supabaseAdmin
        .from('platform_audit_logs')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', since24h)
        .eq('severity', 'critical'),
      supabaseAdmin
        .from('platform_audit_logs')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', since24h)
        .eq('action', 'security.permission_denied'),
    ])

    if (error || errTotal || errCrit || errDenied) {
      throw error || errTotal || errCrit || errDenied
    }

    return res.json({
      logs: data || [],
      summary24h: {
        total24h: total24h || 0,
        critical24h: critical24h || 0,
        denied24h: denied24h || 0,
      },
    })
  } catch (err) {
    console.error('[Admin] Error leyendo audit log:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'Error leyendo registro de auditoría' })
  }
})

router.get('/audit-log/export', auth, requireStaffPermission('audit:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!isValidDateFilter(req.query.from) || !isValidDateFilter(req.query.to)) {
    return res.status(400).json({ error: 'Formato de fecha inválido en filtro.' })
  }
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio de auditoría no disponible' })
  }

  try {
    const query = applyAuditFilters(
      supabaseAdmin
        .from('platform_audit_logs')
        .select('*, companies:company_id(name, slug)')
        .order('created_at', { ascending: false }),
      req.query
    ).range(0, 1999)

    const { data, error } = await query
    if (error) throw error

    const rows = data || []
    await recordAuditEvent(
      {
        category: 'export',
        action: 'audit.exported',
        severity: 'warning',
        metadata: { count: rows.length },
        req,
        statusCode: 200,
      },
      { db: supabaseAdmin }
    )

    const header = 'Fecha,Categoría,Severidad,Acción,Rol Actor,Empresa,Método,Ruta,Estado,Metadata'
    const lines = rows.map((row) => {
      const companyLabel = row.companies?.name || row.companies?.slug || row.company_id || ''
      const cleanMeta = row.metadata ? JSON.stringify(sanitizeAuditMetadata(row.metadata)) : '{}'
      return [
        escapeCsvCell(row.created_at || ''),
        escapeCsvCell(row.category || ''),
        escapeCsvCell(row.severity || ''),
        escapeCsvCell(row.action || ''),
        escapeCsvCell(row.actor_role || ''),
        escapeCsvCell(companyLabel),
        escapeCsvCell(row.http_method || ''),
        escapeCsvCell(row.http_path || ''),
        escapeCsvCell(row.status_code ?? ''),
        escapeCsvCell(cleanMeta),
      ].join(',')
    })

    const csvBody = '\uFEFF' + [header, ...lines].join('\r\n')
    res.set('Content-Type', 'text/csv; charset=utf-8')
    res.set('Content-Disposition', 'attachment; filename="elvia-audit-log.csv"')
    return res.status(200).send(csvBody)
  } catch (err) {
    console.error('[Admin] Error exportando audit log:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'Error exportando registro de auditoría' })
  }
})

module.exports = router
