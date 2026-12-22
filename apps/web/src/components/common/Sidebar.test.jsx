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

describe('Sidebar — Nueva Arquitectura de 4 Grupos (Fase 2)', () => {
  test('muestra Inicio, Autoconocimiento, ¡Ya conseguí empleo! solo en móvil y los 4 acordeones aprobados', () => {
    renderSidebar('/dashboard')

    expect(screen.getByRole('link', { name: /^Inicio$/i }).getAttribute('href')).toBe('/dashboard')
    expect(screen.getByText('Autoconocimiento')).toBeTruthy()
    expect(screen.getByRole('tooltip').textContent).toContain('Tu punto de partida en ELVIA')
    expect(screen.getByText('100%')).toBeTruthy()

    const newJobLink = screen.getByRole('link', { name: /¡Ya conseguí empleo!/i })
    expect(newJobLink.getAttribute('href')).toBe('/mi-nuevo-empleo')
    expect(newJobLink.parentElement?.className).toContain('md:hidden')

    expect(screen.getByRole('button', { name: /Mi Perfil y Preparación/i }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('button', { name: /Mi Búsqueda Activa/i }).getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('button', { name: /Mi Plan y Progreso/i }).getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('button', { name: /Rutas y Apoyo/i }).getAttribute('aria-expanded')).toBe('false')

    expect(screen.getByRole('link', { name: /CV vs Vacante/i }).getAttribute('href')).toBe('/cv-vs-job')
    expect(screen.getByRole('link', { name: /Mis Documentos/i }).getAttribute('href')).toBe('/mis-cvs')
    expect(screen.getByRole('link', { name: /Finanzas Personales/i }).getAttribute('href')).toBe('/finanzas')
    expect(screen.getByRole('link', { name: /Guía Salarial/i }).getAttribute('href')).toBe('/guia-salarial')
    expect(screen.getByRole('link', { name: /Emprendimiento/i }).getAttribute('href')).toBe('/emprendimiento')

    expect(screen.queryByText('Pipeline')).toBeNull()
    expect(screen.queryByText(/LinkedIn® Pro/i)).toBeNull()
    expect(screen.queryByText(/Simulador de Entrevistas/i)).toBeNull()
    expect(screen.queryByText(/Indicador ELVIA/i)).toBeNull()
  })

  test('auto-expande automáticamente el grupo que contiene la ruta actual', () => {
    renderSidebar('/pipeline')

    expect(screen.getByRole('button', { name: /Mi Búsqueda Activa/i }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('link', { name: /Buscar Vacantes/i }).getAttribute('href')).toBe('/jobs')
    expect(screen.getByRole('link', { name: /Mis Vacantes/i }).getAttribute('href')).toBe('/mis-vacantes')
    expect(screen.getByRole('link', { name: /Pipeline/i }).getAttribute('href')).toBe('/pipeline')
    expect(screen.getByRole('link', { name: /LinkedIn® Pro/i }).getAttribute('href')).toBe('/linkedin-pro')
    expect(screen.getByRole('link', { name: /Simulador de Entrevistas/i }).getAttribute('href')).toBe('/entrevista')
  })

  test('persiste el estado expandido/colapsado en elvia_sidebar_groups_v3 y dispara elvia:open-mentor', () => {
    const listener = vi.fn()
    window.addEventListener('elvia:open-mentor', listener)

    renderSidebar('/dashboard')

    const btnPlan = screen.getByRole('button', { name: /Mi Plan y Progreso/i })
    fireEvent.click(btnPlan)
    expect(btnPlan.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('link', { name: /Brechas y Horario/i }).getAttribute('href')).toBe('/plan-semanal')
    expect(screen.getByRole('link', { name: /Mis Métricas/i }).getAttribute('href')).toBe('/mis-metricas')
    expect(screen.getByRole('link', { name: /Bienestar/i }).getAttribute('href')).toBe('/bienestar')

    const saved = JSON.parse(localStorage.getItem('elvia_sidebar_groups_v3'))
    expect(saved.plan_progreso).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /Rutas y Apoyo/i }))
    expect(screen.getByRole('link', { name: /Mentor Experto/i }).getAttribute('href')).toBe('/expertos')
    expect(screen.getByRole('link', { name: /Biblioteca/i }).getAttribute('href')).toBe('/biblioteca')
    expect(screen.getByRole('link', { name: /Manual de uso/i }).getAttribute('href')).toBe('/ayuda')

    fireEvent.click(screen.getByRole('button', { name: /Pregúntale a ELVIA/i }))
    expect(listener).toHaveBeenCalledTimes(1)

    window.removeEventListener('elvia:open-mentor', listener)
  })

  test('en modo featureLocked bloquea herramientas, Finanzas y Emprendimiento y notifica al clic', () => {
    mockProfile.featuresDesbloqueadas = false
    mockProfile.finanzasDesbloqueadas = false
    mockProfile.progresoLaboral = 60

    renderSidebar('/ayuda')

    expect(screen.getByText('60%')).toBeTruthy()
    expect(screen.getByText(/Complétalo al 100% para habilitar toda la suite\./i)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Manual de uso/i }).getAttribute('href')).toBe('/ayuda')

    expect(screen.queryByRole('link', { name: /¡Ya conseguí empleo!/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /Emprendimiento/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /Finanzas Personales/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /LinkedIn® Pro/i })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Mi Plan y Progreso/i }))
    expect(screen.queryByRole('link', { name: /Brechas y Horario/i })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Brechas y Horario/i }))
    expect(mockToast).toHaveBeenCalledWith(
      'Se habilitarán al terminar la sección de Autoconocimiento.',
      expect.objectContaining({ id: 'sidebar-locked-notice' }),
    )

    // Bienestar y Pregúntale a ELVIA siguen accesibles
    expect(screen.getByRole('link', { name: /Bienestar/i }).getAttribute('href')).toBe('/bienestar')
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

    expect(screen.getByRole('link', { name: /^Home$/i }).getAttribute('href')).toBe('/dashboard')
    expect(screen.getByText('Self-Discovery')).toBeTruthy()
    expect(screen.getByRole('tooltip').textContent).toContain('Your starting point in ELVIA')
    expect(screen.getByRole('button', { name: /My Profile & Prep/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /My Active Search/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /My Plan & Progress/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Paths & Support/i })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Personal Finances/i }).getAttribute('href')).toBe('/finanzas')
    expect(screen.getByRole('link', { name: /Salary Guide/i }).getAttribute('href')).toBe('/guia-salarial')
    expect(screen.getByRole('link', { name: /Entrepreneurship/i }).getAttribute('href')).toBe('/emprendimiento')
    fireEvent.click(screen.getByRole('button', { name: /My Active Search/i }))
    expect(screen.getByText('Interview Simulator')).toBeTruthy()
    expect(screen.getByText('LinkedIn® Pro')).toBeTruthy()
  })
})
