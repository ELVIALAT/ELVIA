// features/mfa/api.js — capa única de red para el segundo factor por correo (HR).
// Regla ELVIA: 0 llamadas directas a Supabase/backend desde src/pages/.
import { supabase } from '../../services/authService'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '')

async function authFetch(path, { method = 'GET', body } = {}) {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  let data = null
  try { data = await res.json() } catch { /* sin cuerpo */ }
  if (!res.ok) {
    const err = new Error(data?.error || `Error ${res.status}`)
    err.status = res.status
    err.code = data?.code || null
    throw err
  }
  return data
}

/** { enabled, verified } — enabled: el tenant exige MFA y el correo está habilitado. Nunca lanza. */
export async function getEmailMfaStatus() {
  try {
    const d = await authFetch('/api/mfa/email/status')
    return { enabled: Boolean(d?.enabled), verified: Boolean(d?.verified) }
  } catch {
    return { enabled: false, verified: false }
  }
}

/** Envía el código al correo de la sesión. Devuelve { emailMasked, expiresInSec }. */
export async function sendEmailMfaCode() {
  return authFetch('/api/mfa/email/send', { method: 'POST', body: {} })
}

/** Verifica el código de 6 dígitos. Lanza Error con .code si falla. */
export async function verifyEmailMfaCode(code) {
  return authFetch('/api/mfa/email/verify', { method: 'POST', body: { code } })
}
