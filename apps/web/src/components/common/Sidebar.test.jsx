// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import i18n from '../../i18n'

const mockToast = vi.fn()
vi.mock('react-hot-toast', () => ({
  default: (...args) => mockToast(...args),
}))

const mockAuth = { user: { id: 'u-1', email: 'candidato@empresa.com' } }
const mockProfile = {
  isAdmin: false,
  onboardingPendiente: false,
  featuresDesbloqueadas: true,
  finanzasDesbloqueadas: true,
  jpLoaded: true,
  progresoLaboral: 100,
}

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockAuth,
}))

vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => mockProfile,
}))

import Sidebar from './Sidebar'

function renderSidebar(initialPath = '/dashboard') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Sidebar open={true} onClose={vi.fn()} />
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  i18n.changeLanguage('es')
})

beforeEach(() => {
  localStorage.clear()
  mockToast.mockClear()
  mockAuth.user = { id: 'u-1', email: 'candidato@empresa.com' }
  mockProfile.isAdmin = false
  mockProfile.onboardingPendiente = false
  mockProfile.featuresDesbloqueadas = true
  mockProfile.finanzasDesbloqueadas = true
  mockProfile.jpLoaded = true
  mockProfile.progresoLaboral = 100
})

describe('Sidebar — Nueva Jerarquía por Fases de Carrera', () => {
  test('muestra Autoconocimiento, caja celebratoria ¡Ya conseguí empleo! y los 4 acordeones + Emprendimiento solo', () => {
    renderSidebar('/dashboard')

    expect(screen.getByText('Autoconocimiento')).toBeTruthy()
    expect(screen.getByRole('tooltip').textContent).toContain('Tu punto de partida en ELVIA')
    expect(screen.getByText('100%')).toBeTruthy()
    expect(screen.getByRole('link', { name: /¡Ya conseguí empleo!/i }).getAttribute('href')).toBe('/mi-nuevo-empleo')
    expect(screen.getByText('Dashboard')).toBeTruthy()
    expect(screen.getByText('Bienestar')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Finanzas Personales/i }).getAttribute('href')).toBe('/finanzas')
    expect(screen.getByRole('link', { name: /Emprendimiento/i }).getAttribute('href')).toBe('/emprendimiento')

    expect(screen.getByRole('button', { name: /Preparación y Búsqueda/i }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('button', { name: /Seguimiento/i }).getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('button', { name: /Acompañamiento/i }).getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('button', { name: /Aprendizaje/i }).getAttribute('aria-expanded')).toBe('false')

    expect(screen.getByText('LinkedIn® Pro')).toBeTruthy()
    expect(screen.getByText('Buscar Vacantes')).toBeTruthy()
    expect(screen.queryByText('Pipeline')).toBeNull()
    expect(screen.queryByText(/Indicador ELVIA/i)).toBeNull()
  })

  test('auto-expande automáticamente el grupo que contiene la ruta actual', () => {
    renderSidebar('/pipeline')

    expect(screen.getByRole('button', { name: /Seguimiento/i }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Pipeline')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Brechas y Horario/i }).getAttribute('href')).toBe('/plan-semanal')
  })

  test('persiste el estado expandido/colapsado en localStorage y dispara elvia:open-mentor en Pregúntale a ELVIA', () => {
    const listener = vi.fn()
    window.addEventListener('elvia:open-mentor', listener)

    renderSidebar('/dashboard')

    const btnSeguimiento = screen.getByRole('button', { name: /Seguimiento/i })
    fireEvent.click(btnSeguimiento)
    expect(btnSeguimiento.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Pipeline')).toBeTruthy()

    const saved = JSON.parse(localStorage.getItem('elvia_sidebar_groups_v2'))
    expect(saved.seguimiento).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /Acompañamiento/i }))
    fireEvent.click(screen.getByRole('button', { name: /Pregúntale a ELVIA/i }))
    expect(listener).toHaveBeenCalledTimes(1)

    window.removeEventListener('elvia:open-mentor', listener)
  })

  test('en modo featureLocked muestra Autoconocimiento en verde, bloquea Brechas/Nuevo Empleo/Emprendimiento y notifica al clic', () => {
    mockProfile.featuresDesbloqueadas = false
    mockProfile.finanzasDesbloqueadas = false
    mockProfile.progresoLaboral = 60

    renderSidebar('/ayuda')

    expect(screen.getByText('60%')).toBeTruthy()
    expect(screen.getByText(/Complétalo al 100% para habilitar toda la suite\./i)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Manual de uso/i }).getAttribute('href')).toBe('/ayuda')

    // Menús bloqueados no deben navegar aún
    expect(screen.queryByRole('link', { name: /¡Ya conseguí empleo!/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /Emprendimiento/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /Finanzas Personales/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /LinkedIn® Pro/i })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Seguimiento/i }))
    expect(screen.queryByRole('link', { name: /Brechas y Horario/i })).toBeNull()

    // Clic en menú inactivo despliega el aviso
    fireEvent.click(screen.getByRole('button', { name: /Brechas y Horario/i }))
    expect(mockToast).toHaveBeenCalledWith(
      'Se habilitarán al terminar la sección de Autoconocimiento.',
      expect.objectContaining({ id: 'sidebar-locked-notice' })
    )

    fireEvent.click(screen.getByRole('button', { name: /Acompañamiento/i }))
    expect(screen.getByRole('button', { name: /Pregúntale a ELVIA/i })).toBeTruthy()
  })

  test('muestra Admin Panel solo para super_admin cuando no está bloqueado', () => {
    mockProfile.isAdmin = true
    renderSidebar('/dashboard')
    expect(screen.getByRole('link', { name: /Admin Panel/i })).toBeTruthy()
  })

  test('cambia etiquetas a inglés cuando i18n cambia a en', async () => {
    await act(async () => {
      await i18n.changeLanguage('en')
    })

    renderSidebar('/dashboard')

    expect(screen.getByText('Self-Discovery')).toBeTruthy()
    expect(screen.getByRole('tooltip').textContent).toContain('Your starting point in ELVIA')
    expect(screen.getByText('Dashboard')).toBeTruthy()
    expect(screen.getByText('Wellbeing')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Personal Finances/i }).getAttribute('href')).toBe('/finanzas')
    expect(screen.getByRole('link', { name: /Entrepreneurship/i }).getAttribute('href')).toBe('/emprendimiento')
    expect(screen.getByRole('button', { name: /Preparation & Search/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Tracking/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Coaching/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Learning/i })).toBeTruthy()
    expect(screen.getByText('LinkedIn® Pro')).toBeTruthy()
  })
})
