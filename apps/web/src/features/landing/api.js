// features/landing/api.js
// Capa única de datos de la Landing pública: encapsula acceso a Supabase (reutilizando
// el singleton de authService para evitar "Multiple GoTrueClient instances") y al backend REST.
import { supabase } from '../../services/authService'

const DEFAULT_API_URL = (typeof window !== 'undefined' && window.location.hostname === 'localhost')
  ? 'http://localhost:3001'
  : 'https://elvia-production.up.railway.app'

const API_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).trim().replace(/\/+$/, '')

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

  async sendContactoComercial({ nombre, empresa, email, telefono = '', mensaje = '' }) {
    const res = await fetch(`${API_URL}/api/email/contacto-comercial`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre, empresa, email, telefono, mensaje }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.error || 'Error enviando solicitud')
    }
    return res.json()
  },
}
