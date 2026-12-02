// mfaEmail.service — segundo factor por código de correo para administradores HR.
//
// Alternativa a TOTP para quien no tiene app autenticadora. Reglas de seguridad:
//   * El código (6 dígitos, crypto.randomInt) caduca en 10 min y NUNCA se guarda en claro:
//     se almacena HMAC-SHA256(pepper, `${challengeId}:${code}`).
//   * Máx. 5 intentos por desafío y máx. 3 envíos por ventana de 10 min (por usuario+sesión).
//   * La verificación queda ligada a la sesión de Supabase (`session_id` del JWT): otra sesión
//     exige verificar de nuevo. Fail-closed si el JWT no trae session_id.
//   * El destinatario es SIEMPRE el correo del usuario autenticado (nunca viene del cliente).
//   * Cero PII en logs: jamás se loguea el código ni el correo.
const crypto = require('crypto')

const CODE_TTL_MS = 10 * 60 * 1000
const SEND_WINDOW_MS = 10 * 60 * 1000
const MAX_SENDS_PER_WINDOW = 3
const MAX_ATTEMPTS = 5

class MfaEmailError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

const isEnabled = () => process.env.MFA_EMAIL_OTP_ENABLED !== 'false'

const sessionTtlMs = () => {
  const h = Number(process.env.MFA_EMAIL_SESSION_HOURS)
  return (Number.isFinite(h) && h > 0 ? h : 8) * 60 * 60 * 1000
}

function getPepper() {
  const pepper = process.env.MFA_OTP_PEPPER || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!pepper) throw new MfaEmailError(500, 'MFA_MISCONFIGURED', 'MFA por correo no disponible')
  return pepper
}

function sessionIdFromToken(token) {
  try {
    const payload = JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString())
    return typeof payload.session_id === 'string' && payload.session_id ? payload.session_id : null
  } catch {
    return null
  }
}

function hashCode(challengeId, code) {
  return crypto.createHmac('sha256', getPepper()).update(`${challengeId}:${code}`).digest('hex')
}

function safeEqualHex(a, b) {
  const ba = Buffer.from(String(a), 'hex')
  const bb = Buffer.from(String(b), 'hex')
  return ba.length === bb.length && ba.length > 0 && crypto.timingSafeEqual(ba, bb)
}

function maskEmail(email) {
  const [user = '', domain = ''] = String(email || '').split('@')
  if (!domain) return ''
  const shown = user.slice(0, Math.min(2, user.length))
  return `${shown}${'•'.repeat(Math.max(user.length - shown.length, 3))}@${domain}`
}

function requireSession(token) {
  const sessionId = sessionIdFromToken(token)
  if (!sessionId) throw new MfaEmailError(400, 'NO_SESSION', 'No pudimos identificar tu sesión. Inicia sesión de nuevo.')
  return sessionId
}

/**
 * @param {object} deps  { repo, sendEmail, now? }
 */
function createMfaEmailService({ repo, sendEmail, now = () => Date.now() }) {
  async function sendChallenge({ user, token, companyName }) {
    if (!isEnabled()) throw new MfaEmailError(404, 'MFA_EMAIL_DISABLED', 'No disponible')
    if (!user?.email) throw new MfaEmailError(400, 'NO_EMAIL', 'Tu cuenta no tiene correo asociado')
    const sessionId = requireSession(token)

    const since = new Date(now() - SEND_WINDOW_MS).toISOString()
    const recent = await repo.countSince(user.id, sessionId, since)
    if (recent >= MAX_SENDS_PER_WINDOW) {
      throw new MfaEmailError(429, 'TOO_MANY_SENDS', 'Demasiados envíos. Espera unos minutos e intenta de nuevo.')
    }

    const id = crypto.randomUUID()
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
    await repo.insert({
      id,
      user_id: user.id,
      session_id: sessionId,
      code_hash: hashCode(id, code),
      expires_at: new Date(now() + CODE_TTL_MS).toISOString(),
    })

    try {
      await sendEmail(user.email, {
        nombre: user.user_metadata?.nombre || '',
        companyName: companyName || '',
        code,
        expiresMin: CODE_TTL_MS / 60000,
      })
    } catch {
      await repo.remove(id).catch(() => {})
      throw new MfaEmailError(502, 'EMAIL_SEND_FAILED', 'No pudimos enviar el correo. Intenta de nuevo en unos minutos.')
    }

    return { sent: true, emailMasked: maskEmail(user.email), expiresInSec: CODE_TTL_MS / 1000 }
  }

  async function verifyChallenge({ user, token, code }) {
    if (!isEnabled()) throw new MfaEmailError(404, 'MFA_EMAIL_DISABLED', 'No disponible')
    const sessionId = requireSession(token)
    const clean = String(code || '').trim()
    if (!/^\d{6}$/.test(clean)) throw new MfaEmailError(400, 'INVALID_CODE_FORMAT', 'Ingresa el código de 6 dígitos.')

    const row = await repo.latestPending(user.id, sessionId)
    if (!row) throw new MfaEmailError(400, 'NO_CHALLENGE', 'Solicita un código nuevo.')
    if (new Date(row.expires_at).getTime() <= now()) {
      throw new MfaEmailError(400, 'CODE_EXPIRED', 'El código expiró. Solicita uno nuevo.')
    }
    if (row.attempts >= MAX_ATTEMPTS) {
      throw new MfaEmailError(429, 'TOO_MANY_ATTEMPTS', 'Demasiados intentos. Solicita un código nuevo.')
    }

    // Consume el intento ANTES de comparar (y de forma condicional) para que intentos
    // concurrentes no puedan exceder el máximo.
    const consumed = await repo.bumpAttempts(row.id, row.attempts)
    if (!consumed) throw new MfaEmailError(429, 'TOO_MANY_ATTEMPTS', 'Intenta de nuevo en unos segundos.')

    if (!safeEqualHex(hashCode(row.id, clean), row.code_hash)) {
      throw new MfaEmailError(400, 'INVALID_CODE', 'Código incorrecto.')
    }
    await repo.markVerified(row.id, new Date(now()).toISOString())
    return { verified: true }
  }

  async function isSessionVerified({ userId, token }) {
    if (!isEnabled()) return false
    const sessionId = sessionIdFromToken(token)
    if (!sessionId) return false
    const row = await repo.latestVerified(userId, sessionId)
    if (!row?.verified_at) return false
    return now() - new Date(row.verified_at).getTime() < sessionTtlMs()
  }

  return { sendChallenge, verifyChallenge, isSessionVerified }
}

module.exports = {
  createMfaEmailService,
  MfaEmailError,
  sessionIdFromToken,
  maskEmail,
  isEnabled,
  CODE_TTL_MS,
  MAX_ATTEMPTS,
  MAX_SENDS_PER_WINDOW,
}
