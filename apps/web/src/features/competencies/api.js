// features/competencies/api.js
// Capa HTTP del módulo Competencias 2.0: adjunta JWT vigente de Supabase (con auto-refresh) y X-ELVIA-Locale.
import { fetchWithFreshAuth } from '../../services/authToken'
import i18n from '../../i18n'

function getBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || 'http://localhost:3001').trim().replace(/\/+$/, '')
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
}

function getLocaleHeader() {
  return i18n?.language === 'en' ? 'en' : 'es'
}

function getBaseHeaders() {
  return {
    'Content-Type': 'application/json',
    'X-ELVIA-Locale': getLocaleHeader(),
  }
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

export const competenciesApi = {
  async getInstrument(band) {
    const qs = band ? `?band=${encodeURIComponent(band)}` : ''
    const res = await fetchWithFreshAuth(`${getBaseUrl()}/api/competencies/instrument${qs}`, {
      method: 'GET',
      headers: getBaseHeaders(),
      cache: 'no-store',
    })
    return parseResponse(res, 'No pudimos cargar la evaluación de competencias.')
  },

  async getLatest() {
    const res = await fetchWithFreshAuth(`${getBaseUrl()}/api/competencies/latest`, {
      method: 'GET',
      headers: getBaseHeaders(),
      cache: 'no-store',
    })
    return parseResponse(res, 'No pudimos cargar tus resultados de competencias.')
  },

  async submit(payload) {
    const res = await fetchWithFreshAuth(`${getBaseUrl()}/api/competencies/submit`, {
      method: 'POST',
      headers: getBaseHeaders(),
      cache: 'no-store',
      body: JSON.stringify(payload),
    })
    return parseResponse(res, 'No pudimos procesar tu evaluación de competencias.')
  },

  async toggleAction(payload) {
    const res = await fetchWithFreshAuth(`${getBaseUrl()}/api/competencies/actions`, {
      method: 'PUT',
      headers: getBaseHeaders(),
      cache: 'no-store',
      body: JSON.stringify(payload),
    })
    return parseResponse(res, 'No pudimos guardar el avance de la acción.')
  },

  async getWeeklyPlan(weekKey) {
    const qs = weekKey ? `?week=${encodeURIComponent(weekKey)}` : ''
    const res = await fetchWithFreshAuth(`${getBaseUrl()}/api/competencies/weekly-plan${qs}`, {
      method: 'GET',
      headers: getBaseHeaders(),
      cache: 'no-store',
    })
    return parseResponse(res, 'No pudimos cargar tu plan semanal.')
  },

  async toggleWeeklyCheck(payload) {
    const res = await fetchWithFreshAuth(`${getBaseUrl()}/api/competencies/weekly-plan/check`, {
      method: 'PUT',
      headers: getBaseHeaders(),
      cache: 'no-store',
      body: JSON.stringify(payload),
    })
    return parseResponse(res, 'No pudimos actualizar tu bloque semanal.')
  },

  async updateDigestPreference(optOut) {
    const res = await fetchWithFreshAuth(`${getBaseUrl()}/api/competencies/digest-preference`, {
      method: 'PUT',
      headers: getBaseHeaders(),
      cache: 'no-store',
      body: JSON.stringify({ optOut: Boolean(optOut) }),
    })
    return parseResponse(res, 'No pudimos guardar tu preferencia de correo semanal.')
  },
}
