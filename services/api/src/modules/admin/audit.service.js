const crypto = require('node:crypto')
const { supabaseAdmin } = require('../../lib/supabase')

const SECRET_KEY_RE = /(password|secret|token|authorization|api_key|apikey|cookie|otp|mfa_code)/i
const EMAIL_GLOBAL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi

/**
 * Hashea un identificador sensible (email, IP) con SHA-256 truncado para trazabilidad sin PII.
 */
function hashIdentifier(raw) {
  if (!raw || typeof raw !== 'string' || !raw.trim()) return null
  const hex = crypto.createHash('sha256').update(raw.trim().toLowerCase()).digest('hex')
  return `sha256:${hex.slice(0, 16)}`
}

function maskEmailsInString(str) {
  return str.replace(EMAIL_GLOBAL_RE, (match) => hashIdentifier(match))
}

/**
 * Sanitiza recursivamente metadata de auditoría: redacta secretos y hashea correos electrónicos.
 */
function sanitizeAuditMetadata(value, depth = 0) {
  if (depth > 5 || value === null || value === undefined) return value
  if (typeof value === 'string') return maskEmailsInString(value).slice(0, 500)
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (Array.isArray(value)) return value.slice(0, 25).map((item) => sanitizeAuditMetadata(item, depth + 1))
  if (typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY_RE.test(k)) {
        out[k] = '[REDACTED]'
      } else {
        out[k] = sanitizeAuditMetadata(v, depth + 1)
      }
    }
    return out
  }
  return String(value).slice(0, 200)
}

function extractClientIp(req) {
  if (!req) return null
  const forwarded = req.headers?.['cf-connecting-ip'] || req.headers?.['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim()
  }
  return req.ip || null
}

/**
 * Registra un evento inmutable en `platform_audit_logs` sin almacenar PII ni secretos en claro.
 */
async function recordAuditEvent(
  {
    actorId = null,
    actorRole = null,
    companyId = null,
    category = 'config',
    action,
    severity = 'info',
    targetType = null,
    targetId = null,
    metadata = {},
    req = null,
    statusCode = null,
  },
  { db = supabaseAdmin } = {}
) {
  if (!db || !action) return
  if (req) req._auditRecorded = true

  const entry = {
    actor_id: actorId || req?.user?.id || null,
    actor_role: actorRole || req?.staffRole || req?.adminRole || null,
    company_id: companyId || null,
    category,
    action,
    severity,
    target_type: targetType,
    target_id: targetId ? String(targetId) : null,
    metadata: sanitizeAuditMetadata(metadata || {}),
    http_method: req?.method || null,
    http_path: req?.originalUrl ? req.originalUrl.split('?')[0] : req?.path || null,
    status_code: statusCode ?? null,
    ip_hash: hashIdentifier(extractClientIp(req)),
  }

  try {
    const { error } = await db.from('platform_audit_logs').insert(entry)
    if (error) console.error('[audit.service] Insert failed:', error.code || 'ERR')
  } catch (err) {
    console.error('[audit.service] Unexpected error:', err?.name || 'Error')
  }
}

module.exports = {
  hashIdentifier,
  sanitizeAuditMetadata,
  recordAuditEvent,
}
