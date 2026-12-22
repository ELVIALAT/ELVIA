// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const mockTenantState = {
  tenant: { name: 'ELVIA' },
  isB2B: false,
  showTenantLogo: false,
  showElviaLogo: true,
  elviaProminent: true,
  showProgramBadge: false,
  programBadgeText: '',
  tenantResolved: true,
}

const mockProfileState = {
  perfil: { nombre1: 'Alejandro', apellido1: 'QA' },
  onboardingPendiente: false,
  featuresDesbloqueadas: true,
}

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-1', email: 'alejandro@empresa.com' }, logout: vi.fn() }),
}))

vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => mockProfileState,
}))

vi.mock('../../context/TenantContext', () => ({
  useTenant: () => mockTenantState,
}))

import Header from './Header'

beforeEach(() => {
  Object.assign(mockTenantState, {
    tenant: { name: 'ELVIA' },
    isB2B: false,
    showTenantLogo: false,
    showElviaLogo: true,
    elviaProminent: true,
    showProgramBadge: false,
    programBadgeText: '',
    tenantResolved: true,
  })
  Object.assign(mockProfileState, {
    perfil: { nombre1: 'Alejandro', apellido1: 'QA' },
    onboardingPendiente: false,
    featuresDesbloqueadas: true,
  })
})

afterEach(() => cleanup())

describe('Header — Acceso a /perfil, CTA ¡Ya conseguí empleo! y contraste móvil', () => {
  test('enlaza avatar y nombre del usuario directamente a /perfil', () => {
    render(
      <MemoryRouter>
        <Header onMenuToggle={vi.fn()} />
      </MemoryRouter>,
    )

    const perfilLink = screen.getByRole('link', { name: /Ir a Mi Perfil/i })
    expect(perfilLink.getAttribute('href')).toBe('/perfil')
    expect(perfilLink.textContent).toContain('Alejandro QA')
  })

  test('muestra ¡Ya conseguí empleo! centrado solo en escritorio cuando las features están desbloqueadas', () => {
    render(
      <MemoryRouter>
        <Header onMenuToggle={vi.fn()} />
      </MemoryRouter>,
    )

    const cta = screen.getByTestId('header-new-job-cta')
    expect(cta.getAttribute('href')).toBe('/mi-nuevo-empleo')
    expect(cta.className).toContain('hidden')
    expect(cta.className).toContain('md:inline-flex')
    expect(cta.className).toContain('from-[#00B4B8]')
    expect(cta.className).toContain('to-[#059669]')
    expect(cta.textContent).toContain('¡Ya conseguí empleo!')
  })

  test('oculta ¡Ya conseguí empleo! durante onboarding o con features bloqueadas', () => {
    mockProfileState.featuresDesbloqueadas = false
    const { unmount } = render(
      <MemoryRouter>
        <Header onMenuToggle={vi.fn()} />
      </MemoryRouter>,
    )
    expect(screen.queryByTestId('header-new-job-cta')).toBeNull()
    unmount()

    mockProfileState.featuresDesbloqueadas = true
    mockProfileState.onboardingPendiente = true
    render(
      <MemoryRouter>
        <Header onMenuToggle={vi.fn()} />
      </MemoryRouter>,
    )
    expect(screen.queryByTestId('header-new-job-cta')).toBeNull()
  })

  test('renderiza el logo SVG vectorial ELVIA para fondo oscuro sin invertir colores', () => {
    render(
      <MemoryRouter>
        <Header onMenuToggle={vi.fn()} />
      </MemoryRouter>,
    )

    const logo = screen.getByAltText('ELVIA')
    expect(logo.getAttribute('src')).toBe('/LOGOS/ELVIA_logo_dark_bg.svg')
    expect(logo.className).not.toContain('brightness-0')
    expect(logo.className).not.toContain('invert')
  })

  test('envuelve el logo del tenant B2B en una cápsula clara de alto contraste junto a ELVIA', () => {
    Object.assign(mockTenantState, {
      tenant: { name: 'Telefónica', logo_url: '/LOGOS/LOGOTELEFONICAAZUL.webp', primary_color: '#0066FF' },
      isB2B: true,
      showTenantLogo: true,
      showElviaLogo: true,
      elviaProminent: false,
      tenantResolved: true,
    })

    render(
      <MemoryRouter>
        <Header onMenuToggle={vi.fn()} />
      </MemoryRouter>,
    )

    const pill = screen.getByTestId('header-tenant-logo-pill')
    expect(pill.className).toContain('bg-white/95')

    const tenantLogo = screen.getByAltText('Telefónica')
    expect(tenantLogo.getAttribute('src')).toBe('/LOGOS/LOGOTELEFONICAAZUL.webp')
    expect(pill.contains(tenantLogo)).toBe(true)

    const elviaLogo = screen.getByAltText('ELVIA')
    expect(elviaLogo.getAttribute('src')).toBe('/LOGOS/ELVIA_logo_dark_bg.svg')
  })
})
