// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '../../i18n'

const mockNavigate = vi.fn()
const mockLocation = { pathname: '/dashboard' }
const mockGetBienestar = vi.fn()
const mockSaveBienestar = vi.fn()

vi.mock('react-router-dom', async (orig) => {
  const actual = await orig()
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
  }
})

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-1', email: 'ale@empresa.com' } }),
}))

vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({ featuresDesbloqueadas: true }),
}))

vi.mock('./api', () => ({
  wellbeingApi: {
    getBienestarData: (...args) => mockGetBienestar(...args),
    saveBienestarData: (...args) => mockSaveBienestar(...args),
  },
}))

import WellbeingProactivePrompt from './WellbeingProactivePrompt'

describe('WellbeingProactivePrompt — bot proactivo diario ($0 IA)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    mockLocation.pathname = '/dashboard'
    mockGetBienestar.mockResolvedValue({ data: { bienestar_data: {} } })
    mockSaveBienestar.mockResolvedValue({ data: null, error: null })
  })

  afterEach(() => cleanup())

  test('muestra encuesta, guarda ánimo+radar ansioso, emite evento y recomienda respiración 4-7-8 y lectura', async () => {
    const listener = vi.fn()
    window.addEventListener('elvia:wellbeing-updated', listener)

    render(
      <MemoryRouter>
        <WellbeingProactivePrompt delayMs={0} onOpenChat={vi.fn()} />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('wellbeing-proactive-prompt')).toBeTruthy()
    })

    // Paso 1: elegir emoción ansioso
    fireEvent.click(screen.getByRole('button', { name: /Ansioso/i }))

    // Paso 2: guardar pulso
    fireEvent.click(screen.getByRole('button', { name: /Guardar mi pulso/i }))

    await waitFor(() => {
      expect(mockSaveBienestar).toHaveBeenCalledTimes(1)
    })
    expect(listener).toHaveBeenCalledTimes(1)

    // Paso 3: muestra recomendación de respiración y lectura inline
    const breathBtn = screen.getByRole('button', { name: /Respiración guiada/i })
    fireEvent.click(breathBtn)
    expect(mockNavigate).toHaveBeenCalledWith('/bienestar?tab=recursos&breath=478')

    window.removeEventListener('elvia:wellbeing-updated', listener)
  })

  test('al pulsar "Ahora no" persiste dismiss diario y cierra', async () => {
    render(
      <MemoryRouter>
        <WellbeingProactivePrompt delayMs={0} />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('wellbeing-proactive-prompt')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: /Ahora no/i }))
    expect(screen.queryByTestId('wellbeing-proactive-prompt')).toBeNull()
    expect(Object.keys(localStorage).some((k) => k.startsWith('elvia_wellbeing_prompt_dismissed_u-1_'))).toBe(true)
  })

  test('no se muestra si ya hay check-in hoy o en /bienestar', async () => {
    const today = new Date().toISOString().slice(0, 10)
    mockGetBienestar.mockResolvedValueOnce({ data: { bienestar_data: { checkins: { [today]: { emocion: 'confiado' } } } } })

    const { unmount } = render(
      <MemoryRouter>
        <WellbeingProactivePrompt delayMs={0} />
      </MemoryRouter>,
    )
    await waitFor(() => expect(mockGetBienestar).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId('wellbeing-proactive-prompt')).toBeNull()
    unmount()

    mockLocation.pathname = '/bienestar'
    render(
      <MemoryRouter>
        <WellbeingProactivePrompt delayMs={0} />
      </MemoryRouter>,
    )
    expect(screen.queryByTestId('wellbeing-proactive-prompt')).toBeNull()
  })
})
