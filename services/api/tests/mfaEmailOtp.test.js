// MFA por correo: seguridad del código (hash, caducidad, intentos, sesión) y middleware requireMFA.
const { createMfaEmailService, MfaEmailError, maskEmail, MAX_ATTEMPTS, MAX_SENDS_PER_WINDOW } = require('../src/modules/mfa/mfaEmail.service')
const { buildMfaCodeEmail } = require('../src/platform/email/tenancy')

process.env.MFA_OTP_PEPPER = 'test-pepper'

const jwt = (payload) => `x.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.y`
const TOKEN = jwt({ session_id: 'sess-1', aal: 'aal1' })
const USER = { id: 'u1', email: 'director@apaz.com', user_metadata: { nombre: 'Alejandro' } }

function fakeRepo() {
  const rows = []
  return {
    rows,
    async countSince(userId, sid, sinceIso) {
      return rows.filter((r) => r.user_id === userId && r.session_id === sid && r.created_at >= sinceIso).length
    },
    async insert(row) { rows.push({ attempts: 0, verified_at: null, created_at: new Date(Date.now()).toISOString(), ...row }) },
    async remove(id) { const i = rows.findIndex((r) => r.id === id); if (i >= 0) rows.splice(i, 1) },
    async latestPending(userId, sid) {
      return [...rows].reverse().find((r) => r.user_id === userId && r.session_id === sid && !r.verified_at) || null
    },
    async bumpAttempts(id, cur) {
      const r = rows.find((x) => x.id === id)
      if (!r || r.attempts !== cur) return false
      r.attempts = cur + 1
      return true
    },
    async markVerified(id, iso) { rows.find((x) => x.id === id).verified_at = iso },
    async latestVerified(userId, sid) {
      return [...rows].reverse().find((r) => r.user_id === userId && r.session_id === sid && r.verified_at) || null
    },
  }
}

function setup({ clock } = {}) {
  const repo = fakeRepo()
  const sent = []
  const sendEmail = jest.fn(async (to, opts) => { sent.push({ to, ...opts }) })
  const svc = createMfaEmailService({ repo, sendEmail, now: clock || (() => Date.now()) })
  return { repo, sent, sendEmail, svc }
}

describe('mfaEmail.service', () => {
  test('envía el código al correo del usuario autenticado y NO guarda el código en claro', async () => {
    const { svc, sent, repo } = setup()
    const out = await svc.sendChallenge({ user: USER, token: TOKEN, companyName: 'APAZ TS' })
    expect(out.sent).toBe(true)
    expect(out.emailMasked).toBe('di••••••@apaz.com')
    expect(sent).toHaveLength(1)
    expect(sent[0].to).toBe('director@apaz.com')
    expect(sent[0].code).toMatch(/^\d{6}$/)
    expect(JSON.stringify(repo.rows)).not.toContain(sent[0].code)
    expect(repo.rows[0].code_hash).toMatch(/^[0-9a-f]{64}$/)
  })

  test('verifica el código correcto y deja la sesión verificada', async () => {
    const { svc, sent } = setup()
    await svc.sendChallenge({ user: USER, token: TOKEN })
    expect(await svc.isSessionVerified({ userId: 'u1', token: TOKEN })).toBe(false)
    await expect(svc.verifyChallenge({ user: USER, token: TOKEN, code: sent[0].code })).resolves.toEqual({ verified: true })
    expect(await svc.isSessionVerified({ userId: 'u1', token: TOKEN })).toBe(true)
  })

  test('la verificación está ligada a la sesión: otra sesión NO queda verificada', async () => {
    const { svc, sent } = setup()
    await svc.sendChallenge({ user: USER, token: TOKEN })
    await svc.verifyChallenge({ user: USER, token: TOKEN, code: sent[0].code })
    const otherSession = jwt({ session_id: 'sess-2' })
    expect(await svc.isSessionVerified({ userId: 'u1', token: otherSession })).toBe(false)
    expect(await svc.isSessionVerified({ userId: 'otro', token: TOKEN })).toBe(false)
  })

  test('código incorrecto se rechaza; tras MAX_ATTEMPTS se bloquea incluso con el código bueno', async () => {
    const { svc, sent } = setup()
    await svc.sendChallenge({ user: USER, token: TOKEN })
    const bad = sent[0].code === '000000' ? '111111' : '000000'
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      await expect(svc.verifyChallenge({ user: USER, token: TOKEN, code: bad })).rejects.toMatchObject({ code: 'INVALID_CODE' })
    }
    await expect(svc.verifyChallenge({ user: USER, token: TOKEN, code: sent[0].code })).rejects.toMatchObject({ code: 'TOO_MANY_ATTEMPTS' })
    expect(await svc.isSessionVerified({ userId: 'u1', token: TOKEN })).toBe(false)
  })

  test('el código expira a los 10 minutos', async () => {
    let t = Date.now()
    const { svc, sent } = setup({ clock: () => t })
    await svc.sendChallenge({ user: USER, token: TOKEN })
    t += 10 * 60 * 1000 + 1000
    await expect(svc.verifyChallenge({ user: USER, token: TOKEN, code: sent[0].code })).rejects.toMatchObject({ code: 'CODE_EXPIRED' })
  })

  test('limita los envíos por ventana', async () => {
    const { svc } = setup()
    for (let i = 0; i < MAX_SENDS_PER_WINDOW; i++) await svc.sendChallenge({ user: USER, token: TOKEN })
    await expect(svc.sendChallenge({ user: USER, token: TOKEN })).rejects.toMatchObject({ status: 429, code: 'TOO_MANY_SENDS' })
  })

  test('un código ya usado no sirve de nuevo (single-use)', async () => {
    const { svc, sent } = setup()
    await svc.sendChallenge({ user: USER, token: TOKEN })
    await svc.verifyChallenge({ user: USER, token: TOKEN, code: sent[0].code })
    await expect(svc.verifyChallenge({ user: USER, token: TOKEN, code: sent[0].code })).rejects.toMatchObject({ code: 'NO_CHALLENGE' })
  })

  test('fail-closed sin session_id en el JWT', async () => {
    const { svc } = setup()
    const noSession = jwt({ aal: 'aal1' })
    await expect(svc.sendChallenge({ user: USER, token: noSession })).rejects.toMatchObject({ code: 'NO_SESSION' })
    expect(await svc.isSessionVerified({ userId: 'u1', token: noSession })).toBe(false)
  })

  test('si el correo falla, no deja un desafío huérfano y devuelve 502 sin detalles crudos', async () => {
    const repo = fakeRepo()
    const svc = createMfaEmailService({ repo, sendEmail: async () => { throw new Error('resend api key abc') } })
    const err = await svc.sendChallenge({ user: USER, token: TOKEN }).catch((e) => e)
    expect(err).toBeInstanceOf(MfaEmailError)
    expect(err.status).toBe(502)
    expect(err.message).not.toContain('abc')
    expect(repo.rows).toHaveLength(0)
  })

  test('formato inválido de código', async () => {
    const { svc } = setup()
    await expect(svc.verifyChallenge({ user: USER, token: TOKEN, code: '12ab56' })).rejects.toMatchObject({ code: 'INVALID_CODE_FORMAT' })
  })

  test('se puede deshabilitar con MFA_EMAIL_OTP_ENABLED=false', async () => {
    process.env.MFA_EMAIL_OTP_ENABLED = 'false'
    try {
      const { svc } = setup()
      await expect(svc.sendChallenge({ user: USER, token: TOKEN })).rejects.toMatchObject({ code: 'MFA_EMAIL_DISABLED' })
      expect(await svc.isSessionVerified({ userId: 'u1', token: TOKEN })).toBe(false)
    } finally {
      delete process.env.MFA_EMAIL_OTP_ENABLED
    }
  })

  test('maskEmail', () => {
    expect(maskEmail('a@b.com')).toBe('a•••@b.com')
    expect(maskEmail('')).toBe('')
  })
})

describe('buildMfaCodeEmail', () => {
  test('incluye logo, código y caducidad; escapa datos dinámicos y no usa ®', () => {
    const { subject, html } = buildMfaCodeEmail('a@b.com', { nombre: '<b>x</b>', companyName: 'ACME "&"', code: '123456', expiresMin: 10 })
    expect(subject).toContain('123456')
    expect(html).toContain('1&nbsp;2&nbsp;3&nbsp;4&nbsp;5&nbsp;6')
    expect(html).toContain('/LOGOS/ELVIA_logo_fondo_transparente.png')
    expect(html).toContain('10 minutos')
    expect(html).not.toContain('<b>x</b>')
    expect(subject + html).not.toContain('ELVIA\u00AE')
  })
  test('solo dígitos en el código (anti-inyección)', () => {
    const { html } = buildMfaCodeEmail('a@b.com', { code: '12<script>3456' })
    expect(html).not.toContain('<script>')
  })
})

describe('requireMFA (tenant) con alternativa por correo', () => {
  const requireMFA = require('../src/middleware/requireMFA')
  const mockRes = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r }

  afterEach(() => { jest.resetModules(); jest.dontMock('../src/modules/mfa/mfaEmail.repository') })

  test('sin require_mfa en el tenant → pasa', async () => {
    const next = jest.fn()
    await requireMFA({ token: TOKEN, user: USER }, mockRes(), next)
    expect(next).toHaveBeenCalled()
  })

  test('aal2 → pasa', async () => {
    const next = jest.fn()
    await requireMFA({ companyRequiresMFA: true, token: jwt({ aal: 'aal2' }), user: USER }, mockRes(), next)
    expect(next).toHaveBeenCalled()
  })

  test('aal1 sin verificación por correo → 403 MFA_REQUIRED (fail-closed aunque falle la BD)', async () => {
    const res = mockRes()
    const next = jest.fn()
    await requireMFA({ companyRequiresMFA: true, token: TOKEN, user: USER }, res, next)
    expect(next).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(403)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'MFA_REQUIRED' }))
  })

  test('aal1 con código de correo verificado en la sesión → pasa', async () => {
    jest.resetModules()
    jest.doMock('../src/modules/mfa/mfaEmail.repository', () => ({
      latestVerified: async () => ({ verified_at: new Date().toISOString() }),
    }))
    const fresh = require('../src/middleware/requireMFA')
    const next = jest.fn()
    await fresh({ companyRequiresMFA: true, token: TOKEN, user: USER }, mockRes(), next)
    expect(next).toHaveBeenCalled()
  })

  test('la verificación por correo vencida (>8h) NO sirve', async () => {
    jest.resetModules()
    jest.doMock('../src/modules/mfa/mfaEmail.repository', () => ({
      latestVerified: async () => ({ verified_at: new Date(Date.now() - 9 * 3600 * 1000).toISOString() }),
    }))
    const fresh = require('../src/middleware/requireMFA')
    const res = mockRes()
    const next = jest.fn()
    await fresh({ companyRequiresMFA: true, token: TOKEN, user: USER }, res, next)
    expect(next).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(403)
  })
})
