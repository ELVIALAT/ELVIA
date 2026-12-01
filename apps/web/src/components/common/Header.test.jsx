// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-1', email: 'alejandro@empresa.com' }, logout: vi.fn() }),
}))

vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({ perfil: { nombre1: 'Alejandro', apellido1: 'QA' } }),
}))

vi.mock('../../context/TenantContext', () => ({
  useTenant: () => ({
    tenant: { name: 'ELVIA' },
    isB2B: false,
    showTenantLogo: false,
    showElviaLogo: true,
    elviaProminent: true,
    showProgramBadge: false,
    programBadgeText: '',
    tenantResolved: true,
  }),
}))

import Header from './Header'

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

  test('aplica brightness-0 invert al logo ELVIA sobre el header oscuro móvil', () => {
    render(
      <MemoryRouter>
        <Header onMenuToggle={vi.fn()} />
      </MemoryRouter>,
    )

    const logo = screen.getByAltText('ELVIA®')
    expect(logo.className).toContain('brightness-0')
    expect(logo.className).toContain('invert')
  })
})
