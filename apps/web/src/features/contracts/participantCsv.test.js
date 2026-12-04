import { describe, expect, it } from 'vitest'
import { PARTICIPANTS_CSV_TEMPLATE, parseParticipants } from './participantCsv'

describe('importación de participantes', () => {
  it('exporta plantilla con BOM UTF-8 y directiva sep=, para Excel', () => {
    const decoded = decodeURIComponent(PARTICIPANTS_CSV_TEMPLATE.replace('data:text/csv;charset=utf-8,', ''))
    expect(decoded.startsWith('\uFEFFsep=,\r\n')).toBe(true)
    const { rows, issues } = parseParticipants(decoded)
    expect(rows).toEqual([{ email: 'ana.perez@gmail.com', nombre: 'Ana', apellido: 'Pérez', area: 'Finanzas' }])
    expect(issues).toEqual([])
  })

  it('lee Excel con punto y coma, conserva comas y dobles comillas, detecta duplicados y filas inválidas', () => {
    const { rows, issues } = parseParticipants('\uFEFFemail;nombre;apellido\r\nA@ejemplo.org;"Ana, Luz";"De ""la"" Peña"\r\na@ejemplo.org;Ana;Peña\r\nno-es-correo;X;Y')
    expect(rows).toEqual([{ email: 'a@ejemplo.org', nombre: 'Ana, Luz', apellido: 'De "la" Peña', area: '' }])
    expect(issues).toHaveLength(2)
  })

  it('soporta directiva sep=; y encabezados alternativos con area opcional', () => {
    const { rows, issues } = parseParticipants('SEP=;\r\ncorreo_personal;nombre;apellido;departamento\r\nlora@ejemplo.org;Laura;Gómez;Operaciones\r\njuan@ejemplo.org;Juan;Ruiz;\r\n')
    expect(rows).toEqual([
      { email: 'lora@ejemplo.org', nombre: 'Laura', apellido: 'Gómez', area: 'Operaciones' },
      { email: 'juan@ejemplo.org', nombre: 'Juan', apellido: 'Ruiz', area: '' },
    ])
    expect(issues).toEqual([])
  })

  it('rechaza filas sin nombre o apellido obligatorios', () => {
    const { rows, issues } = parseParticipants('email,nombre,apellido\na@ejemplo.org,,Pérez\nb@ejemplo.org,Ana, \nc@ejemplo.org,Luis,Díaz')
    expect(rows).toEqual([{ email: 'c@ejemplo.org', nombre: 'Luis', apellido: 'Díaz', area: '' }])
    expect(issues).toHaveLength(2)
    expect(issues[0]).toContain('Nombre y apellido son obligatorios')
    expect(issues[1]).toContain('Nombre y apellido son obligatorios')
  })

  it('rechaza plantillas sin columnas obligatorias o con encabezados ambiguos', () => {
    expect(() => parseParticipants('email\na@ejemplo.org')).toThrow()
    expect(() => parseParticipants('email,email,nombre,apellido\na@ejemplo.org,b@ejemplo.org,A,B')).toThrow()
    expect(() => parseParticipants('email,correo,nombre,apellido\na@ejemplo.org,b@ejemplo.org,A,B')).toThrow()
  })
})
