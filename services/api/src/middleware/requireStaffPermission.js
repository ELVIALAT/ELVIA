const { resolveStaffContext } = require('../modules/identity/identity.service')
const { hasStaffPermission } = require('../modules/identity/staffPermissions')
const { recordAuditEvent } = require('../modules/admin/audit.service')
const { supabaseAdmin } = require('../lib/supabase')

const DENIED_DEDUP = new Map()
const DEDUP_TTL_MS = 60_000
const DEDUP_MAX_ENTRIES = 500

function shouldAuditDenied(dedupKey, now = Date.now()) {
  const prevTs = DENIED_DEDUP.get(dedupKey)
  if (prevTs && now - prevTs < DEDUP_TTL_MS) {
    return false
  }
  if (DENIED_DEDUP.size >= DEDUP_MAX_ENTRIES) {
    for (const [k, ts] of DENIED_DEDUP) {
      if (now - ts >= DEDUP_TTL_MS) DENIED_DEDUP.delete(k)
    }
    if (DENIED_DEDUP.size >= DEDUP_MAX_ENTRIES) {
      const oldestKey = DENIED_DEDUP.keys().next().value
      if (oldestKey !== undefined) DENIED_DEDUP.delete(oldestKey)
    }
  }
  DENIED_DEDUP.set(dedupKey, now)
  return true
}

/**
 * Middleware Express que exige cuenta interna activa con al menos una de las capacidades indicadas.
 * Emite Cache-Control: no-store y audita intentos 403 en `platform_audit_logs` con deduplicación 60s.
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
        const dedupKey = `${req.user.id}:${req.baseUrl || ''}${req.path || ''}:${permissionsRequired.join(',')}`
        if (shouldAuditDenied(dedupKey)) {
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
        } else {
          req._auditRecorded = true
        }
        return res.status(403).json({ error: 'No tienes permisos para realizar esta acción.' })
      }

      return next()
    } catch (err) {
      console.error('[requireStaffPermission] Error:', err?.name || 'Error')
      return res.status(500).json({ error: 'Error verificando permisos internos.' })
    }
  }
}

requireStaffPermission._clearDedupForTests = () => DENIED_DEDUP.clear()

module.exports = requireStaffPermission
