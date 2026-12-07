// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import i18n from '../../i18n'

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
  mockAuth.user = { id: 'u-1', email: 'candidato@empresa.com' }
  mockProfile.isAdmin = false
  mockProfile.onboardingPendiente = false
  mockProfile.featuresDesbloqueadas = true
  mockProfile.finanzasDesbloqueadas = true
  mockProfile.jpLoaded = true
  mockProfile.progresoLaboral = 100
})

describe('Sidebar — Opción 1 (Acordeón por Fases de Carrera)', () => {
  test('muestra Autoconocimiento con tooltip, Finanzas Personales entre Bienestar y Emprendimiento y acordeón', () => {
    renderSidebar('/dashboard')

    expect(screen.getByText('Autoconocimiento')).toBeTruthy()
    expect(screen.getByRole('tooltip').textContent).toContain('Tu punto de partida en ELVIA')
    expect(screen.getByText('100%')).toBeTruthy()
    expect(screen.getByText('Dashboard')).toBeTruthy()
    expect(screen.getByText('Bienestar')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Finanzas Personales/i }).getAttribute('href')).toBe('/finanzas')
    expect(screen.getByRole('link', { name: /Emprendimiento/i }).getAttribute('href')).toBe('/emprendimiento')
    expect(screen.getByRole('link', { name: /¡Ya conseguí empleo!/i }).getAttribute('href')).toBe('/mi-nuevo-empleo')

    expect(screen.getByRole('button', { name: /Preparación & IA/i }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('button', { name: /Búsqueda & Seguimiento/i }).getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('button', { name: /Acompañamiento & Ayuda/i }).getAttribute('aria-expanded')).toBe('false')

    expect(screen.getByText('LinkedIn® Pro')).toBeTruthy()
    expect(screen.queryByText('Pipeline')).toBeNull()
  })

  test('auto-expande automáticamente el grupo que contiene la ruta actual', () => {
    renderSidebar('/pipeline')

    expect(screen.getByRole('button', { name: /Búsqueda & Seguimiento/i }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Pipeline')).toBeTruthy()
  })

  test('persiste el estado expandido/colapsado en localStorage al hacer clic', () => {
    renderSidebar('/dashboard')

    const btnBusqueda = screen.getByRole('button', { name: /Búsqueda & Seguimiento/i })
    fireEvent.click(btnBusqueda)

    expect(btnBusqueda.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Pipeline')).toBeTruthy()

    const saved = JSON.parse(localStorage.getItem('elvia_sidebar_groups_v1'))
    expect(saved.busqueda).toBe(true)
  })

  test('en modo featureLocked mantiene Manual de uso accesible y bloquea Finanzas Personales hasta completarlo', () => {
    mockProfile.featuresDesbloqueadas = false
    mockProfile.finanzasDesbloqueadas = false
    mockProfile.progresoLaboral = 60

    renderSidebar('/ayuda')

    expect(screen.getByText('60%')).toBeTruthy()
    const linkAyuda = screen.getByRole('link', { name: /Manual de uso/i })
    expect(linkAyuda.getAttribute('href')).toBe('/ayuda')
    // LinkedIn® Pro y Finanzas Personales no deben renderizarse como enlaces navegables aún
    expect(screen.queryByRole('link', { name: /LinkedIn® Pro/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /Finanzas Personales/i })).toBeNull()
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
    expect(screen.getByRole('button', { name: /Preparation & AI/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Search & Tracking/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Support & Help/i })).toBeTruthy()
    expect(screen.getByText('LinkedIn® Pro')).toBeTruthy()
  })
})
