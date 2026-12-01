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

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('Landing V2 — Posicionamiento B2B ejecutivo e i18n ES/EN', () => {
  test('renderiza las 9 secciones en español sin referencias legacy (PMI / Optima) y cambia a inglés al pulsar EN', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    render(
      <MemoryRouter>
        <Landing modoComercial={true} />
      </MemoryRouter>,
    )

    // Español por defecto
    expect(screen.getByText(/Convierte cada transición laboral/i)).toBeTruthy()
    expect(screen.getByText(/Outplacement tradicional vs\. ELVIA®/i)).toBeTruthy()
    expect(screen.getByText(/Mentor Experto On-Demand/i)).toBeTruthy()
    expect(screen.getByText(/Privacidad por diseño adaptada a cada país/i)).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/\bPMI\b/i)
    expect(document.body.textContent).not.toMatch(/\bOptima\b/i)

    // Cambio instantáneo a inglés
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByText(/Turn every career transition/i)).toBeTruthy()
    expect(screen.getByText(/Legacy Outplacement vs\. ELVIA®/i)).toBeTruthy()
    expect(screen.getByText(/On-Demand Expert Mentors/i)).toBeTruthy()
    expect(screen.getByText(/Enterprise security adapted to country regulations/i)).toBeTruthy()
  })
})
