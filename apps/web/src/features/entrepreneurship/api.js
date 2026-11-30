// features/entrepreneurship/api.js — capa única de red y persistencia del módulo Emprendimiento.
// Regla ELVIA®: 0 llamadas supabase.from(...) directas en src/pages/.
import { supabase } from '../../services/authService'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '')

async function getAccessToken() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.access_token || null
}

async function authFetch(path, { method = 'GET', body } = {}) {
  const token = await getAccessToken()
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
  }
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }
  if (!res.ok) {
    return { ok: false, status: res.status, data: null, error: data?.error || data?.mensaje || 'Error de comunicación con el servidor.' }
  }
  return { ok: true, status: res.status, data }
}

export const entrepreneurshipApi = {
  getAccessToken,

  getOverview() {
    return authFetch('/api/entrepreneurship/plans')
  },

  generateConsultingPlan(enfoque = '') {
    return authFetch('/api/entrepreneurship/consulting-plan', {
      method: 'POST',
      body: { enfoque },
    })
  },

  generateFractionalOffer(rolObjetivo = '') {
    return authFetch('/api/entrepreneurship/fractional-offer', {
      method: 'POST',
      body: { rolObjetivo },
    })
  },

  getFractionalPlatforms({ specialty = '', region = '', role = '' } = {}) {
    const params = new URLSearchParams()
    if (specialty) params.set('specialty', specialty)
    if (region) params.set('region', region)
    if (role) params.set('role', role)
    const qs = params.toString()
    return authFetch(`/api/entrepreneurship/fractional-platforms${qs ? `?${qs}` : ''}`)
  },

  getRemoteJobs({ q = '', includeB2 = false, lang = 'all', latamOnly = false } = {}) {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (includeB2) params.set('includeB2', 'true')
    if (lang && lang !== 'all') params.set('lang', lang)
    if (latamOnly) params.set('latamOnly', 'true')
    const qs = params.toString()
    return authFetch(`/api/entrepreneurship/remote-jobs${qs ? `?${qs}` : ''}`)
  },

  getFranchises({ sector = 'todos', country = 'todos', maxInvestment = '' } = {}) {
    const params = new URLSearchParams()
    if (sector && sector !== 'todos') params.set('sector', sector)
    if (country && country !== 'todos') params.set('country', country)
    if (maxInvestment) params.set('maxInvestment', String(maxInvestment))
    const qs = params.toString()
    return authFetch(`/api/entrepreneurship/franchises${qs ? `?${qs}` : ''}`)
  },

  /**
   * Guarda una vacante remota en saved_jobs del candidato (mismo contrato que Pipeline).
   */
  async saveRemoteJobToPipeline(userId, job) {
    if (!userId || !job) return { ok: false, error: 'Datos de vacante incompletos.' }
    const jobKey = `${(job.title || '').toLowerCase().trim()}|${(job.company || '').toLowerCase().trim()}`
    const { error } = await supabase
      .from('saved_jobs')
      .upsert(
        {
          user_id: userId,
          job_key: jobKey,
          estado: 'Descubierto',
          job_data: {
            title: job.title,
            company: job.company,
            location: job.location,
            link: job.url,
            via: `${job.source} (Remoto)`,
            snippet: job.snippet || '',
            salary: job.salary || '',
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,job_key' },
      )
    if (error) return { ok: false, error: 'No pudimos guardar la vacante en tu Pipeline.' }
    return { ok: true }
  },
}
