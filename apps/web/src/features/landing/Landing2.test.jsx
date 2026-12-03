// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}))
vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({ perfil: null }),
}))
vi.mock('./api', () => ({
  landingApi: {
    getLandingConfig: vi.fn(async () => []),
    getPublicLocale: vi.fn(async () => ({ country: 'MX', defaultLang: 'es' })),
    trackVisit: vi.fn(),
    sendContactoComercial: vi.fn(async () => ({ ok: true })),
  },
}))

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
})

describe('Landing V2 y Legal Bilingüe (ES ↔ EN)', () => {
  test('renderiza Autoconocimiento como core, Creamos Comunidad, sin B2C/Top 1%/Factoría y cambia a EN', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    render(
      <MemoryRouter>
        <Landing modoComercial={true} />
      </MemoryRouter>,
    )

    expect(screen.getAllByText(/Autoconocimiento Estratégico y Proyecto Laboral/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Generador Inteligente de CVs/i).length).toBeGreaterThan(0)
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
