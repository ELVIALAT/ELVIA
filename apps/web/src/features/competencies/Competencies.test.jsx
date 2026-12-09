// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '../../i18n'

const mockNavigate = vi.fn()
const mockGetLatest = vi.fn()
const mockGetInstrument = vi.fn()
const mockSubmit = vi.fn()

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ id: 'rep-1' }),
}))

vi.mock('./api', () => ({
  competenciesApi: {
    getLatest: (...args) => mockGetLatest(...args),
    getInstrument: (...args) => mockGetInstrument(...args),
    submit: (...args) => mockSubmit(...args),
  },
}))

vi.mock('../../services/authService', () => ({
  supabase: {},
}))

vi.mock('../career-project/api', () => ({
  careerProjectApi: {
    getReporteLaboral: vi.fn(),
  },
}))

// Mock ligero para Recharts ResponsiveContainer en jsdom (evita warnings de tamaño 0)
vi.mock('recharts', async (orig) => {
  const actual = await orig()
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => (
      <div style={{ width: 600, height: 340 }}>{children}</div>
    ),
  }
})

import { inferBandFromRoleLevels, resolveAssessmentBands } from './bandUtils'
import { calcularProgreso, calcularPorPilar } from '../../utils/progresoLaboral'
import CompetenciesSection from './CompetenciesSection'
import ReporteLaboral from '../../pages/ReporteLaboral'
import { careerProjectApi } from '../career-project/api'

const SAMPLE_ASSESSMENT = {
  id: 'assess-100',
  band: 'manager',
  bandMeta: { label: 'Gerencia', shortLabel: 'Gerencia' },
  overallFitPct: 86,
  humanCognitiveAvg: 8.2,
  aiDataAvg: 7.4,
  verifiedPowerSkills: ['Pensamiento sistémico', 'Mentoría y desarrollo de talento', 'Negociación'],
  executiveSummary: 'Tu perfil muestra alta solidez gerencial.',
  strengthsNarrative: 'Destacas en pensamiento sistémico.',
  plan30Days: [
    { week: 1, focus: 'Transformación con IA', action: 'Piloto ROI con human-in-the-loop.' },
    { week: 2, focus: 'Datos', action: 'Auditar fuente única de KPIs.' },
    { week: 3, focus: 'Talento', action: 'Coaching de decisiones a jefaturas.' },
    { week: 4, focus: 'Entrevista', action: 'Practicar preguntas STAR.' },
  ],
  scores: [
    {
      id: 'strategic_systems_thinking',
      name: 'Pensamiento Sistémico y Visión de Negocio',
      shortName: 'Pensamiento Sistémico',
      category: 'cognitive_human',
      wefRef: 'WEF 2027 Core · Systems Thinking',
      score: 8.6,
      expected: 8.0,
      gap: 0.6,
      fitPct: 100,
      level: 'strength',
      definition: 'Anticipar efectos de segundo orden.',
      interpretation: 'Por encima del estándar gerencial.',
      actions30Days: ['Acción 1', 'Acción 2', 'Acción 3'],
      starQuestions: [
        'Describe una decisión de margen vs volumen.',
        'Cuéntame cómo rediseñaste la estrategia trimestral.',
        'Relata un proyecto detenido por bajo retorno sistémico.',
      ],
    },
    {
      id: 'ai_process_transformation',
      name: 'Transformación de Procesos con IA y Automatización',
      shortName: 'Transformación con IA',
      category: 'ai_data',
      wefRef: 'WEF 2027 Ch. 3-5 · AI Integration',
      score: 6.4,
      expected: 7.5,
      gap: -1.1,
      fitPct: 85,
      level: 'developing',
      definition: 'Rediseñar flujos gerenciales con ROI.',
      interpretation: 'Oportunidad clara en gobernanza de pilotos IA.',
      actions30Days: ['Piloto IA 1', 'Piloto IA 2', 'Piloto IA 3'],
      starQuestions: [
        '¿Cómo evaluaste el ROI de una automatización con IA?',
        '¿Cómo gestionaste resistencia del equipo ante automatización?',
        '¿Qué controles de calidad exigiste?',
      ],
    },
  ],
}

describe('Competencias 2.0 — Bandas, Progreso y UI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
  })

  afterEach(() => {
    cleanup()
  })

  test('inferBandFromRoleLevels mapea todos los NIVELES_CARGO correctamente', () => {
    expect(inferBandFromRoleLevels(['Analista'])).toBe('ic')
    expect(inferBandFromRoleLevels(['Asistente'])).toBe('ic')
    expect(inferBandFromRoleLevels(['Asesor externo'])).toBe('ic')
    expect(inferBandFromRoleLevels(['Coordinador'])).toBe('supervisor')
    expect(inferBandFromRoleLevels(['Jefe'])).toBe('supervisor')
    expect(inferBandFromRoleLevels(['Gerente'])).toBe('manager')
    expect(inferBandFromRoleLevels(['Director'])).toBe('director')
    expect(inferBandFromRoleLevels(['C-Level'])).toBe('director')
    expect(inferBandFromRoleLevels(['Coordinador', 'Gerente'])).toBe('manager')

    const jump = resolveAssessmentBands({ nivel_cargo_actual: 'Jefe', niveles_cargo: ['Gerente'] })
    expect(jump.hasExplicitCurrent).toBe(true)
    expect(jump.currentBand).toBe('supervisor')
    expect(jump.targetBand).toBe('manager')
    expect(jump.isGrowthJump).toBe(true)
  })

  test('calcularProgreso y calcularPorPilar otorgan 7 pts por competencias_v2.completed_at y mantienen compatibilidad legacy', () => {
    const withCompV2 = {
      autoconocimiento: {
        hard_skills: ['SQL', 'Python'],
        soft_skills: [],
        competencias_v2: { completed_at: '2026-12-08T22:00:00Z' },
      },
    }
    expect(calcularPorPilar(withCompV2, {}).autoconocimiento).toBe(100)
    expect(calcularProgreso(withCompV2, {})).toBe(15)

    const legacy = {
      autoconocimiento: {
        hard_skills: ['SQL', 'Python'],
        soft_skills: ['Negociación', 'Liderazgo de equipos'],
      },
    }
    expect(calcularPorPilar(legacy, {}).autoconocimiento).toBe(100)
  })

  test('CompetenciesSection alterna Tabla | Gráfico de Radar, abre Modal STAR y conecta con /entrevista', async () => {
    mockGetLatest.mockResolvedValue({
      assessment: SAMPLE_ASSESSMENT,
      history: [{ id: 'assess-100' }],
    })

    render(
      <CompetenciesSection
        data={{ hard_skills: ['SQL', 'Python'], soft_skills: SAMPLE_ASSESSMENT.verifiedPowerSkills }}
        perfilData={{ niveles_cargo: ['Gerente'], cargo_objetivo: 'Gerente de Operaciones' }}
        userId="u-1"
      />
    )

    await waitFor(() => {
      expect(screen.getByText('86%')).toBeTruthy()
    })

    // Verifica que aparece en vista Tabla por defecto
    expect(screen.getAllByText('Pensamiento Sistémico y Visión de Negocio').length).toBeGreaterThan(0)

    // Alternar a Gráfico de Radar
    fireEvent.click(screen.getByRole('tab', { name: /Gráfico de Radar|Radar Chart/i }))
    await waitFor(() => {
      expect(screen.getByTestId('competencies-radar-wrapper')).toBeTruthy()
    })

    // Regresar a Tabla y abrir modal Detalles de la segunda competencia
    fireEvent.click(screen.getByRole('tab', { name: /Tabla|Table/i }))
    const detailBtns = screen.getAllByRole('button', { name: /Detalles|Details/i })
    fireEvent.click(detailBtns[1])

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeTruthy()
    })
    expect(screen.getByText('¿Cómo evaluaste el ROI de una automatización con IA?')).toBeTruthy()

    // Clic en "Practicar en Simulador de Entrevistas" escribe entrevista_prefill y navega a /entrevista
    fireEvent.click(screen.getByRole('button', { name: /Practicar en Simulador de Entrevistas|Practice in Interview Simulator/i }))

    const prefillRaw = sessionStorage.getItem('entrevista_prefill')
    expect(prefillRaw).toBeTruthy()
    const prefill = JSON.parse(prefillRaw)
    expect(prefill.cargo).toBe('Gerente de Operaciones')
    expect(prefill.descripcion).toContain('Transformación de Procesos con IA y Automatización')
    expect(prefill.descripcion).toContain('¿Cómo evaluaste el ROI de una automatización con IA?')
    expect(mockNavigate).toHaveBeenCalledWith(expect.stringContaining('/entrevista?competency=ai_process_transformation'))
  })

  test('CompetenciesSection muestra anuncio contextual nivel actual -> objetivo y acordeón metodológico', async () => {
    mockGetLatest.mockResolvedValue({ assessment: null, history: [] })

    render(
      <CompetenciesSection
        data={{ hard_skills: ['SQL', 'Python'], soft_skills: [] }}
        perfilData={{ nivel_cargo_actual: 'Jefe', niveles_cargo: ['Gerente'], cargo_objetivo: 'Gerente de Operaciones' }}
        userId="u-1"
      />
    )

    await waitFor(() => {
      expect(screen.getByText(/Evaluación en tu nivel actual \(Supervisión y Jefatura\) \+ brechas hacia Gerencia/i)).toBeTruthy()
    })

    // Abrir acordeón metodológico
    const methBtn = screen.getByRole('button', { name: /Metodología y sustento científico/i })
    fireEvent.click(methBtn)
    expect(screen.getByText(/World Economic Forum Future of Jobs Report 2027/i)).toBeTruthy()
  })

  test('ReporteLaboral renderiza la sección Competencias 2.0 cuando existe autoconocimiento.competencias_v2', async () => {
    careerProjectApi.getReporteLaboral.mockResolvedValue({
      data: {
        contenido: JSON.stringify({
          nombreCandidato: 'Carlos Méndez',
          perfil: { cargo_objetivo: 'Gerente de Operaciones', niveles_cargo: ['Gerente'] },
          autoconocimiento: {
            hard_skills: ['KPIs y métricas de negocio', 'Optimización de procesos'],
            soft_skills: ['Pensamiento sistémico', 'Negociación'],
            competencias_v2: {
              band: 'manager',
              overall_fit_pct: 86,
              human_cognitive_avg: 8.2,
              ai_data_avg: 7.4,
              completed_at: '2026-12-08T22:00:00Z',
              scores: [
                { id: 'strategic_systems_thinking', score: 8.6, expected: 8.0, gap: 0.6 },
                { id: 'ai_process_transformation', score: 6.4, expected: 7.5, gap: -1.1 },
              ],
            },
          },
          oferta: {},
          recursos: {},
          semana: {},
        }),
      },
      error: null,
    })

    render(<ReporteLaboral />)

    await waitFor(() => {
      expect(screen.getByText(/Competencias 2\.0 · Perfil Objetivo/i)).toBeTruthy()
    })
    expect(screen.getByText('86%')).toBeTruthy()
    expect(screen.getByText('Pensamiento Sistémico y Visión de Negocio')).toBeTruthy()
    expect(screen.getByText('Transformación de Procesos con IA y Automatización')).toBeTruthy()
  })
})
