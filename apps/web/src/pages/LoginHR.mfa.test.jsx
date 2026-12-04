// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import i18n from '../i18n'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  getEmailMfaStatus: vi.fn(),
  sendEmailMfaCode: vi.fn(),
  verifyEmailMfaCode: vi.fn(),
  mfa: {
    getAuthenticatorAssuranceLevel: vi.fn(),
    listFactors: vi.fn(),
    enroll: vi.fn(),
    unenroll: vi.fn(),
    challenge: vi.fn(),
    challengeAndVerify: vi.fn(),
    verify: vi.fn(),
  },
}))

vi.mock('react-router-dom', async (orig) => ({ ...(await orig()), useNavigate: () => mocks.navigate }))
vi.mock('../services/authService', () => ({ supabase: { auth: { mfa: mocks.mfa } } }))
vi.mock('../features/mfa/api', () => ({
  getEmailMfaStatus: mocks.getEmailMfaStatus,
  sendEmailMfaCode: mocks.sendEmailMfaCode,
  verifyEmailMfaCode: mocks.verifyEmailMfaCode,
}))
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ login: vi.fn(), logout: vi.fn(), user: { id: 'u1' } }),
}))
vi.mock('../context/ProfileContext', () => ({
  useProfile: () => ({ perfil: { role: 'company_admin', company_id: 'c1' }, perfilCargado: true }),
}))
vi.mock('../context/TenantContext', () => ({
  DEFAULT_TENANT: { primary_color: '#0066FF', secondary_color: '#0D1B2A' },
  useTenant: () => ({
    tenant: { id: 'c1', name: 'APAZ TS', require_mfa: true, primary_color: '#021b40', secondary_color: '#0D1B2A', accent_color: '#00D4FF' },
    loading: false, isUniversity: false, showTenantLogo: false, showElviaLogo: true, elviaProminent: true,
  }),
}))
vi.mock('../hooks/useSectorLabels', () => ({
  useSectorLabels: () => new Proxy({}, { get: (_, k) => String(k) }),
}))

import LoginHR from './LoginHR'

const renderPage = () => render(
  <MemoryRouter initialEntries={['/empresas/apaz-ts/hr']}>
    <Routes><Route path="/empresas/:slug/hr" element={<LoginHR />} /></Routes>
  </MemoryRouter>,
)

afterEach(async () => {
  cleanup()
  await i18n.changeLanguage('es')
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: 'aal1' } })
  mocks.mfa.listFactors.mockResolvedValue({ data: { totp: [] } })
  mocks.mfa.unenroll.mockResolvedValue({})
  mocks.mfa.enroll.mockResolvedValue({ data: { id: 'f1', totp: { qr_code: 'data:image/svg+xml;utf-8,<svg/>', secret: 'ABCDEFGHJKLMNPQR' } } })
})

describe('LoginHR — 2FA con correo o app autenticadora', () => {
  test('sin app configurada y correo habilitado: ofrece AMBOS métodos', async () => {
    mocks.getEmailMfaStatus.mockResolvedValue({ enabled: true, verified: false })
    renderPage()
    expect(await screen.findByText('Recibir un código por correo')).toBeTruthy()
    expect(screen.getByText('App autenticadora')).toBeTruthy()
    expect(mocks.mfa.enroll).not.toHaveBeenCalled() // enrolamiento perezoso: no deja factores huérfanos
  })

  test('elegir correo: envía el código, muestra el correo enmascarado y verifica', async () => {
    mocks.getEmailMfaStatus.mockResolvedValue({ enabled: true, verified: false })
    mocks.sendEmailMfaCode.mockResolvedValue({ emailMasked: 'di••••••@apaz.com', expiresInSec: 600 })
    mocks.verifyEmailMfaCode.mockResolvedValue({ verified: true })
    renderPage()

    fireEvent.click(await screen.findByText('Recibir un código por correo'))
    expect(await screen.findByText('di••••••@apaz.com')).toBeTruthy()
    expect(mocks.sendEmailMfaCode).toHaveBeenCalledTimes(1)

    fireEvent.change(screen.getByLabelText('Código recibido por correo'), { target: { value: '12ab3456' } })
    fireEvent.click(screen.getByRole('button', { name: /Verificar y entrar/ }))
    await waitFor(() => expect(mocks.verifyEmailMfaCode).toHaveBeenCalledWith('123456'))
  })

  test('código de correo incorrecto muestra el error del servidor', async () => {
    mocks.getEmailMfaStatus.mockResolvedValue({ enabled: true, verified: false })
    mocks.sendEmailMfaCode.mockResolvedValue({ emailMasked: 'di••@apaz.com', expiresInSec: 600 })
    mocks.verifyEmailMfaCode.mockRejectedValue(Object.assign(new Error('Código incorrecto.'), { code: 'INVALID_CODE' }))
    renderPage()
    fireEvent.click(await screen.findByText('Recibir un código por correo'))
    await screen.findByText('di••@apaz.com')
    fireEvent.change(screen.getByLabelText('Código recibido por correo'), { target: { value: '000000' } })
    fireEvent.click(screen.getByRole('button', { name: /Verificar y entrar/ }))
    expect(await screen.findByText('Código incorrecto.')).toBeTruthy()
    expect(mocks.navigate).not.toHaveBeenCalledWith('/empresa-admin', expect.anything())
  })

  test('elegir app autenticadora: muestra QR y la clave manual como respaldo', async () => {
    mocks.getEmailMfaStatus.mockResolvedValue({ enabled: true, verified: false })
    renderPage()
    fireEvent.click(await screen.findByText('App autenticadora'))
    expect(await screen.findByAltText('Código QR para tu app autenticadora')).toBeTruthy()
    expect(screen.getByText('ABCD EFGH JKLM NPQR')).toBeTruthy()
    expect(screen.getByText('Prefiero recibir un código por correo')).toBeTruthy()
  })

  test('correo deshabilitado: va directo a la app autenticadora (sin opción de correo)', async () => {
    mocks.getEmailMfaStatus.mockResolvedValue({ enabled: false, verified: false })
    renderPage()
    expect(await screen.findByAltText('Código QR para tu app autenticadora')).toBeTruthy()
    expect(screen.queryByText('Prefiero recibir un código por correo')).toBeNull()
  })

  test('sesión ya verificada por correo → entra al panel sin pedir 2FA', async () => {
    mocks.getEmailMfaStatus.mockResolvedValue({ enabled: true, verified: true })
    renderPage()
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/empresa-admin', { replace: true }))
  })

  test('cambia el idioma a EN con LanguageSwitch y actualiza textos de acceso y 2FA', async () => {
    mocks.getEmailMfaStatus.mockResolvedValue({ enabled: true, verified: false })
    renderPage()
    expect(await screen.findByText('Recibir un código por correo')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'EN' }))

    expect(await screen.findByText('Receive a code by email')).toBeTruthy()
    expect(screen.getByText('Authenticator app')).toBeTruthy()
    expect(screen.getByText('HR Panel')).toBeTruthy()
    expect(screen.getByText('I am a participant →')).toBeTruthy()
    expect(screen.getByText('Program operations')).toBeTruthy()
  })
})
