const crypto = require('node:crypto')
const { supabaseAdmin } = require('../../lib/supabase')

const SECRET_KEY_RE = /(password|secret|token|authorization|api_key|apikey|cookie|otp|mfa_code)/i
const EMAIL_GLOBAL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi

let warnedMissingPepper = false

function resolveAuditPepper() {
  const configured = process.env.AUDIT_HASH_PEPPER && process.env.AUDIT_HASH_PEPPER.trim()
  if (configured) return configured
  if (process.env.NODE_ENV === 'test') return 'jest-ephemeral-audit-pepper-only'
  if (!warnedMissingPepper) {
    warnedMissingPepper = true
    console.warn('[audit.service] AUDIT_HASH_PEPPER no configurada: se omite ip_hash y se redactan emails sin clave pública de reserva.')
  }
  return null
}

/**
 * Hashea un identificador sensible (email, IP) con HMAC-SHA256 con pepper exclusivo (96 bits).
 * Sin AUDIT_HASH_PEPPER fuera de tests devuelve null (jamás usa constantes públicas ni CRON_SECRET).
 */
function hashIdentifier(raw) {
  if (!raw || typeof raw !== 'string' || !raw.trim()) return null
  const pepper = resolveAuditPepper()
  if (!pepper) return null
  const hex = crypto.createHmac('sha256', pepper).update(raw.trim().toLowerCase()).digest('hex')
  return `hmac:${hex.slice(0, 24)}`
}

function maskEmailsInString(str) {
  return str.replace(EMAIL_GLOBAL_RE, (match) => hashIdentifier(match) || '[EMAIL_REDACTED]')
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
  return req?.ip || null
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
  extractClientIp,
  sanitizeAuditMetadata,
  recordAuditEvent,
}
