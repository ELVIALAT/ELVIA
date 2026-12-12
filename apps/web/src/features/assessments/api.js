// features/assessments/api.js
// Capa HTTP de evaluaciones estratégicas (Ikigai 2.0 MaxDiff).
import { supabase } from '../../services/authService'
import i18n from '../../i18n'

function getBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || 'http://localhost:3001').trim().replace(/\/+$/, '')
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
}

function getLocaleHeader() {
  return i18n?.language === 'en' ? 'en' : 'es'
}

async function getAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession()
  const headers = {
    'Content-Type': 'application/json',
    'X-ELVIA-Locale': getLocaleHeader(),
  }
  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`
  }
  return headers
}

async function parseResponse(res, fallbackMsg) {
  let body = null
  try {
    body = await res.json()
  } catch {
    body = null
  }
  if (!res.ok) {
    const err = new Error(body?.error || body?.mensaje || fallbackMsg || `Error ${res.status}`)
    err.status = res.status
    err.scope = body?.scope
    throw err
  }
  return body
}

export const assessmentsApi = {
  async getIkigaiQuestions(locale) {
    const headers = await getAuthHeaders()
    const qs = locale ? `?locale=${encodeURIComponent(locale)}` : ''
    const res = await fetch(`${getBaseUrl()}/api/assessments/ikigai/questions${qs}`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    })
    return parseResponse(res, 'No pudimos cargar el test Ikigai 2.0.')
  },

  async getLatestIkigai() {
    const headers = await getAuthHeaders()
    const res = await fetch(`${getBaseUrl()}/api/assessments/ikigai/latest`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    })
    return parseResponse(res, 'No pudimos cargar tu evaluación de Ikigai.')
  },

  async submitIkigai(payload) {
    const headers = await getAuthHeaders()
    const res = await fetch(`${getBaseUrl()}/api/assessments/ikigai/submit`, {
      method: 'POST',
      headers,
      cache: 'no-store',
      body: JSON.stringify(payload),
    })
    return parseResponse(res, 'No pudimos procesar tu evaluación de Ikigai.')
  },
}
