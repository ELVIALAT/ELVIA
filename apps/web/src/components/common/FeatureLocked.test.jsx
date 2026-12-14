// @vitest-environment jsdom
import { describe, expect, test, vi, afterEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '../../i18n'

const mockProfileState = { progresoLaboral: 50 }

vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => mockProfileState,
}))

import FeatureLocked from './FeatureLocked'

describe('FeatureLocked — progreso numérico y barra proporcional', () => {
  afterEach(() => {
    cleanup()
  })

  test('muestra el porcentaje numérico desde ProfileContext y ajusta la barra al 50%', () => {
    mockProfileState.progresoLaboral = 50
    render(
      <MemoryRouter>
        <FeatureLocked titulo="LinkedIn® Pro" descripcion="Completa tu tablero." />
      </MemoryRouter>
    )

    expect(screen.getByText('50%')).toBeTruthy()
    const bar = screen.getByTestId('feature-locked-progress-bar')
    expect(bar.style.width).toBe('50%')
  })

  test('acota valores undefined o fuera de rango de forma segura', () => {
    mockProfileState.progresoLaboral = undefined
    render(
      <MemoryRouter>
        <FeatureLocked titulo="Bienestar" descripcion="Completa tu tablero." />
      </MemoryRouter>
    )

    expect(screen.getByText('0%')).toBeTruthy()
    expect(screen.getByTestId('feature-locked-progress-bar').style.width).toBe('0%')
  })
})
