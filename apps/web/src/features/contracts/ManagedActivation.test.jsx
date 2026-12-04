// @vitest-environment jsdom
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const redeemMock = vi.fn()
vi.mock('./invitationApi', () => ({
  redeemInvitation: (...args) => redeemMock(...args),
}))

vi.mock('../../context/TenantContext', () => ({
  DEFAULT_TENANT: { primary_color: '#14B8A6' },
  useTenant: () => ({
    tenant: {
      id: 'c1',
      slug: 'apaz-ts',
      name: 'APAZ TS',
      sector: 'corporate',
      logo_url: 'https://cdn.apaz.com/logo.png',
      primary_color: '#0B1F36',
      welcome_message: 'Nos da gusto acompañarte en esta etapa.',
      enabled_features: {
        cv_optimizer: true,
        linkedin: true,
        interview: true,
        cv_match: true,
        pipeline: true,
      },
    },
    isUniversity: false,
    showTenantLogo: true,
    showElviaLogo: true,
    elviaProminent: false,
  }),
}))

import ManagedActivation from './ManagedActivation'

afterEach(() => {
  cleanup()
})

describe('ManagedActivation — branding corporativo, módulos y validación de contraseña en español', () => {
  beforeEach(() => {
    redeemMock.mockReset()
  })

  function renderPage() {
    return render(
      <MemoryRouter initialEntries={['/empresas/apaz-ts/activar']}>
        <Routes>
          <Route path="/empresas/:slug/activar" element={<ManagedActivation token="tok-123" />} />
        </Routes>
      </MemoryRouter>
    )
  }

  test('muestra marca ELVIA + tenant, bienvenida, módulos y visor en contraseña y confirmación', () => {
    renderPage()
    expect(screen.getByAltText('ELVIA')).toBeTruthy()
    expect(screen.getByAltText('APAZ TS')).toBeTruthy()
    expect(screen.getByText(/Activa tu licencia personal/i)).toBeTruthy()
    expect(screen.getByText(/Autoconocimiento y Ruta/i)).toBeTruthy()
    expect(screen.getByText(/CV Ejecutivo Harvard ATS/i)).toBeTruthy()
    expect(screen.getByText(/Simulador de Entrevistas 24\/7/i)).toBeTruthy()
    expect(document.body.textContent).not.toContain('ELVIA®')

    const pwdInput = screen.getByLabelText('Contraseña')
    const confirmInput = screen.getByLabelText('Confirmar contraseña')
    expect(pwdInput.type).toBe('password')
    expect(confirmInput.type).toBe('password')

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar confirmación' }))
    expect(pwdInput.type).toBe('text')
    expect(confirmInput.type).toBe('text')
  })

  test('valida < 8 caracteres, confirmación distinta y privacidad en español sin llamar a la API', async () => {
    renderPage()
    const pwdInput = screen.getByLabelText('Contraseña')
    const confirmInput = screen.getByLabelText('Confirmar contraseña')
    const submitBtn = screen.getByRole('button', { name: /Activar mi cuenta y comenzar/i })

    fireEvent.change(pwdInput, { target: { value: '1234567' } })
    fireEvent.change(confirmInput, { target: { value: '1234567' } })
    fireEvent.click(submitBtn)
    expect((await screen.findByRole('alert')).textContent).toContain('La contraseña debe tener al menos 8 caracteres.')
    expect(redeemMock).not.toHaveBeenCalled()

    fireEvent.change(pwdInput, { target: { value: 'ClaveSegura1' } })
    fireEvent.change(confirmInput, { target: { value: 'OtraClave1' } })
    fireEvent.click(submitBtn)
    expect((await screen.findByRole('alert')).textContent).toContain('Las contraseñas no coinciden')
    expect(redeemMock).not.toHaveBeenCalled()

    fireEvent.change(confirmInput, { target: { value: 'ClaveSegura1' } })
    fireEvent.click(submitBtn)
    expect((await screen.findByRole('alert')).textContent).toContain('Debes aceptar el aviso de privacidad')
    expect(redeemMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('checkbox'))
    redeemMock.mockResolvedValueOnce()
    fireEvent.click(submitBtn)

    await waitFor(() => expect(redeemMock).toHaveBeenCalledWith('tok-123', 'ClaveSegura1'))
    expect(await screen.findByText(/Licencia activada con éxito/i)).toBeTruthy()
  })
})
