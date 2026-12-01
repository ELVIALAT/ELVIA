// @vitest-environment jsdom
import { describe, test, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import AvatarEntrevistador from './AvatarEntrevistador'

afterEach(() => cleanup())

describe('AvatarEntrevistador — 3 personas ejecutivas y estado reactivo', () => {
  test('renderiza a Sofía Morales para rol HR en modo hablando con estado en vivo', () => {
    render(<AvatarEntrevistador entrevistador="HR" hablando={true} nivelVoz={0.8} />)
    expect(screen.getByText('Sofía Morales')).toBeTruthy()
    expect(screen.getByText('Hablando...')).toBeTruthy()
    expect(screen.getByRole('img', { name: /Sofía Morales/i })).toBeTruthy()
  })

  test('renderiza a Andrés Castellanos (Hiring Manager) y Elena Navarro (Headhunter)', () => {
    const { rerender } = render(<AvatarEntrevistador entrevistador="Hiring Manager" escuchando={true} />)
    expect(screen.getByText('Andrés Castellanos')).toBeTruthy()
    expect(screen.getByText('Escuchándote...')).toBeTruthy()

    rerender(<AvatarEntrevistador entrevistador="Headhunter" />)
    expect(screen.getByText('Elena Navarro')).toBeTruthy()
    expect(screen.getByText('En sala · listo')).toBeTruthy()
  })
})
