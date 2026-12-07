// features/landing/api.js
// Capa única de datos de la Landing pública: encapsula acceso a Supabase (reutilizando
// el singleton de authService para evitar "Multiple GoTrueClient instances") y al backend REST.
import { supabase } from '../../services/authService'

const DEFAULT_API_URL = (typeof window !== 'undefined' && window.location.hostname === 'localhost')
  ? 'http://localhost:3001'
  : 'https://elvia-production.up.railway.app'

const API_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).trim().replace(/\/+$/, '')

export const VALID_LANDING_EDITIONS = new Set(['editorial', 'executive'])
export const VALID_LANDING_FOCUSES = new Set(['hr_corporate', 'exec_transition'])

export const DEFAULT_LANDING_EXPERIENCE = Object.freeze({
  seo_title: '',
  seo_meta_description: '',
  landing_edition: 'editorial',
  landing_focus: 'hr_corporate',
})

export function normalizeLandingExperienceFromRows(rows = []) {
  const out = { ...DEFAULT_LANDING_EXPERIENCE }
  if (!Array.isArray(rows)) return out
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    if (row.config_key === 'seo_title') out.seo_title = String(row.config_value || '')
    if (row.config_key === 'seo_meta_description') out.seo_meta_description = String(row.config_value || '')
    if (row.config_key === 'landing_edition' && VALID_LANDING_EDITIONS.has(row.config_value)) {
      out.landing_edition = row.config_value
    }
    if (row.config_key === 'landing_focus' && VALID_LANDING_FOCUSES.has(row.config_value)) {
      out.landing_focus = row.config_value
    }
  }
  return out
}

export function normalizeLandingExperiencePayload(payload) {
  if (Array.isArray(payload)) {
    return normalizeLandingExperienceFromRows(payload)
  }
  const out = { ...DEFAULT_LANDING_EXPERIENCE }
  if (!payload || typeof payload !== 'object') return out
  if (typeof payload.seo_title === 'string') out.seo_title = payload.seo_title
  if (typeof payload.seo_meta_description === 'string') out.seo_meta_description = payload.seo_meta_description
  if (VALID_LANDING_EDITIONS.has(payload.landing_edition)) {
    out.landing_edition = payload.landing_edition
  }
  if (VALID_LANDING_FOCUSES.has(payload.landing_focus)) {
    out.landing_focus = payload.landing_focus
  }
  return out
}

export const landingApi = {
  async getLandingConfig() {
    try {
      const { data, error } = await supabase.from('landing_config').select('config_key, config_value')
      if (error || !Array.isArray(data)) return []
      return data
    } catch {
      return []
    }
  },

  async getLandingExperience() {
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
      const timer = controller ? setTimeout(() => controller.abort(), 2500) : null
      const res = await fetch(`${API_URL}/api/public/landing-config`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller?.signal,
      })
      if (timer) clearTimeout(timer)
      if (res.ok) {
        const body = await res.json()
        return normalizeLandingExperiencePayload(body)
      }
    } catch {
      // Fallback silencioso a lectura directa de landing_config o defaults seguros
    }

    const rows = await this.getLandingConfig()
    return normalizeLandingExperienceFromRows(rows)
  },

  async getPublicLocale() {
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
      const timer = controller ? setTimeout(() => controller.abort(), 2500) : null
      const res = await fetch(`${API_URL}/api/public/locale`, {
        method: 'GET',
        signal: controller?.signal,
      })
      if (timer) clearTimeout(timer)
      if (!res.ok) return null
      return await res.json()
    } catch {
      return null
    }
  },

  trackVisit() {
    if (typeof window === 'undefined' || window.location.hostname === 'localhost') return
    fetch(`${API_URL}/api/waitlist/track`, { method: 'POST' }).catch(() => {})
  },

  async sendContactoComercial({ nombre, empresa, email, telefono = '', mensaje = '', referral_code = '' }) {
    const res = await fetch(`${API_URL}/api/email/contacto-comercial`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre, empresa, email, telefono, mensaje, referral_code }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.error || 'Error enviando solicitud')
    }
    return res.json()
  },
}
