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

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-1', email: 'alejandro@empresa.com' }, logout: vi.fn() }),
}))

vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({ perfil: { nombre1: 'Alejandro', apellido1: 'QA' } }),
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
})

afterEach(() => cleanup())

describe('Header — Acceso a /perfil y contraste móvil', () => {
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
