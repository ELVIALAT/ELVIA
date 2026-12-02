// Email de bienvenida HR: contenido dinámico, branding y escape anti-XSS.
const { buildHRWelcomeEmail } = require('../src/platform/email/tenancy')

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
