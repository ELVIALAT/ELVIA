import { describe, test, expect } from 'vitest'
import { deduplicarHabilidades, agruparHabilidadesHarvard } from './skillsGrouping'

describe('skillsGrouping — formato Harvard ATS-Friendly', () => {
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

  test('agrupa > 8 habilidades en categorías ejecutivas limpias', () => {
    const { groups } = agruparHabilidadesHarvard([
      'Inteligencia Artificial, Machine Learning e Ingeniería de Prompts',
      'Plataformas Low-Code / No-Code',
      'Gestión de presupuestos',
      'Estrategia Go-to-Market y venta consultiva',
      'Gestión de P&L',
      'Liderazgo de equipos',
      'Empatía y escucha activa',
      'Atracción de Talento',
      'Marca Empleadora',
      'Gestión de Proyectos',
      'Gestión de proyectos (Agile, Scrum)',
    ])
    expect(groups).not.toBeNull()
    expect(groups.length).toBeGreaterThanOrEqual(2)
    expect(groups.some((g) => g.label.includes('Tecnología'))).toBe(true)
    expect(groups.some((g) => g.label.includes('Estrategia'))).toBe(true)
    expect(groups.some((g) => g.label.includes('Liderazgo'))).toBe(true)
  })

  test('mantiene plano cuando son <= 8 habilidades', () => {
    const { flat, groups } = agruparHabilidadesHarvard(['Python', 'SQL', 'Liderazgo'])
    expect(groups).toBeNull()
    expect(flat).toEqual(['Python', 'SQL', 'Liderazgo'])
  })
})
