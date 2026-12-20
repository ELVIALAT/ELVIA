// features/salary-guide/api.js — Capa única de red para Guía Salarial ELVIA (participante + Admin).
import { supabase } from '../../services/authService'
import i18n from '../../i18n'
import { normalizeLocale } from '../../context/LocaleStore'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '')

async function getAccessToken() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.access_token || null
}

async function apiFetch(path, { method = 'GET', body } = {}) {
  const token = await getAccessToken()
  const headers = {
    'X-ELVIA-Locale': normalizeLocale(i18n.language) || 'es',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
  }
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    cache: 'no-store',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      data,
      error: data?.error || data?.message || 'Error de comunicación con el servidor.',
    }
  }
  return { ok: true, status: res.status, data }
}

export const salaryGuideApi = {
  getMeta() {
    return apiFetch('/api/salary-guides/meta')
  },
  getBenchmarks({ country = '', area = '', seniority = '', companySize = '', q = '' } = {}) {
    const params = new URLSearchParams()
    if (country) params.set('country', country)
    if (area) params.set('area', area)
    if (seniority) params.set('seniority', seniority)
    if (companySize) params.set('companySize', companySize)
    if (q) params.set('q', q)
    const qs = params.toString()
    return apiFetch(`/api/salary-guides/benchmarks${qs ? `?${qs}` : ''}`)
  },
  compare(payload) {
    return apiFetch('/api/salary-guides/compare', { method: 'POST', body: payload })
  },
  getReports() {
    return apiFetch('/api/salary-guides/reports')
  },
  generateNegotiationBrief(payload) {
    return apiFetch('/api/salary-guides/negotiation-brief', { method: 'POST', body: payload })
  },

  // ── Admin (/api/admin/salary-guides) ──────────────────────────────────────
  listEditions() {
    return apiFetch('/api/admin/salary-guides/editions')
  },
  createEdition(payload) {
    return apiFetch('/api/admin/salary-guides/editions', { method: 'POST', body: payload })
  },
  updateEdition(id, payload) {
    return apiFetch(`/api/admin/salary-guides/editions/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload })
  },
  importBenchmarks(editionId, { mode = 'append', rows }) {
    return apiFetch(`/api/admin/salary-guides/editions/${encodeURIComponent(editionId)}/import`, {
      method: 'POST',
      body: { mode, rows },
    })
  },
  async downloadTemplateCsv() {
    const token = await getAccessToken()
    const res = await fetch(`${API}/api/admin/salary-guides/template.csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: 'no-store',
    })
    if (!res.ok) throw new Error('No se pudo descargar la plantilla CSV.')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'plantilla-guia-salarial-elvia.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  },
}
