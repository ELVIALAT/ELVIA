const DEFAULT_API_URL =
  typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:3001'
    : 'https://elvia-production.up.railway.app'

const API_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).trim().replace(/\/+$/, '')

/**
 * Consulta piezas de contenido publicadas en ELVIA (artículos e infografías).
 * Devuelve [] silenciosamente si falla la red o si fetch no está mockeado en tests.
 *
 * @param {'article'|'infographic'} [kind]
 * @returns {Promise<Array>}
 */
export async function fetchPublishedMarketingContent(kind) {
  if (typeof fetch !== 'function') return []
  try {
    const qs = kind ? `?kind=${encodeURIComponent(kind)}` : ''
    const res = await fetch(`${API_URL}/api/public/content${qs}`, {
      method: 'GET',
      cache: 'no-store',
    })
    if (!res || !res.ok) return []
    const json = await res.json().catch(() => null)
    return Array.isArray(json?.items) ? json.items : []
  } catch {
    return []
  }
}
