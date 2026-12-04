// Email de bienvenida HR: contenido dinámico, branding y escape anti-XSS.
const {
  buildHRWelcomeEmail,
  buildInternalStaffInviteEmail,
  buildManagedLicenseEmail,
  buildSupportTicketEmail,
} = require('../src/platform/email/tenancy')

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
