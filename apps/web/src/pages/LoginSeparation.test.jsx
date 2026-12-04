// @vitest-environment jsdom
import { describe, expect, test, vi, afterEach, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const authState = { user: null, loading: false, login: vi.fn(), register: vi.fn(), logout: vi.fn(), isRecovering: false }
const profileState = {
  perfil: null,
  perfilCargado: true,
  onboardingPendiente: false,
  bienvenidaPendiente: false,
  featuresDesbloqueadas: true,
  isCompanyAdmin: false,
  isAdmin: false,
}

vi.mock('../services/authService', () => ({ supabase: { auth: { signInWithPassword: vi.fn() } } }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => authState }))
vi.mock('../context/ProfileContext', () => ({ useProfile: () => profileState }))
vi.mock('../context/TenantContext', () => ({
  DEFAULT_TENANT: { primary_color: '#14B8A6' },
  useTenant: () => ({
    tenant: { id: 'c1', slug: 'apaz-ts', name: 'APAZ TS', sector: 'corporate', logo_url: null, primary_color: '#0B1F36' },
    loading: false,
    isUniversity: false,
    showTenantLogo: false,
    showElviaLogo: true,
    elviaProminent: true,
  }),
}))

import LoginEmpresa from './LoginEmpresa'
import Auth from './Auth'
import i18n from '../i18n'

afterEach(() => {
  cleanup()
  i18n.changeLanguage('es')
})

beforeEach(() => {
  authState.user = null
  profileState.perfil = null
  profileState.isCompanyAdmin = false
  profileState.isAdmin = false
})

describe('Separación entre Login de Usuarios y Portal HR / Empresas', () => {
  test('LoginEmpresa (/empresas/:slug/login) muestra valor al participante y NO incluye Acceso HR ni ELVIA®', () => {
    render(
      <MemoryRouter initialEntries={['/empresas/apaz-ts/login']}>
        <Routes>
          <Route path="/empresas/:slug/login" element={<LoginEmpresa />} />
        </Routes>
      </MemoryRouter>
    )
    expect(screen.getByText(/Bienvenido de vuelta/i)).toBeTruthy()
    expect(screen.getByText(/Autoconocimiento y Estrategia/i)).toBeTruthy()
    expect(screen.queryByText(/Acceso HR/i)).toBeNull()
    expect(document.body.textContent).not.toContain('ELVIA®')
  })

  test('LoginEmpresa rechaza sesión de HR Admin mostrando aviso hacia /acceso-empresas', () => {
    authState.user = { id: 'hr-1', email: 'hr@apaz.com' }
    profileState.isCompanyAdmin = true
    profileState.perfil = { role: 'company_admin', email_principal: 'hr@apaz.com' }

    render(
      <MemoryRouter initialEntries={['/empresas/apaz-ts/login']}>
        <Routes>
          <Route path="/empresas/:slug/login" element={<LoginEmpresa />} />
        </Routes>
      </MemoryRouter>
    )
    expect(screen.getByText(/Acceso exclusivo para participantes/i)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Ir al Portal de Clientes/i })).toBeTruthy()
  })

  test('Auth (/auth) separa cuentas HR hacia Portal de Clientes y muestra diseño enriquecido para usuarios', () => {
    render(
      <MemoryRouter initialEntries={['/auth']}>
        <Auth />
      </MemoryRouter>
    )
    expect(screen.getByText(/Impulsa tu transición hoy/i)).toBeTruthy()
    expect(screen.getByText(/Autoconocimiento y Estrategia/i)).toBeTruthy()
    expect(screen.queryByText(/Acceso HR/i)).toBeNull()
    expect(document.body.textContent).not.toContain('ELVIA®')
    cleanup()

    authState.user = { id: 'hr-1', email: 'hr@apaz.com' }
    profileState.isCompanyAdmin = true
    profileState.perfil = { role: 'company_admin', email_principal: 'hr@apaz.com' }
    render(
      <MemoryRouter initialEntries={['/auth']}>
        <Auth />
      </MemoryRouter>
    )
    expect(screen.getByText(/Acceso exclusivo para participantes/i)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Ir al Portal de Clientes/i })).toBeTruthy()
  })

  test('cambia login de participantes y panel de valor entre ES y EN sin mencionar ELVIA®', () => {
    render(
      <MemoryRouter initialEntries={['/empresas/apaz-ts/login']}>
        <Routes>
          <Route path="/empresas/:slug/login" element={<LoginEmpresa />} />
        </Routes>
      </MemoryRouter>
    )
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByText(/Welcome back/i)).toBeTruthy()
    expect(screen.getByText(/Self-Discovery & Strategy/i)).toBeTruthy()
    expect(document.body.textContent).not.toContain('ELVIA®')

    fireEvent.click(screen.getByRole('button', { name: 'ES' }))
  })
})
