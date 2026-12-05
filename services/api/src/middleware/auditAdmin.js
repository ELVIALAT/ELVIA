// Middleware de auditoría HTTP para acciones mutantes del panel admin/staff.
// Se conecta al evento 'finish' para registrar en `platform_audit_logs` sin bloquear el request
// cuando la ruta no haya emitido ya un evento semántico (`!req._auditRecorded`).

const { supabaseAdmin } = require('../lib/supabase')
const { recordAuditEvent } = require('../modules/admin/audit.service')

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

function inferCategory(path = '') {
  if (path.startsWith('/team')) return 'team'
  if (path.startsWith('/marketing')) return 'marketing'
  if (path.includes('/tickets') || path.startsWith('/support')) return 'support'
  if (path.startsWith('/companies') || path.startsWith('/tenants')) return 'tenant'
  if (path.startsWith('/knowledge') || path.startsWith('/config')) return 'config'
  return 'config'
}

const auditAdmin = (req, res, next) => {
  if (!MUTATING_METHODS.has(req.method)) return next()

  res.on('finish', () => {
    if (!supabaseAdmin || req._auditRecorded) return
    const severity = res.statusCode >= 500 ? 'critical' : res.statusCode >= 400 ? 'warning' : 'info'
    recordAuditEvent({
      actorId: req.user?.id || null,
      actorRole: req.staffRole || req.adminRole || null,
      category: inferCategory(req.path),
      action: `http.${req.method.toLowerCase()}`,
      severity,
      metadata: { path: req.path },
      req,
      statusCode: res.statusCode,
    })
  })

  next()
}

module.exports = auditAdmin
