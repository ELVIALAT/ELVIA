import { describe, expect, it } from 'vitest'
import { parseParticipants } from './participantCsv'

describe('importación de participantes', () => {
  it('lee Excel, conserva comas y dobles comillas, detecta duplicados y filas inválidas', () => {
    const { rows, issues } = parseParticipants('\uFEFFemail;nombre;apellido\r\nA@ejemplo.org;"Ana, Luz";"De ""la"" Peña"\r\na@ejemplo.org;Ana;Peña\r\nno-es-correo;X;Y')
    expect(rows).toEqual([{ email: 'a@ejemplo.org', nombre: 'Ana, Luz', apellido: 'De "la" Peña' }])
    expect(issues).toHaveLength(2)
  })
  it('permite cargar solamente el correo', () => {
    expect(parseParticipants('email\na@ejemplo.org').rows[0].email).toBe('a@ejemplo.org')
  })
  it('rechaza encabezados ambiguos', () => {
    expect(() => parseParticipants('email,email\na@ejemplo.org,b@ejemplo.org')).toThrow()
  })
})
