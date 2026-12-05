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

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.clearAllMocks()
})

describe('Landing V2 Luminosa y Legal Bilingüe (ES ↔ EN)', () => {
  test('renderiza Autoconocimiento como core, Creamos Comunidad, sin B2C/Top 1%/Factoría y cambia a EN', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    render(
      <MemoryRouter>
        <Landing modoComercial={true} />
      </MemoryRouter>,
    )

    expect(screen.getAllByText(/Autoconocimiento Estratégico y Proyecto Laboral/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Generador Inteligente de CVs/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/LinkedIn® Pro/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/Creamos Comunidad/i)).toBeTruthy()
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
    expect(screen.getByText(/Building Community/i)).toBeTruthy()
  })

  test('edición predeterminada expone editorial + hr_corporate y alterna pestañas del escaparate en ES y EN', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <Landing />
      </MemoryRouter>,
    )

    const root = container.firstElementChild
    expect(root.getAttribute('data-landing-edition')).toBe('editorial')
    expect(root.getAttribute('data-landing-focus')).toBe('hr_corporate')

    // Pestaña 02 · CV Harvard en ES
    fireEvent.click(screen.getByRole('tab', { name: /CV Harvard/i }))
    const tabPanelEs = screen.getByRole('tabpanel')
    expect(within(tabPanelEs).getByText('94%')).toBeTruthy()
    expect(within(tabPanelEs).getByText(/Compatibilidad con vacante/i)).toBeTruthy()

    // Pestaña 03 · Panel RR. HH. en ES
    fireEvent.click(screen.getByRole('tab', { name: /Panel RR\. HH\./i }))
    expect(within(screen.getByRole('tabpanel')).getByText('92%')).toBeTruthy()
    expect(within(screen.getByRole('tabpanel')).getByText(/Cero acceso a CVs ni conversaciones privadas/i)).toBeTruthy()

    // Cambio a EN y validación de pestañas interactivas en inglés
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(within(screen.getByRole('tabpanel')).getByText(/Zero access to private CVs or conversations/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: /Harvard CV/i }))
    expect(within(screen.getByRole('tabpanel')).getByText(/Vacancy compatibility/i)).toBeTruthy()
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

    // Permanece con prioridad sobre la configuración remota de base de datos
    await waitFor(() => {
      expect(landingApi.getLandingExperience).toHaveBeenCalled()
    })
    expect(root.getAttribute('data-landing-edition')).toBe('executive')
    expect(root.getAttribute('data-landing-focus')).toBe('exec_transition')

    // Cambio a EN actualiza el titular del enfoque ejecutivo
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Composed executive positioning/i)
  })

  test('invariantes Mobile-First y Cero Vibecoding: CTAs simétricos w-full min-h-[48px], logo SVG claro y cero Sparkle', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    const ctaPrimary = screen.getByRole('button', { name: /Solicitar demostración/i })
    const ctaSecondary = screen.getByRole('button', { name: /Explorar la plataforma/i })

    expect(ctaPrimary.className).toContain('w-full')
    expect(ctaPrimary.className).toContain('min-h-[48px]')
    expect(ctaSecondary.className).toContain('w-full')
    expect(ctaSecondary.className).toContain('min-h-[48px]')

    const headerLogo = container.querySelector('header img')
    expect(headerLogo).toBeTruthy()
    expect(headerLogo.getAttribute('src')).toBe('/LOGOS/ELVIA_logo_fondo_transparente.svg')

    // Cero iconos Sparkle ni referencias prohibidas en SVG o texto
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
