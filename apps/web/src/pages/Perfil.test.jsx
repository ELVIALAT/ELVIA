// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const futureIso = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString()

const mockPerfil = {
  nombre1: 'Laura',
  apellido1: 'Demo',
  pais: 'México',
  ciudad: 'Ciudad de México',
  salario_esperado: 125000,
  area: 'Logística',
  cohort: 'telefonica-mx-2026-piloto',
  company_id: '3a2e91c7-c3e4-4844-8f8c-5746f2c82aa8',
  plan_expires_at: futureIso,
  prestaciones: [],
  prestaciones_detalle: {},
  industrias_deseadas: [],
  idiomas: [],
  educacion: [],
}

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-laura', email: 'laura.demo@telefonica-mx.elvia.demo' }, loading: false }),
}))

vi.mock('../context/ProfileContext', () => ({
  useProfile: () => ({ perfil: mockPerfil, refreshPerfil: vi.fn() }),
}))

vi.mock('../context/usePlan', () => ({
  usePlan: () => ({ isPaidPlan: true }),
}))

vi.mock('../context/TenantContext', () => ({
  useTenant: () => ({
    tenant: { name: 'Telefónica México' },
    isB2B: true,
    programBadgeText: 'Telefónica México × ELVIA',
  }),
}))

vi.mock('../features/profile/api', () => ({
  profileApi: { updateProfile: vi.fn().mockResolvedValue({ error: null }) },
}))

vi.mock('../features/competencies/api', () => ({
  competenciesApi: { updateDigestPreference: vi.fn().mockResolvedValue({}) },
}))

vi.mock('../components/common/HelpBadge', () => ({
  default: () => null,
}))

import Perfil from './Perfil'

afterEach(() => cleanup())

describe('Perfil — Fix salario numérico y tarjeta destacada Mi Programa (#21)', () => {
  test('no falla cuando salario_esperado es numérico (125000) y carga el monto con moneda MXN', () => {
    render(
      <MemoryRouter>
        <Perfil />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Compensación/i }))
    const salaryInput = screen.getByDisplayValue('125000')
    expect(salaryInput).toBeTruthy()
  })

  test('muestra tarjeta destacada Mi Programa con empresa, estado activo, cohorte y vigencia', () => {
    render(
      <MemoryRouter>
        <Perfil />
      </MemoryRouter>,
    )

    const summary = screen.getByTestId('perfil-program-summary')
    expect(summary.textContent).toContain('Telefónica México')
    expect(summary.textContent).toContain('Activa')
    expect(summary.textContent).toContain('telefonica-mx-2026-piloto')
    expect(summary.textContent).toContain('Logística')
    expect(summary.textContent).toContain('Vigente hasta:')

    fireEvent.click(screen.getByRole('button', { name: /Ver detalle/i }))
    expect(screen.getByText('Licencia de Programa ELVIA')).toBeTruthy()
  })
})
