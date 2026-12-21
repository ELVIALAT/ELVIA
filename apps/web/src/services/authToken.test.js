import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const mockGetSession = vi.fn()
const mockRefreshSession = vi.fn()

vi.mock('./authService', () => ({
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
      refreshSession: () => mockRefreshSession(),
    },
  },
}))

import { getFreshAccessToken, fetchWithFreshAuth } from './authToken'

describe('authToken — auto-refresh JWT y reintento único en 401', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    global.fetch = originalFetch
  })

  it('devuelve el token vigente sin refrescar si expira en más de 60s', async () => {
    const future = Math.floor(Date.now() / 1000) + 600
    mockGetSession.mockResolvedValue({ data: { session: { access_token: 'tok-valid', expires_at: future } } })

    const tok = await getFreshAccessToken()
    expect(tok).toBe('tok-valid')
    expect(mockRefreshSession).not.toHaveBeenCalled()
  })

  it('refresca automáticamente cuando el token está expirado o por vencer', async () => {
    const expiring = Math.floor(Date.now() / 1000) + 15
    mockGetSession.mockResolvedValue({ data: { session: { access_token: 'tok-old', expires_at: expiring } } })
    mockRefreshSession.mockResolvedValue({ data: { session: { access_token: 'tok-new' } }, error: null })

    const tok = await getFreshAccessToken()
    expect(tok).toBe('tok-new')
    expect(mockRefreshSession).toHaveBeenCalledTimes(1)
  })

  it('reintenta una sola vez con token renovado cuando el backend responde 401', async () => {
    const future = Math.floor(Date.now() / 1000) + 600
    mockGetSession.mockResolvedValue({ data: { session: { access_token: 'tok-stale', expires_at: future } } })
    mockRefreshSession.mockResolvedValue({ data: { session: { access_token: 'tok-fresh' } }, error: null })

    global.fetch = vi.fn()
      .mockResolvedValueOnce({ status: 401 })
      .mockResolvedValueOnce({ status: 200 })

    const res = await fetchWithFreshAuth('https://api.example.com/test', { method: 'GET' })
    expect(res.status).toBe(200)
    expect(global.fetch).toHaveBeenCalledTimes(2)
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok-stale')
    expect(global.fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer tok-fresh')
  })
})
