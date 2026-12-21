import { describe, test, expect } from 'vitest'
import {
  parseNotes,
  serializeNotes,
  createNote,
  updateNote,
  formatNotesForCsv,
  parseContacts,
  serializeContacts,
  validateContact,
  isValidEmail,
  isValidPhone,
  formatContactsForCsv,
} from './pipelineData'

describe('pipelineData — notas acumulativas y contactos validados', () => {
  test('parseNotes soporta texto plano legacy y formato JSON v2 ordenado desc', () => {
    const legacy = parseNotes('Entrevista inicial muy positiva', '2026-12-01T10:00:00.000Z')
    expect(legacy).toHaveLength(1)
    expect(legacy[0].text).toBe('Entrevista inicial muy positiva')
    expect(legacy[0].createdAt).toBe('2026-12-01T10:00:00.000Z')

    const v2Raw = serializeNotes([
      { id: 'n1', text: 'Primera nota', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: null },
      { id: 'n2', text: 'Segunda nota', createdAt: '2026-12-02T15:30:00.000Z', updatedAt: null },
    ])
    const parsed = parseNotes(v2Raw)
    expect(parsed.map((n) => n.id)).toEqual(['n2', 'n1'])
  })

  test('createNote y updateNote preservan createdAt y agregan updatedAt sin borrar notas', () => {
    const n1 = createNote('Nota original')
    const list = [n1]
    const updated = updateNote(list, n1.id, 'Nota corregida')
    expect(updated).toHaveLength(1)
    expect(updated[0].text).toBe('Nota corregida')
    expect(updated[0].createdAt).toBe(n1.createdAt)
    expect(updated[0].updatedAt).toBeTruthy()

    const csv = formatNotesForCsv(serializeNotes(updated), 'es')
    expect(csv).toContain('Nota corregida')
  })

  test('parseContacts convierte objeto legacy (nombre+apellido) y serializa múltiples v2', () => {
    const legacy = parseContacts({
      nombre: 'Ana',
      apellido: 'Pérez',
      email: 'ana@empresa.com',
      telefono: '+52 55 1234 5678',
    })
    expect(legacy).toHaveLength(1)
    expect(legacy[0].nombre).toBe('Ana Pérez')

    const v2 = serializeContacts([
      ...legacy,
      { id: 'c2', nombre: 'Carlos Ruiz', cargo: 'Director TI', empresa: 'Telefónica', email: 'c.ruiz@telefonica.com', telefono: '5512345678' },
    ])
    const parsed = parseContacts(v2)
    expect(parsed).toHaveLength(2)
    expect(parsed[1].cargo).toBe('Director TI')
    expect(parsed[1].empresa).toBe('Telefónica')

    const csv = formatContactsForCsv(v2)
    expect(csv.names).toBe('Ana Pérez ; Carlos Ruiz')
    expect(csv.roles).toBe('Director TI')
    expect(csv.companies).toBe('Telefónica')
  })

  test('validateContact rechaza correos y teléfonos inválidos y acepta formatos válidos', () => {
    expect(isValidEmail('dsfs')).toBe(false)
    expect(isValidEmail('ana.perez@empresa.com')).toBe(true)
    expect(isValidPhone('sdfsf')).toBe(false)
    expect(isValidPhone('123')).toBe(false)
    expect(isValidPhone('+52 55 1234 5678')).toBe(true)
    expect(isValidPhone('5512345678')).toBe(true)

    const bad = validateContact({ nombre: 'A', email: 'dsfs', telefono: 'sdfsf' })
    expect(bad.valid).toBe(false)
    expect(bad.errors.nombre).toBe('nameRequired')
    expect(bad.errors.email).toBe('invalidEmail')
    expect(bad.errors.telefono).toBe('invalidPhone')

    const goodOnlyName = validateContact({ nombre: 'Ana Pérez', email: '', telefono: '' })
    expect(goodOnlyName.valid).toBe(true)

    const goodFull = validateContact({
      nombre: 'Ana Pérez',
      cargo: 'Recruiter',
      empresa: 'Telefónica',
      email: 'ana.perez@telefonica.com',
      telefono: '+52 55 1234 5678',
    })
    expect(goodFull.valid).toBe(true)
  })
})
