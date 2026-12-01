// @vitest-environment jsdom
import { describe, test, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import AvatarEntrevistador from './AvatarEntrevistador'

afterEach(() => cleanup())

describe('AvatarEntrevistador — Avatar oficial ELVIA® y estado reactivo', () => {
  test('renderiza el retrato oficial de ELVIA® para rol HR en modo hablando', () => {
    render(<AvatarEntrevistador entrevistador="HR" hablando={true} nivelVoz={0.8} />)
    expect(screen.getByText('ELVIA®')).toBeTruthy()
    expect(screen.getByText('HR Business Partner')).toBeTruthy()
    expect(screen.getByText('Hablando...')).toBeTruthy()
    const img = screen.getByRole('img', { name: /ELVIA®/i })
    expect(img.getAttribute('src')).toContain('/AVATARS/elvia-entrevistadora.jpg')
  })

  test('renderiza Hiring Manager y Headhunter con voz coherente y estados en vivo', () => {
    const { rerender } = render(<AvatarEntrevistador entrevistador="Hiring Manager" escuchando={true} />)
    expect(screen.getByText('Hiring Manager')).toBeTruthy()
    expect(screen.getByText('Escuchándote...')).toBeTruthy()

    rerender(<AvatarEntrevistador entrevistador="Headhunter" />)
    expect(screen.getByText('Executive Search Partner')).toBeTruthy()
    expect(screen.getByText('En sala · lista')).toBeTruthy()
  })
})
