const { resolveStaffContext } = require('../modules/identity/identity.service')
const { hasStaffPermission } = require('../modules/identity/staffPermissions')
const { recordAuditEvent } = require('../modules/admin/audit.service')
const { supabaseAdmin } = require('../lib/supabase')

/**
 * Middleware Express que exige cuenta interna activa con al menos una de las capacidades indicadas.
 * Emite Cache-Control: no-store y audita intentos 403 en `platform_audit_logs`.
 */
function requireStaffPermission(permission, { auditDb } = {}) {
  const permissionsRequired = Array.isArray(permission) ? permission : [permission]

  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store')

    if (!req.user?.id) {
      return res.status(401).json({ error: 'No autenticado' })
    }

    try {
      const ctx = await resolveStaffContext(req.supabase || supabaseAdmin, req.user.id)
      if (!ctx.role) {
        return res.status(403).json({ error: 'Acceso denegado. Cuenta interna requerida.' })
      }

      req.staffRole = ctx.role
      req.staffPermissions = ctx.permissions
      if (ctx.role === 'super_admin') req.adminRole = 'super_admin'

      const allowed = permissionsRequired.some((perm) => hasStaffPermission(ctx.role, perm))
      if (!allowed) {
        await recordAuditEvent(
          {
            actorId: req.user.id,
            actorRole: ctx.role,
            category: 'security',
            action: 'security.permission_denied',
            severity: 'warning',
            metadata: { required: permissionsRequired },
            req,
            statusCode: 403,
          },
          { db: auditDb || supabaseAdmin }
        )
        return res.status(403).json({ error: 'No tienes permisos para realizar esta acción.' })
      }

      return next()
    } catch (err) {
      console.error('[requireStaffPermission] Error:', err?.name || 'Error')
      return res.status(500).json({ error: 'Error verificando permisos internos.' })
    }
  }
}

module.exports = requireStaffPermission
