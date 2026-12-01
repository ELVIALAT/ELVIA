import { describe, test, expect, vi } from 'vitest'

vi.mock('./api', () => ({
  landingApi: { getPublicLocale: vi.fn(async () => null) },
}))

import { resolveInitialLang, detectBrowserLang } from './useLandingLocale'

describe('useLandingLocale — resolución de idioma ES/EN sin PII', () => {
  test('la preferencia manual del usuario siempre gana sobre país y navegador', () => {
    expect(resolveInitialLang({ saved: 'en', browserLang: 'es', serverDefault: 'es' })).toBe('en')
    expect(resolveInitialLang({ saved: 'es', browserLang: 'en', serverDefault: 'en' })).toBe('es')
  })

  test('respeta el mercado US Hispanic (navegador en español en EE. UU. → es)', () => {
    expect(resolveInitialLang({ saved: null, browserLang: 'es', serverDefault: 'en' })).toBe('es')
  })

  test('usa el idioma del país de conexión cuando el navegador no está en español', () => {
    expect(resolveInitialLang({ saved: null, browserLang: 'en', serverDefault: 'en' })).toBe('en')
    expect(resolveInitialLang({ saved: null, browserLang: 'en', serverDefault: 'es' })).toBe('es')
  })

  test('detectBrowserLang lee navigator.languages de forma segura', () => {
    expect(detectBrowserLang({ languages: ['es-MX', 'en-US'] })).toBe('es')
    expect(detectBrowserLang({ languages: ['en-US'] })).toBe('en')
    expect(detectBrowserLang({ languages: ['fr-FR'] })).toBeNull()
  })
})
