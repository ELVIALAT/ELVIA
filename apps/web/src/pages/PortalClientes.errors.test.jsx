import { describe, test, expect, vi } from 'vitest'

vi.mock('../services/authService', () => ({ supabase: { auth: {} } }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({}) }))
vi.mock('../context/ProfileContext', () => ({ useProfile: () => ({}) }))
vi.mock('../features/landing/useLandingLocale', () => ({ useLandingLocale: () => ({ lang: 'es', setLang: () => {} }) }))

import { mapLoginError } from './PortalClientes'

const copy = {
  invalidCreds: 'INVALID',
  unconfirmedError: 'UNCONFIRMED',
  rateLimitError: 'RATE',
  networkError: 'NETWORK',
  genericLoginError: 'GENERIC',
}

describe('PortalClientes — mapLoginError', () => {
  test('credenciales inválidas (400 de Supabase) → mensaje claro de credenciales', () => {
    expect(mapLoginError({ message: 'Invalid login credentials', status: 400 }, copy)).toBe('INVALID')
  })
  test('cuenta no confirmada', () => {
    expect(mapLoginError({ message: 'Email not confirmed', status: 400 }, copy)).toBe('UNCONFIRMED')
  })
  test('rate limit (429)', () => {
    expect(mapLoginError({ message: 'Too many requests', status: 429 }, copy)).toBe('RATE')
  })
  test('error de red', () => {
    expect(mapLoginError(new TypeError('Failed to fetch'), copy)).toBe('NETWORK')
  })
  test('error desconocido → genérico (sin exponer mensaje crudo)', () => {
    expect(mapLoginError({ message: 'boom internal stack', status: 500 }, copy)).toBe('GENERIC')
  })
})
