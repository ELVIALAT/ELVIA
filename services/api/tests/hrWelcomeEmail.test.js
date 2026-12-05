// Email de bienvenida HR: contenido dinámico, branding y escape anti-XSS.
const {
  buildHRWelcomeEmail,
  buildMfaCodeEmail,
  buildInternalStaffInviteEmail,
  buildManagedLicenseEmail,
  buildSupportTicketEmail,
} = require('../src/platform/email/tenancy')
const { buildCVEmail, buildOTPEmail } = require('../src/platform/email/transactional')

const base = {
  hrNombre: 'Alejandro',
  companyName: 'APAZ TS',
  hrUrl: 'https://elvialat.netlify.app/empresas/apaz-ts/hr',
  setupLink: 'https://evk.supabase.co/auth/v1/verify?token=abc&type=recovery',
  plan: 'enterprise',
  programName: 'Programa APAZ TS',
  primaryColor: '#021b40',
  now: new Date('2026-12-01T15:00:00Z'), // 09:00 CDMX
}

describe('buildHRWelcomeEmail', () => {
  test('incluye logo ELVIA, agradecimiento, CTA, portal y licencia', () => {
    const { subject, html } = buildHRWelcomeEmail('director@apaz.com', base)
    expect(subject).toContain('APAZ TS')
    expect(html).toContain('/LOGOS/ELVIA_logo_fondo_transparente.png')
    expect(html).toContain('Gracias por confiar')
    expect(html).toContain('Buenos días, Alejandro')
    expect(html).toContain('href="https://evk.supabase.co/auth/v1/verify?token=abc&amp;type=recovery"')
    expect(html).toContain('https://elvialat.netlify.app/empresas/apaz-ts/hr')
    expect(html).toContain('Enterprise')
    expect(html).toContain('Programa APAZ TS')
    expect(html).toContain('#021b40')
  })

  test('no usa el símbolo de marca registrada junto a ELVIA', () => {
    const { subject, html } = buildHRWelcomeEmail('a@b.com', base)
    expect(subject + html).not.toContain('ELVIA\u00AE')
  })

  test('paso MFA solo cuando el tenant lo exige', () => {
    expect(buildHRWelcomeEmail('a@b.com', { ...base, requireMfa: true }).html).toContain('verificación en dos pasos')
    expect(buildHRWelcomeEmail('a@b.com', { ...base, requireMfa: false }).html).not.toContain('verificación en dos pasos')
  })

  test('copy adaptado a universidades', () => {
    const { html } = buildHRWelcomeEmail('a@b.com', { ...base, sector: 'university' })
    expect(html).toContain('estudiantes y egresados')
    expect(html).toContain('gestor/a del programa')
  })

  test('escapa datos dinámicos y descarta logos/colores inseguros', () => {
    const { html } = buildHRWelcomeEmail('a@b.com', {
      ...base,
      hrNombre: '<script>x</script>',
      companyName: 'ACME "><img onerror=1>',
      companyLogoUrl: 'javascript:alert(1)',
      primaryColor: 'red;background:url(x)',
    })
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img onerror')
    expect(html).not.toContain('javascript:')
    expect(html).not.toContain('red;background')
  })

  test('muestra logo del cliente solo si es https', () => {
    const { html } = buildHRWelcomeEmail('a@b.com', { ...base, companyLogoUrl: 'https://cdn.example.com/logo.png' })
    expect(html).toContain('https://cdn.example.com/logo.png')
  })
})

describe('templates corporativos adicionales (equipo, licencias y soporte)', () => {
  test('buildInternalStaffInviteEmail incluye branding ELVIA, escapa HTML y evita símbolo ®', () => {
    const { subject, html } = buildInternalStaffInviteEmail({
      nombre: 'Andrés <b>Paz</b>',
      roleLabel: 'KAM',
      actionUrl: 'https://evk.supabase.co/auth/v1/verify?token=1&type=recovery',
      adminUrl: 'https://elvialat.netlify.app/admin',
    })
    expect(subject).toContain('ELVIA')
    expect(html).toContain('/LOGOS/ELVIA_logo_fondo_transparente.png')
    expect(html).not.toContain('<b>Paz</b>')
    expect(subject + html).not.toContain('ELVIA\u00AE')
  })

  test('buildManagedLicenseEmail co-brandea con logo https del cliente sobre header blanco contrastado y escapa contenido', () => {
    const { subject, html } = buildManagedLicenseEmail({
      companyName: 'APAZ TS',
      companyLogoUrl: 'https://cdn.apaz.com/logo.png',
      nombre: 'Camila',
      activationDays: 10,
      activateUrl: 'https://elvialat.netlify.app/empresas/apaz-ts/activar#licencia=abc',
    })
    expect(subject).toContain('APAZ TS')
    expect(html).toContain('background:#FFFFFF')
    expect(html).not.toMatch(/style="background:#0B1F36[^>]*>[^<]*<[^]*ELVIA_logo_fondo_transparente\.png/)
    expect(html).toContain('https://cdn.apaz.com/logo.png')
    expect(html).toContain('10 días calendario')
    expect(subject + html).not.toContain('ELVIA\u00AE')
  })

  test('buildSupportTicketEmail muestra folio, header claro para el logo y escapa XSS en subject', () => {
    const { subject, html } = buildSupportTicketEmail({
      ticketId: '05c2f311-1111-2222-3333-444444444444',
      companyName: 'APAZ TS',
      subject: '<img src=x onerror=alert(1)> Necesito reporte',
    })
    expect(subject).toContain('05c2f311')
    expect(html).toContain('background:#FFFFFF')
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
  })

  test('ningún template corporativo coloca ELVIA_logo_fondo_transparente sobre fondo NAVY oscuro', () => {
    const staff = buildInternalStaffInviteEmail({ nombre: 'Andrés', roleLabel: 'KAM', actionUrl: 'https://x.test/a', adminUrl: 'https://x.test/admin' }).html
    const license = buildManagedLicenseEmail({ companyName: 'APAZ TS', activateUrl: 'https://x.test/act' }).html
    const support = buildSupportTicketEmail({ ticketId: 'abc12345', companyName: 'APAZ TS', subject: 'Duda' }).html
    for (const html of [staff, license, support]) {
      expect(html).toContain('background:#FFFFFF')
      expect(html).not.toMatch(/background:\s*#0B1F36[^>]*>[\s\S]{0,180}ELVIA_logo_fondo_transparente\.png/i)
    }
  })
})

describe('soporte bilingüe (locale: "en") y anti-XSS', () => {
  test('buildHRWelcomeEmail con locale "en" genera copy corporativo en inglés, respeta MFA/university y escapa XSS', () => {
    const { subject, html } = buildHRWelcomeEmail('director@apaz.com', {
      ...base,
      locale: 'en',
      sector: 'university',
      requireMfa: true,
      companyLogoUrl: 'https://cdn.example.com/logo.png',
    })
    expect(subject).toContain('Welcome to ELVIA, APAZ TS')
    expect(html).toContain('Good morning, Alejandro')
    expect(html).toContain('Thank you for trusting us')
    expect(html).toContain('your students and alumni')
    expect(html).toContain('program manager')
    expect(html).toContain('Enable two-factor authentication')
    expect(html).toContain('Activate my portal and create password')
    expect(subject + html).not.toContain('ELVIA\u00AE')

    const xss = buildHRWelcomeEmail('a@b.com', {
      ...base,
      locale: 'en',
      hrNombre: '<script>alert(1)</script>',
      companyName: 'ACME "><img onerror=1>',
      companyLogoUrl: 'javascript:alert(1)',
      primaryColor: 'red;background:url(x)',
    })
    expect(xss.html).not.toContain('<script>')
    expect(xss.html).not.toContain('<img onerror')
    expect(xss.html).not.toContain('javascript:')
    expect(xss.html).not.toContain('red;background')
  })

  test('buildMfaCodeEmail soporta es (default) y en con escape anti-XSS', () => {
    const es = buildMfaCodeEmail('a@b.com', { nombre: 'Ana', companyName: 'APAZ TS', code: '482910' })
    expect(es.subject).toContain('482910 es tu código de verificación de ELVIA')
    expect(es.html).toContain('Verifica que eres tú, Ana')

    const en = buildMfaCodeEmail('a@b.com', { nombre: 'Ana <b>X</b>', companyName: 'APAZ <script>', code: '482910', locale: 'en' })
    expect(en.subject).toContain('482910 is your ELVIA verification code')
    expect(en.html).toContain("Verify it's you, Ana &lt;b&gt;X&lt;/b&gt;")
    expect(en.html).not.toContain('<script>')
    expect(en.subject + en.html).not.toContain('ELVIA\u00AE')
  })

  test('buildInternalStaffInviteEmail con locale "en" genera inglés, header blanco y escapa XSS', () => {
    const { subject, html } = buildInternalStaffInviteEmail({
      nombre: 'Andrew <script>x</script>',
      roleLabel: 'KAM',
      actionUrl: 'https://evk.supabase.co/auth/v1/verify?token=1',
      adminUrl: 'https://elvialat.netlify.app/admin',
      locale: 'en',
    })
    expect(subject).toBe('Your corporate access to the ELVIA team')
    expect(html).toContain('lang="en"')
    expect(html).toContain('Set my password')
    expect(html).toContain('background:#FFFFFF')
    expect(html).not.toContain('<script>')
    expect(subject + html).not.toContain('ELVIA\u00AE')
  })

  test('buildManagedLicenseEmail con locale "en" usa inglés para invitación y recordatorio, conserva LinkedIn® Pro y escapa XSS', () => {
    const inv = buildManagedLicenseEmail({
      companyName: 'APAZ <img src=x>',
      companyLogoUrl: 'https://cdn.apaz.com/logo.png',
      nombre: 'Camila',
      activationDays: 10,
      activateUrl: 'https://elvialat.netlify.app/empresas/apaz-ts/activar#licencia=abc',
      locale: 'en',
    })
    expect(inv.subject).toContain('Activate your career transition program')
    expect(inv.text).toContain('10 calendar days to activate your license')
    expect(inv.html).toContain('lang="en"')
    expect(inv.html).toContain('background:#FFFFFF')
    expect(inv.html).toContain('10 calendar days')
    expect(inv.html).toContain('LinkedIn® Pro')
    expect(inv.html).toContain('Activate my ELVIA account')
    expect(inv.html).not.toContain('<img src=x>')
    expect(inv.subject + inv.html).not.toContain('ELVIA\u00AE')

    const rem0 = buildManagedLicenseEmail({
      companyName: 'APAZ TS',
      reminderDays: 0,
      activateUrl: 'https://x.test/act',
      locale: 'en',
    })
    expect(rem0.subject).toContain('Reminder: activate your ELVIA career support license')
    expect(rem0.text).toContain('Your invitation expires today.')
    expect(rem0.html).toContain('Today is the last day')

    const rem2 = buildManagedLicenseEmail({
      companyName: 'APAZ TS',
      reminderDays: 2,
      activateUrl: 'https://x.test/act',
      locale: 'en',
    })
    expect(rem2.text).toContain('2 calendar days remaining')
    expect(rem2.html).toContain('2 calendar days')
  })

  test('buildSupportTicketEmail con locale "en" traduce copia y escapa XSS', () => {
    const { subject, text, html } = buildSupportTicketEmail({
      ticketId: '05c2f311-1111-2222-3333-444444444444',
      companyName: 'APAZ TS',
      subject: '<script>alert(1)</script> Need report',
      locale: 'en',
    })
    expect(subject).toContain('ELVIA B2B Support · Ticket 05c2f311')
    expect(text).toContain('Inquiry 05c2f311-1111-2222-3333-444444444444')
    expect(html).toContain('lang="en"')
    expect(html).toContain('background:#FFFFFF')
    expect(html).toContain('Open B2B Support in ELVIA')
    expect(html).not.toContain('<script>')
  })

  test('transactional builders (buildCVEmail, buildOTPEmail) soportan es y en y escapan XSS', () => {
    const cvEs = buildCVEmail()
    expect(cvEs.subject).toBe('Tu CV Optimizado')
    expect(cvEs.html).toContain('Adjunto encontrarás tu CV optimizado')

    const cvEn = buildCVEmail({ locale: 'en' })
    expect(cvEn.subject).toBe('Your Optimized Resume')
    expect(cvEn.html).toContain('Please find your optimized resume attached')

    const otpEs = buildOTPEmail({ otp: '123456', targetUserEmail: 'user@example.com' })
    expect(otpEs.subject).toContain('Código OTP')
    expect(otpEs.html).toContain('Confirmación de Operación Sensible')

    const otpEn = buildOTPEmail({ otp: '123456', targetUserEmail: '<script>x</script>@test.com', locale: 'en' })
    expect(otpEn.subject).toContain('OTP code to confirm user deletion')
    expect(otpEn.html).toContain('Sensitive Operation Confirmation')
    expect(otpEn.html).not.toContain('<script>')
  })
})
