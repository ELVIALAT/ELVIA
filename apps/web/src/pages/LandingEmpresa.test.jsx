// @vitest-environment jsdom
import { describe, expect, test, vi, afterEach, beforeAll, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
}))

beforeAll(() => {
  if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

vi.mock('react-router-dom', async (orig) => ({
  ...(await orig()),
  useNavigate: () => mocks.navigate,
}))

vi.mock('../context/TenantContext', () => ({
  DEFAULT_TENANT: { primary_color: '#00B4B8', accent_color: '#00B4B8' },
  useTenant: () => ({
    tenant: {
      id: 't1',
      slug: 'apaz-ts',
      name: 'APAZ TS',
      sector: 'corporate',
      logo_url: 'https://cdn.apaz.com/logo.png',
      primary_color: '#0B1F36',
      accent_color: '#00B4B8',
      welcome_message: 'Te acompañamos con respeto y claridad en tu siguiente paso.',
      support_email: 'personas@apaz.com',
      enabled_features: {
        cv_optimizer: true,
        cv_match: true,
        jobs: true,
        pipeline: true,
        interview: true,
        linkedin: true,
        library: false,
        wellbeing: true,
        metrics: false,
      },
    },
    loading: false,
    isUniversity: false,
    isCorporate: true,
    showTenantLogo: true,
    showElviaLogo: true,
    elviaProminent: false,
    showProgramBadge: true,
    programBadgeText: 'Programa Corporativo',
  }),
}))

import LandingEmpresa from './LandingEmpresa'
import i18n from '../i18n'

afterEach(async () => {
  cleanup()
  await i18n.changeLanguage('es')
})

beforeEach(() => {
  mocks.navigate.mockReset()
})

describe('LandingEmpresa v3 — co-branding ejecutivo, confidencialidad y navegación', () => {
  const renderPage = () => render(
    <MemoryRouter initialEntries={['/empresas/apaz-ts']}>
      <Routes>
        <Route path="/empresas/:slug" element={<LandingEmpresa />} />
      </Routes>
    </MemoryRouter>,
  )

  test('renderiza branding del cliente, mensaje de bienvenida, filtra módulos desactivados y omite avatares ficticios', () => {
    renderPage()

    expect(screen.getByAltText('APAZ TS')).toBeTruthy()
    expect(screen.getByText(/Te acompañamos con respeto y claridad/i)).toBeTruthy()
    expect(screen.getByText(/7 herramientas, un solo programa\./i)).toBeTruthy()
    expect(screen.getAllByText(/Gestor de Carrera/i).length).toBeGreaterThan(0)
    expect(screen.getByText('personas@apaz.com')).toBeTruthy()

    // Sin prueba social ficticia ni marcas no registradas
    expect(screen.queryByText('JP')).toBeNull()
    expect(screen.queryByText('AM')).toBeNull()
    expect(document.body.textContent).not.toContain('ELVIA®')
  })

  test('navega correctamente a activar, login y acceso HR del tenant, y cambia de idioma a EN', async () => {
    renderPage()

    fireEvent.click(screen.getAllByRole('button', { name: /Activar mi cuenta/i })[0])
    expect(mocks.navigate).toHaveBeenCalledWith('/empresas/apaz-ts/activar')

    fireEvent.click(screen.getByRole('button', { name: /Iniciar sesión/i }))
    expect(mocks.navigate).toHaveBeenCalledWith('/empresas/apaz-ts/login')

    fireEvent.click(screen.getByRole('button', { name: /Acceso HR/i }))
    expect(mocks.navigate).toHaveBeenCalledWith('/empresas/apaz-ts/hr')

    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(await screen.findByText(/7 tools, one single program\./i)).toBeTruthy()
    expect(screen.getAllByText(/Career Manager/i).length).toBeGreaterThan(0)
  })
})
