// services/authToken.js
// Helper compartido para obtener un JWT vigente de Supabase y reintentar 1 vez en HTTP 401.
import { supabase } from './authService'

const EXPIRY_BUFFER_SECONDS = 60

function isExpiringSoon(session) {
  if (!session?.access_token) return true
  if (!session.expires_at) return false
  const nowSec = Math.floor(Date.now() / 1000)
  return Number(session.expires_at) - nowSec <= EXPIRY_BUFFER_SECONDS
}

export async function getFreshAccessToken({ forceRefresh = false } = {}) {
  try {
    if (!forceRefresh) {
      const { data } = await supabase.auth.getSession()
      const current = data?.session
      if (current?.access_token && !isExpiringSoon(current)) {
        return current.access_token
      }
    }
    const { data: refreshed, error } = await supabase.auth.refreshSession()
    if (!error && refreshed?.session?.access_token) {
      return refreshed.session.access_token
    }
    if (!forceRefresh) {
      const { data } = await supabase.auth.getSession()
      return data?.session?.access_token || null
    }
    return null
  } catch {
    return null
  }
}

export async function fetchWithFreshAuth(url, options = {}) {
  const buildHeaders = (token) => {
    const base = { ...(options.headers || {}) }
    if (token) base.Authorization = `Bearer ${token}`
    return base
  }

  let token = await getFreshAccessToken({ forceRefresh: false })
  let res = await fetch(url, { ...options, headers: buildHeaders(token) })

  if (res.status === 401) {
    const refreshed = await getFreshAccessToken({ forceRefresh: true })
    if (refreshed && refreshed !== token) {
      token = refreshed
      res = await fetch(url, { ...options, headers: buildHeaders(token) })
    }
  }
  return res
}
