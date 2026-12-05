jest.mock('../src/platform/email/client', () => {
  const send = jest.fn(async () => ({ data: { id: 'mail-1' } }))
  return {
    resend: { emails: { send } },
    FROM_EMAIL: 'noreply@elvia.lat',
    escapeHtml: (s) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;'),
  }
})

const { resend } = require('../src/platform/email/client')
const {
  sendInvitacionEmail,
  sendCandidatoInviteEmail,
  sendBienvenidaActivacionEmail,
} = require('../src/platform/email/tenancy')

beforeEach(() => {
  resend.emails.send.mockClear()
  process.env.RESEND_API_KEY = 're_test_key'
})

describe('tenancy candidate & activation emails (locale, unescaped subjects, safe HEX color)', () => {
  test('sendCandidatoInviteEmail usa locale en, subject sin entidades HTML y neutraliza color CSS inseguro', async () => {
    await sendCandidatoInviteEmail('cand@example.org', {
      nombre: 'Ana',
      apellido: 'Pérez',
      companyName: 'Pérez & Hijos',
      primaryColor: 'red;background:url(x)',
      activarUrl: 'https://elvia.lat/activar?t=1',
      hrUrl: 'https://elvia.lat/empresas/perez/login',
      locale: 'en',
    })

    expect(resend.emails.send).toHaveBeenCalledTimes(1)
    const arg = resend.emails.send.mock.calls[0][0]
    expect(arg.subject).toBe('Activate your access to the Pérez & Hijos program on ELVIA')
    expect(arg.html).toContain('Activate my account')
    expect(arg.html).not.toContain('red;background')
    expect(arg.html).toContain('#14B8A6')
  })

  test('sendCandidatoInviteEmail en español usa companyPlain en subject sin &amp;', async () => {
    await sendCandidatoInviteEmail('cand@example.org', {
      nombre: 'Ana',
      companyName: 'Pérez & Hijos',
      primaryColor: '#0B1F36',
      activarUrl: 'https://elvia.lat/activar?t=1',
      locale: 'es',
    })

    const arg = resend.emails.send.mock.calls[0][0]
    expect(arg.subject).toBe('Activa tu acceso al programa Pérez & Hijos en ELVIA')
    expect(arg.html).toContain('Pérez &amp; Hijos')
    expect(arg.html).toContain('#0B1F36')
  })

  test('sendBienvenidaActivacionEmail usa locale en, nombrePlain en subject y neutraliza color inseguro', async () => {
    await sendBienvenidaActivacionEmail('cand@example.org', {
      nombre: 'José & María',
      companyName: 'Acme Corp',
      primaryColor: 'javascript:evil()',
      loginUrl: 'https://elvia.lat/login',
      activatedAt: '2026-12-01T12:00:00Z',
      licenseExpiresAt: '2027-03-01T12:00:00Z',
      locale: 'en',
    })

    const arg = resend.emails.send.mock.calls[0][0]
    expect(arg.subject).toBe('Welcome to ELVIA, José & María! Your access is ready 🎉')
    expect(arg.html).toContain('Go to platform')
    expect(arg.html).not.toContain('javascript:evil()')
    expect(arg.html).toContain('#14B8A6')
  })

  test('sendInvitacionEmail en español no deja &amp; en subject', async () => {
    await sendInvitacionEmail('user@example.org', 'Luis', 'Pérez & Hijos', 'https://elvia.lat/inv', { locale: 'es' })
    const arg = resend.emails.send.mock.calls[0][0]
    expect(arg.subject).toBe('Invitación: Únete a Pérez & Hijos en ELVIA')
  })
})
