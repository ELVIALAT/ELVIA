import { describe, test, expect } from 'vitest'
import { deduplicarHabilidades, prepararHabilidadesColumnas } from './skillsGrouping'

describe('skillsGrouping — Top 12 en 2 columnas Harvard', () => {
  test('deduplica exactos y omite genéricos contenidos en otro más específico', () => {
    const out = deduplicarHabilidades([
      'Gestión de proyectos (Agile, Scrum, Kanban, PRINCE2)',
      'Gestión de Proyectos',
      'Liderazgo de equipos',
      'liderazgo de equipos',
    ])
    expect(out).toEqual([
      'Gestión de proyectos (Agile, Scrum, Kanban, PRINCE2)',
      'Liderazgo de equipos',
    ])
  })

  test('prioriza hasta 12 competencias más relevantes y las divide en 2 columnas balanceadas', () => {
    const { columns, selected, omittedCount } = prepararHabilidadesColumnas([
      'Inteligencia Artificial e Ingeniería de Prompts',
      'Plataformas Low-Code / No-Code',
      'Optimización de procesos',
      'Gestión de presupuestos',
      'Gestión de proyectos (Agile, Scrum)',
      'Estrategia Go-to-Market',
      'Aprendizaje continuo y curiosidad',
      'Empatía y escucha activa',
      'Negociación',
      'Liderazgo de equipos',
      'Gestión de stakeholders',
      'Gestión del tiempo',
      'Transformación Organizacional',
      'Búsqueda Ejecutiva (Executive Search)',
      'Estrategia Comercial',
      'Gestión de P&L',
    ], 12)
    expect(selected).toHaveLength(12)
    expect(omittedCount).toBe(4)
    expect(columns).toHaveLength(2)
    expect(columns[0]).toHaveLength(6)
    expect(columns[1]).toHaveLength(6)
    // Habilidades de alto impacto presentes; genéricas desplazadas
    expect(selected).toContain('Gestión de P&L')
    expect(selected).not.toContain('Aprendizaje continuo y curiosidad')
  })

  test('con <= 4 habilidades usa una sola columna', () => {
    const { columns, omittedCount } = prepararHabilidadesColumnas(['Python', 'SQL', 'Liderazgo'])
    expect(columns).toHaveLength(1)
    expect(omittedCount).toBe(0)
  })
})
