// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}))
vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({ perfil: null }),
}))
vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    landingApi: {
      getLandingConfig: vi.fn(async () => []),
      getLandingExperience: vi.fn(async () => ({
        seo_title: '',
        seo_meta_description: '',
        landing_edition: 'editorial',
        landing_focus: 'hr_corporate',
      })),
      getPublicLocale: vi.fn(async () => ({ country: 'MX', defaultLang: 'es' })),
      trackVisit: vi.fn(),
      sendContactoComercial: vi.fn(async () => ({ ok: true })),
    },
  }
})

import { landingApi } from './api'
import { ES } from './i18n/es'
import { EN } from './i18n/en'
import Landing from '../../pages/Landing2'
import Privacidad from '../../pages/Privacidad'
import Cookies from '../../pages/Cookies'
import PortalClientes from '../../pages/PortalClientes'

vi.mock('../../services/authService', () => ({
  supabase: {
    auth: {
      mfa: {
        getAuthenticatorAssuranceLevel: vi.fn(async () => ({ data: { currentLevel: 'aal1' } })),
        listFactors: vi.fn(async () => ({ data: { totp: [] } })),
      },
    },
  },
}))

function collectSchemaPaths(val, prefix = '') {
  if (Array.isArray(val)) {
    const entries = [`${prefix}:array(${val.length})`]
    val.forEach((item, idx) => {
      entries.push(...collectSchemaPaths(item, `${prefix}[${idx}]`))
    })
    return entries
  }
  if (val && typeof val === 'object') {
    const entries = []
    for (const key of Object.keys(val).sort()) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key
      entries.push(...collectSchemaPaths(val[key], nextPrefix))
    }
    return entries
  }
  return [`${prefix}:${typeof val}`]
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.clearAllMocks()
})

describe('Landing Consolidada de 5 Bloques Dinámicos y Legal Bilingüe (ES ↔ EN)', () => {
  test('paridad estructural 100% exacta entre diccionarios ES y EN, español neutro y cero marcas heredadas', () => {
    expect(collectSchemaPaths(EN)).toEqual(collectSchemaPaths(ES))
    expect(ES.orbit.nodes).toHaveLength(10)
    expect(EN.orbit.nodes).toHaveLength(10)
  })

  test('renderiza frases esenciales en primer render (Autoconocimiento, Generador Inteligente de CVs, Creamos Comunidad) y cambia a EN', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    render(
      <MemoryRouter>
        <Landing modoComercial={true} />
      </MemoryRouter>,
    )

    expect(screen.getAllByText(/Autoconocimiento Estratégico y Proyecto Laboral/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Generador Inteligente de CVs/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/LinkedIn® Pro/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Creamos Comunidad/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Acceso Usuarios/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Acceso Empresas/i).length).toBeGreaterThan(0)
    expect(document.body.textContent).not.toMatch(/\bB2C\b/i)
    expect(document.body.textContent).not.toMatch(/Top 1%/i)
    expect(document.body.textContent).not.toMatch(/Factoría/i)
    expect(document.body.textContent).not.toMatch(/\bOptima\b/i)
    expect(document.body.textContent).not.toContain('ELVIA®')

    expect(screen.getAllByText(/Gerente de Búsqueda/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/disponible como complemento/i).length).toBeGreaterThan(0)

    // Cambio instantáneo a inglés
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByText(/Support your people through career transitions/i)).toBeTruthy()
    expect(screen.getAllByText(/Strategic Self-Discovery & Career Blueprint/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Smart CV Generator & Job Match/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Building Community/i).length).toBeGreaterThan(0)
  })

  test('ventana miniatura ELVIA en el Hero alterna entre [Vista Participante | Portal RR. HH.] en ES y EN', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <Landing />
      </MemoryRouter>,
    )

    const root = container.firstElementChild
    expect(root.getAttribute('data-landing-edition')).toBe('editorial')
    expect(root.getAttribute('data-landing-focus')).toBe('hr_corporate')

    // Vista Participante activa por defecto: anillo 86%, CV Harvard 94% y Kanban
    expect(screen.getByRole('tab', { name: /Vista Participante/i }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('86%')).toBeTruthy()
    expect(screen.getByText('94%')).toBeTruthy()
    expect(screen.getByText(/Compatibilidad con vacante/i)).toBeTruthy()
    expect(screen.getByText('Guardadas')).toBeTruthy()

    // Alternar a Portal RR. HH.
    fireEvent.click(screen.getByRole('tab', { name: /Portal RR\. HH\./i }))
    expect(screen.getByText('38/40')).toBeTruthy()
    expect(screen.getByText(/Cero acceso a CVs ni conversaciones privadas/i)).toBeTruthy()

    // Cambio a EN mantiene el modo activo y traduce a inglés
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByText(/Zero access to private CVs or conversations/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: /Participant View/i }))
    expect(screen.getByText(/Vacancy compatibility/i)).toBeTruthy()
  })

  test('Rueda Orbital de 10 capacidades + núcleo central (11 nodos) actualiza el Escenario Vivo al seleccionar satélites', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    const desktopWheel = container.querySelector('[data-orbital-wheel="desktop"]')
    const mobileWheel = container.querySelector('[data-orbital-wheel="mobile"]')
    expect(desktopWheel).toBeTruthy()
    expect(mobileWheel).toBeTruthy()

    // 11 nodos totales (1 núcleo + 10 satélites) en ambas geometrías
    expect(desktopWheel.querySelectorAll('[data-orbit-node]')).toHaveLength(11)
    expect(mobileWheel.querySelectorAll('[data-orbit-mobile-node]')).toHaveLength(11)

    const stage = screen.getByTestId('orbital-live-stage')
    expect(within(stage).getByText(/Autoconocimiento Estratégico y Proyecto Laboral/i)).toBeTruthy()

    // Seleccionar satélite Finanzas
    fireEvent.click(within(desktopWheel).getByRole('button', { name: /Finanzas/i }))
    expect(within(stage).getByText(/Finanzas de Transición y Compensación/i)).toBeTruthy()
    expect(within(stage).getByText(/9\.5 meses/i)).toBeTruthy()

    // Seleccionar satélite Pipeline
    fireEvent.click(within(desktopWheel).getByRole('button', { name: /Pipeline/i }))
    expect(within(stage).getByText(/Pipeline Kanban y Mis Métricas/i)).toBeTruthy()

    // Seleccionar satélite LinkedIn® Pro desde el dial móvil (solo-icono con nombre accesible)
    fireEvent.click(within(mobileWheel).getByRole('button', { name: /LinkedIn® Pro e Infografía Ejecutiva/i }))
    expect(within(stage).getByText(/LinkedIn® Pro e Infografía Ejecutiva/i)).toBeTruthy()
    expect(within(stage).getByText('88 / 100')).toBeTruthy()
  })

  test('sección consolidada de 3 pestañas sincroniza navegación desde la barra superior (#mentor-experto y #para-quien)', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    expect(screen.getByRole('tab', { name: /Por qué ELVIA/i }).getAttribute('aria-selected')).toBe('true')

    // Clic en "Mentor experto" en la navegación superior activa la pestaña humana
    fireEvent.click(screen.getByRole('button', { name: 'Mentor experto' }))
    expect(screen.getByRole('tab', { name: /Mentores 1 a 1 y Creamos Comunidad/i }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByAltText(/Sesión privada de mentoría ejecutiva/i)).toBeTruthy()

    // Clic en "Organizaciones" en la navegación superior activa la pestaña institucional
    fireEvent.click(screen.getByRole('button', { name: 'Organizaciones' }))
    expect(screen.getByRole('tab', { name: /Empresas y Universidades/i }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText(/Solicitar piloto universitario/i)).toBeTruthy()
  })

  test('SeguridadSection expone cero jerga "tenant" / "PostgreSQL RLS" hasta abrir la ficha técnica de TI y Legal', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    const securitySection = container.querySelector('#seguridad')
    expect(securitySection).toBeTruthy()
    expect(securitySection.textContent).not.toMatch(/tenant/i)
    expect(securitySection.textContent).not.toMatch(/PostgreSQL RLS/i)
    expect(securitySection.textContent).not.toMatch(/\bTOTP\b/i)
    expect(document.body.textContent).not.toMatch(/tenant/i)

    const toggleBtn = within(securitySection).getByRole('button', {
      name: /Ver ficha técnica para TI, Seguridad y Legal/i,
    })
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(toggleBtn)
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true')
    expect(within(securitySection).getByText(/PostgreSQL RLS/i)).toBeTruthy()
    expect(within(securitySection).getByText(/MFA \(2FA\)/i)).toBeTruthy()
    expect(within(securitySection).getByText(/Purga automática 180 días/i)).toBeTruthy()
    expect(within(securitySection).getByText(/LFPDPPP · GDPR · LGPD · Ley 1581/i)).toBeTruthy()
  })

  test('query params ?preview_edition=executive&preview_focus=exec_transition activan edición ejecutiva y foco directivo en ES y EN', async () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter initialEntries={['/?preview_edition=executive&preview_focus=exec_transition']}>
        <Landing />
      </MemoryRouter>,
    )

    const root = container.firstElementChild
    expect(root.getAttribute('data-landing-edition')).toBe('executive')
    expect(root.getAttribute('data-landing-focus')).toBe('exec_transition')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Posicionamiento ejecutivo sereno/i)

    await waitFor(() => {
      expect(landingApi.getLandingExperience).toHaveBeenCalled()
    })
    expect(root.getAttribute('data-landing-edition')).toBe('executive')
    expect(root.getAttribute('data-landing-focus')).toBe('exec_transition')

    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Composed executive positioning/i)
  })

  test('invariantes Mobile-First y Craft Editorial (gemini-frontend-design): CTA único >= 48px, header sin borde inicial, sin em-dashes, sin split-italics, sin <13px en Hero ni transition-all', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    const ctaPrimary = screen.getByRole('button', { name: /Solicitar demostración/i })
    expect(ctaPrimary.className).toContain('w-full')
    expect(ctaPrimary.className).toContain('min-h-[48px]')
    expect(screen.queryByRole('button', { name: /Explorar la plataforma/i })).toBeNull()

    const header = container.querySelector('header')
    expect(header).toBeTruthy()
    expect(header.className).toContain('border-transparent')

    const headerLogo = container.querySelector('header img')
    expect(headerLogo).toBeTruthy()
    expect(headerLogo.getAttribute('src')).toBe('/LOGOS/ELVIA_logo_fondo_transparente.svg')

    const heroSection = container.querySelector('main section')
    expect(heroSection).toBeTruthy()
    expect(heroSection.querySelector('dl')).toBeNull()
    expect(heroSection.innerHTML).not.toMatch(/text-\[(?:8|9|10|11)px\]/)

    expect(container.querySelectorAll('h1 em, h2 em')).toHaveLength(0)
    expect(container.innerHTML).not.toContain('transition-all')
    expect(document.body.textContent).not.toContain('—')
    expect(ES.seo.title).not.toContain('—')
    expect(EN.seo.title).not.toContain('—')

    const controls = Array.from(container.querySelectorAll('button, [role="tab"]'))
    expect(controls.length).toBeGreaterThan(0)
    for (const ctrl of controls) {
      expect(ctrl.className).toContain('min-h-[48px]')
    }

    const svgs = Array.from(container.querySelectorAll('svg'))
    for (const svg of svgs) {
      expect(svg.outerHTML).not.toMatch(/Sparkle/i)
    }
    expect(container.innerHTML).not.toMatch(/Sparkle/i)
    expect(document.body.textContent).not.toContain('ELVIA®')
    expect(document.body.textContent).not.toMatch(/\bOptima\b/i)
  })

  test('Privacidad y Cookies renderizan versión completa en inglés cuando el idioma es EN', () => {
    localStorage.setItem('elvia_landing_lang', 'en')
    const { unmount } = render(
      <MemoryRouter>
        <Privacidad />
      </MemoryRouter>,
    )
    expect(screen.getByText(/Privacy Policy & Data Processing Notice/i)).toBeTruthy()
    expect(screen.getByText(/Zero AI training on private data/i)).toBeTruthy()
    unmount()

    render(
      <MemoryRouter>
        <Cookies />
      </MemoryRouter>,
    )
    expect(screen.getByText(/Cookie & Local Storage Policy/i)).toBeTruthy()
    expect(screen.getByText(/Privacy-First Analytics/i)).toBeTruthy()
  })

  test('PortalClientes (/acceso-empresas) renderiza la landing exclusiva de clientes en ES y EN sin ELVIA®', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    render(
      <MemoryRouter>
        <PortalClientes />
      </MemoryRouter>,
    )
    expect(screen.getByText(/Acceso al Portal de Clientes/i)).toBeTruthy()
    expect(screen.getByText(/Tablero 100% Anonimizado/i)).toBeTruthy()
    expect(document.body.textContent).not.toContain('ELVIA®')

    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByText(/Client Portal Sign In/i)).toBeTruthy()
    expect(screen.getByText(/100% Anonymized Analytics/i)).toBeTruthy()
  })
})
