// @vitest-environment jsdom
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../features/staff/api', () => ({
  ownInternalProfile: vi.fn(),
}))

vi.mock('../../hooks/useIdleSessionTimeout', () => ({
  markSessionActivity: vi.fn(),
}))

import AdminLogin from './AdminLogin'

const fakeDb = {
  auth: {
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    mfa: {
      getAuthenticatorAssuranceLevel: vi.fn(),
      listFactors: vi.fn(),
      challenge: vi.fn(),
      verify: vi.fn(),
    },
  },
}

describe('AdminLogin — recuperación de claves en /admin', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
    globalThis.fetch = originalFetch
  })

  test('muestra el botón "¿Olvidaste tu clave? Recuperar acceso" en la vista de login', () => {
    render(<AdminLogin db={fakeDb} apiUrl="https://api.test" onLogin={vi.fn()} />)
    expect(screen.getByText('¿Olvidaste tu clave? Recuperar acceso')).toBeTruthy()
    expect(screen.getByText('Iniciar Sesión')).toBeTruthy()
  })

  test('conserva el correo, valida formato, llama a /api/email/recuperacion y muestra confirmación anti-enumeración', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    })
    globalThis.fetch = fetchMock

    render(<AdminLogin db={fakeDb} apiUrl="https://api.test" onLogin={vi.fn()} />)

    const emailInput = screen.getByPlaceholderText('admin@elvia.lat')
    fireEvent.change(emailInput, { target: { value: 'superadmin@elvia.lat' } })
    fireEvent.click(screen.getByText('¿Olvidaste tu clave? Recuperar acceso'))

    const recoveryEmailInput = screen.getByPlaceholderText('superadmin@elvia.lat')
    expect(recoveryEmailInput.value).toBe('superadmin@elvia.lat')

    // Validación de correo inválido no dispara fetch
    fireEvent.change(recoveryEmailInput, { target: { value: 'invalido' } })
    fireEvent.click(screen.getByText('Enviar enlace de recuperación'))
    expect(screen.getByText('Ingresa un correo electrónico válido.')).toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()

    // Envío válido llama a /api/email/recuperacion con resetUrl hacia /reset-password
    fireEvent.change(recoveryEmailInput, { target: { value: 'superadmin@elvia.lat' } })
    fireEvent.click(screen.getByText('Enviar enlace de recuperación'))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/api/email/recuperacion',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'superadmin@elvia.lat',
          resetUrl: `${window.location.origin}/reset-password`,
        }),
      })
    )

    expect(
      screen.getByText(
        'Si existe una cuenta interna vinculada a este correo, recibirás un enlace de restablecimiento válido por 60 minutos.'
      )
    ).toBeTruthy()

    // Volver al login
    fireEvent.click(screen.getByText('Volver a iniciar sesión'))
    expect(screen.getByText('Iniciar Sesión')).toBeTruthy()
  })

  test('muestra error del servidor (ej. 429 rate limit) sin pasar a pantalla de éxito', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: 'Demasiadas solicitudes. Intenta más tarde.' }),
    })

    render(<AdminLogin db={fakeDb} apiUrl="https://api.test" onLogin={vi.fn()} />)
    fireEvent.click(screen.getByText('¿Olvidaste tu clave? Recuperar acceso'))

    fireEvent.change(screen.getByPlaceholderText('superadmin@elvia.lat'), {
      target: { value: 'superadmin@elvia.lat' },
    })
    fireEvent.click(screen.getByText('Enviar enlace de recuperación'))

    await waitFor(() => {
      expect(screen.getByText('Demasiadas solicitudes. Intenta más tarde.')).toBeTruthy()
    })
    expect(screen.queryByText('Revisa tu bandeja de entrada')).toBeNull()
  })
})
