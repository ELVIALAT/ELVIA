import { describe, test, expect } from 'vitest'
import {
  buildSuggestedRoles,
  resolveDefaultLocation,
  isDistantRoleSearch,
  extractRolesFromCv,
} from './searchSuggestions'

describe('searchSuggestions — motor determinista ($0 IA)', () => {
  test('extractRolesFromCv extrae títulos desde JSON estructurado y texto plano', () => {
    const jsonRow = {
      contenido: JSON.stringify({
        titulo: 'Gerente de Logística',
        experiencia: [
          { cargo: 'Gerente de Compras', empresa: 'Acme' },
          { puesto: 'Jefe de Abastecimiento', empresa: 'Beta' },
        ],
      }),
    }
    expect(extractRolesFromCv('', jsonRow)).toEqual([
      'Gerente de Logística',
      'Gerente de Compras',
      'Jefe de Abastecimiento',
    ])

    const plainCv = [
      'Alejandro Morales',
      'Director de Operaciones y Cadena de Suministro',
      'CDMX, México',
      'EXPERIENCIA PROFESIONAL',
      'Empresa 1 (Metal mecánica, Tier 2) | Celaya, Gto',
      'Líder en Cadena de Suministro | Telecom MX',
      'Gerente de Logística | Telecom MX | 2020 - Actualidad',
      '- Reduje costos de transporte 18%',
      'Jefe de Compras Regional — Retail SA — 2016 - 2020',
      'EDUCACIÓN',
      'Ingeniería Industrial',
    ].join('\n')

    const roles = extractRolesFromCv(plainCv)
    expect(roles.some((r) => /Director de Operaciones/i.test(r))).toBe(true)
    expect(roles.some((r) => /Gerente de Logística/i.test(r))).toBe(true)
    expect(roles.some((r) => /Jefe de Compras Regional/i.test(r))).toBe(true)
    expect(roles.some((r) => /^Empresa\s*1$/i.test(r))).toBe(false)
    expect(roles.some((r) => /^Líder$/i.test(r))).toBe(false)
  })

  test('buildSuggestedRoles combina Perfilador + CV + nivel x áreas sin duplicados y con tope 5', () => {
    const roles = buildSuggestedRoles({
      jobSearchProfile: {
        perfil: {
          cargo_objetivo: 'Gerente de Logística, gerente de logistica',
          niveles_cargo: ['Gerencia'],
          areas: ['Compras / Abastecimiento', 'Operaciones (Planta)', 'Finanzas'],
        },
      },
      cvText: 'EXPERIENCIA\nGerente de Logística | Acme\nCoordinador de Distribución | Beta\n',
      max: 5,
    })

    expect(roles[0]).toBe('Gerente de Logística')
    expect(roles).toContain('Coordinador de Distribución')
    expect(roles).toContain('Gerente de Compras')
    expect(roles).toContain('Gerente de Operaciones')
    expect(roles.length).toBeLessThanOrEqual(5)
    // Sin duplicado por mayúsculas/tildes
    expect(roles.filter((r) => r.toLowerCase().includes('log'))).toHaveLength(1)
  })

  test('resolveDefaultLocation respeta la prioridad: perfil -> ciudades_preferidas -> CV -> fallback', () => {
    expect(
      resolveDefaultLocation({
        perfil: { ciudad: 'Monterrey', pais: 'México' },
        jobSearchProfile: { perfil: { ciudades_preferidas: ['Guadalajara'] } },
        cvText: 'CDMX, México',
      })
    ).toBe('Monterrey, México')

    expect(
      resolveDefaultLocation({
        perfil: {},
        jobSearchProfile: { perfil: { ciudades_preferidas: ['Guadalajara'] } },
        cvText: 'CDMX, México',
      })
    ).toBe('Guadalajara, México')

    expect(
      resolveDefaultLocation({
        perfil: {},
        jobSearchProfile: {},
        cvText: 'Alejandro Paz\nCDMX, México\nGerente Comercial',
      })
    ).toBe('CDMX, México')

    expect(resolveDefaultLocation({ perfil: {}, jobSearchProfile: {}, cvText: '' })).toBe('México')
  })

  test('isDistantRoleSearch permite roles afines/sinónimos y detecta búsquedas muy lejanas', () => {
    const suggestedRoles = ['Gerente de Logística', 'Gerente de Compras']
    const areas = ['Logística / Supply Chain']
    const cvText = 'Experiencia de 10 años en cadena de suministro, almacenes y compras estratégicas.'

    // Mismo rol o sinónimo de familia (supply chain / procurement)
    expect(isDistantRoleSearch({ query: 'Supply Chain Manager', suggestedRoles, areas, cvText }).isDistant).toBe(false)
    expect(isDistantRoleSearch({ query: 'Director de Abastecimiento', suggestedRoles, areas, cvText }).isDistant).toBe(false)

    // Búsqueda completamente distinta
    const distant = isDistantRoleSearch({ query: 'Chef Pastelero', suggestedRoles, areas, cvText })
    expect(distant.isDistant).toBe(true)
    expect(distant.suggestedRoles).toEqual(['Gerente de Logística', 'Gerente de Compras'])

    // Usuario sin perfil ni CV nunca recibe alerta
    expect(isDistantRoleSearch({ query: 'Chef Pastelero', suggestedRoles: [], areas: [], cvText: '' }).isDistant).toBe(false)
    // Consultas cortas no disparan alerta
    expect(isDistantRoleSearch({ query: 'VP', suggestedRoles, areas, cvText }).isDistant).toBe(false)
  })
})
