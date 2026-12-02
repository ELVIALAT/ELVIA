import { describe, test, expect, vi, beforeEach } from 'vitest'

const getSession = vi.hoisted(() => vi.fn())
vi.mock('../../services/authService', () => ({ supabase: { auth: { getSession } } }))

import { getEmailMfaStatus, sendEmailMfaCode, verifyEmailMfaCode } from './api'

const ok = (body) => Promise.resolve({ ok: true, status: 200, json: async () => body })
const fail = (status, body) => Promise.resolve({ ok: false, status, json: async () => body })

beforeEach(() => {
  getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } })
  globalThis.fetch = vi.fn()
})

describe('features/mfa/api', () => {
  test('status adjunta el JWT y nunca lanza (falla → deshabilitado)', async () => {
    globalThis.fetch.mockReturnValueOnce(ok({ enabled: true, verified: false }))
    expect(await getEmailMfaStatus()).toEqual({ enabled: true, verified: false })
    expect(globalThis.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok')

    globalThis.fetch.mockReturnValueOnce(fail(500, { error: 'x' }))
    expect(await getEmailMfaStatus()).toEqual({ enabled: false, verified: false })
  })

  test('send hace POST a /api/mfa/email/send', async () => {
    globalThis.fetch.mockReturnValueOnce(ok({ sent: true, emailMasked: 'a••@b.com', expiresInSec: 600 }))
    const out = await sendEmailMfaCode()
    expect(out.emailMasked).toBe('a••@b.com')
    const [url, init] = globalThis.fetch.mock.calls[0]
    expect(url).toMatch(/\/api\/mfa\/email\/send$/)
    expect(init.method).toBe('POST')
  })

  test('verify envía el código y propaga mensaje + code del servidor', async () => {
    globalThis.fetch.mockReturnValueOnce(fail(400, { error: 'Código incorrecto.', code: 'INVALID_CODE' }))
    await expect(verifyEmailMfaCode('123456')).rejects.toMatchObject({ message: 'Código incorrecto.', code: 'INVALID_CODE', status: 400 })
    expect(JSON.parse(globalThis.fetch.mock.calls[0][1].body)).toEqual({ code: '123456' })
  })
})
