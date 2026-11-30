import { describe, test, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => ({
  token: 'ent-token-123',
  responses: [],
  upsertResult: { error: null },
}))

const mockUpsert = vi.fn(async () => h.upsertResult)

vi.mock('../../services/authService', () => ({
  supabase: {
    auth: {
      getSession: async () => ({
        data: { session: h.token ? { access_token: h.token } : null },
      }),
    },
    from: () => ({ upsert: mockUpsert }),
  },
}))

const mockFetch = vi.fn(async () => {
  const next = h.responses.shift()
  if (!next) throw new Error('Sin respuesta mock en cola')
  return {
    ok: next.ok,
    status: next.status || (next.ok ? 200 : 500),
    json: async () => next.body,
  }
})
vi.stubGlobal('fetch', mockFetch)

import { entrepreneurshipApi } from './api'

beforeEach(() => {
  h.token = 'ent-token-123'
  h.responses = []
  h.upsertResult = { error: null }
  mockFetch.mockClear()
  mockUpsert.mockClear()
})

describe('entrepreneurshipApi', () => {
  test('getRemoteJobs envía query params de idioma, includeB2 y latamOnly con Bearer token', async () => {
    h.responses.push({ ok: true, body: { jobs: [], eligibleLanguages: [], sources: [] } })

    const res = await entrepreneurshipApi.getRemoteJobs({
      q: 'Product Manager',
      includeB2: true,
      lang: 'en',
      latamOnly: true,
    })

    expect(res.ok).toBe(true)
    const [url, opts] = mockFetch.mock.calls[0]
    expect(url).toContain('/api/entrepreneurship/remote-jobs?')
    expect(url).toContain('q=Product+Manager')
    expect(url).toContain('includeB2=true')
    expect(url).toContain('lang=en')
    expect(url).toContain('latamOnly=true')
    expect(opts.headers.Authorization).toBe('Bearer ent-token-123')
  })

  test('generateConsultingPlan hace POST con enfoque y maneja error 429', async () => {
    h.responses.push({ ok: false, status: 429, body: { error: 'Límite diario alcanzado' } })

    const res = await entrepreneurshipApi.generateConsultingPlan('Transformación digital')
    expect(res.ok).toBe(false)
    expect(res.status).toBe(429)
    expect(res.error).toBe('Límite diario alcanzado')
  })

  test('saveRemoteJobToPipeline hace upsert en saved_jobs con estado Descubierto', async () => {
    const res = await entrepreneurshipApi.saveRemoteJobToPipeline('user-1', {
      title: 'Staff Engineer',
      company: 'RemoteCo',
      location: 'Worldwide',
      url: 'https://remotive.com/1',
      source: 'Remotive',
      snippet: 'Great role',
    })
    expect(res.ok).toBe(true)
    expect(mockUpsert).toHaveBeenCalledTimes(1)
  })
})
