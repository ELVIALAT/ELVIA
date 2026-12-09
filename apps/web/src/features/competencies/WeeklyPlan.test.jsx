// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '../../i18n'

const mockNavigate = vi.fn()
const mockGetWeeklyPlan = vi.fn()
const mockToggleWeeklyCheck = vi.fn()
const mockExitPulseGetStatus = vi.fn()
const mockLocation = { pathname: '/dashboard', search: '' }

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => mockLocation,
  Link: ({ to, children, ...rest }) => <a href={to} {...rest}>{children}</a>,
}))

vi.mock('./api', () => ({
  competenciesApi: {
    getWeeklyPlan: (...args) => mockGetWeeklyPlan(...args),
    toggleWeeklyCheck: (...args) => mockToggleWeeklyCheck(...args),
  },
}))

vi.mock('recharts', async (orig) => {
  const actual = await orig()
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => (
      <div style={{ width: 600, height: 340 }}>{children}</div>
    ),
  }
})

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ loading: false, user: { id: 'u-1' }, session: { access_token: 'tok-1' } }),
}))

vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({
    featuresDesbloqueadas: false,
    isAdmin: false,
    isCompanyAdmin: false,
    perfilCargado: true,
    onboardingPendiente: false,
  }),
}))

vi.mock('../placements/exitPulseApi', () => ({
  exitPulseApi: {
    getStatus: (...args) => mockExitPulseGetStatus(...args),
  },
}))

vi.mock('../../hooks/useTrackEvent', () => ({
  useTrackEvent: () => () => {},
}))

vi.mock('../../components/common/FeatureLocked', () => ({
  default: ({ titulo }) => <div data-testid="feature-locked">{titulo}</div>,
}))

vi.mock('../interview/EntrevistaApp', () => ({
  default: () => <div data-testid="entrevista-app">EntrevistaActiva</div>,
}))

import WeeklyFocusCard from './WeeklyFocusCard'
import CompetencyDetailModal from './CompetencyDetailModal'
import CompetenciesRadarChart from './CompetenciesRadarChart'
import PilarSemana from '../career-project/components/PilarSemana'
import Entrevista from '../../pages/Entrevista'
import ExitPulseReminderModal from '../placements/ExitPulseReminderModal'
import { computeRecommendedWeeklyHours } from './bandUtils'
import { getCompetencyGuides, COMPETENCY_GUIDE_MAP } from './competencyGuides'
import { calcularProgreso, calcularPorPilar } from '../../utils/progresoLaboral'

const SAMPLE_PLAN = {
  weekKey: '2026-W50',
  hasConfiguredSchedule: true,
  totalHoursConfigured: 4,
  completedCount: 0,
  totalCount: 2,
  assessmentId: 'assess-w1',
  slots: [
    {
      slotKey: 'Lun_9am-11am',
      day: 'Lun',
      dayLabel: 'Lun',
      time: '9am-11am',
      category: 'gap_focus',
      competencyId: 'ai_process_transformation',
      guideId: 'guide-ai-readiness',
      title: 'Foco de brecha: Transformación IA',
      actionText: 'Piloto automatizado de 1 proceso semanal.',
      starQuestions: ['¿Qué flujo automatizaste?'],
      mentorPrompt: 'Sparring de Transformación IA',
      route: '/biblioteca?guide=guide-ai-readiness',
      completed: false,
    },
    {
      slotKey: 'Mié_9am-11am',
      day: 'Mié',
      dayLabel: 'Mié',
      time: '9am-11am',
      category: 'job_search',
      competencyId: null,
      guideId: null,
      title: 'Vacantes Objetivo y Pipeline',
      actionText: 'Actualiza 2 postulaciones en tu pipeline.',
      starQuestions: [],
      mentorPrompt: null,
      route: '/jobs',
      completed: false,
    },
  ],
}

const SAMPLE_COMPETENCY = {
  id: 'data_driven_decisions',
  name: 'Decisiones Basadas en Datos',
  shortName: 'Datos KPI',
  category: 'cognitive_human',
  wefRef: 'WEF 2027',
  score: 6.5,
  expected: 8.0,
  gap: -1.5,
  level: 'developing',
  definition: 'Construir hipótesis verificables con métricas limpias.',
  interpretation: 'Tienes base operativa; falta alinear KPIs de negocio.',
  actions30Days: ['Auditar dashboard semanal', 'Definir KPI líder'],
  starQuestions: ['Cuéntame una decisión basada en datos imperfectos.'],
}

describe('Plan Semanal ("Mi Semana"), Checklist de Brechas y Radar Antes/Después', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    localStorage.clear()
    mockLocation.pathname = '/dashboard'
    mockLocation.search = ''
    window.history.replaceState({}, '', '/')
  })

  afterEach(() => {
    cleanup()
  })

  test('WeeklyFocusCard renderiza bloques, marca/revierte checkins y abre /entrevista con prefill STAR', async () => {
    mockGetWeeklyPlan.mockResolvedValue(SAMPLE_PLAN)
    mockToggleWeeklyCheck
      .mockResolvedValueOnce({ completed: true })
      .mockRejectedValueOnce(new Error('Network fail'))

    render(<WeeklyFocusCard />)

    await waitFor(() => {
      expect(screen.getByText('Foco de brecha: Transformación IA')).toBeTruthy()
    })
    expect(screen.getByText('0/2 bloques completados')).toBeTruthy()

    const firstCheckbox = screen.getByRole('checkbox', { name: 'Foco de brecha: Transformación IA' })
    fireEvent.click(firstCheckbox)

    await waitFor(() => {
      expect(mockToggleWeeklyCheck).toHaveBeenCalledWith({
        weekKey: '2026-W50',
        slotKey: 'Lun_9am-11am',
        category: 'gap_focus',
        competencyId: 'ai_process_transformation',
        completed: true,
      })
    })
    expect(screen.getByText('1/2 bloques completados')).toBeTruthy()

    // Error al toggle revierte optimist update
    fireEvent.click(screen.getByRole('checkbox', { name: 'Foco de brecha: Transformación IA' }))
    await waitFor(() => {
      expect(screen.getByText('1/2 bloques completados')).toBeTruthy()
    })

    // Botón Simulador STAR guarda competencyId/assessmentId y navega a /entrevista?competency=...
    fireEvent.click(screen.getByRole('button', { name: /Simulador STAR/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/entrevista?competency=ai_process_transformation&assessment=assess-w1')
    const stored = JSON.parse(sessionStorage.getItem('entrevista_prefill'))
    expect(stored.assessmentId).toBe('assess-w1')
    expect(stored.competencyId).toBe('ai_process_transformation')
  })

  test('CompetencyDetailModal permite marcar acciones, nota de evidencia, estrella STAR, guía 5 min y Mentor IA', async () => {
    const onToggleAction = vi.fn().mockResolvedValue({})
    const onClose = vi.fn()
    const mentorListener = vi.fn()
    window.addEventListener('elvia:open-mentor', mentorListener)

    render(
      <CompetencyDetailModal
        competency={SAMPLE_COMPETENCY}
        assessmentId="assess-w1"
        actionProgress={[
          { competency_id: 'data_driven_decisions', action_key: 'action_0', completed: true, evidence_note: 'KPI listo' },
        ]}
        onToggleAction={onToggleAction}
        bandLabel="Gerencia"
        onClose={onClose}
      />
    )

    const cb0 = screen.getByRole('checkbox', { name: 'Auditar dashboard semanal' })
    expect(cb0.getAttribute('aria-checked')).toBe('true')

    const cb1 = screen.getByRole('checkbox', { name: 'Definir KPI líder' })
    fireEvent.click(cb1)
    await waitFor(() => {
      expect(onToggleAction).toHaveBeenCalledWith(expect.objectContaining({
        assessmentId: 'assess-w1',
        competencyId: 'data_driven_decisions',
        actionKey: 'action_1',
        completed: true,
      }))
    })

    // Nota de evidencia en blur dispara onToggleAction
    const noteInputs = screen.getAllByPlaceholderText(/Evidencia o nota personal breve/i)
    fireEvent.change(noteInputs[1], { target: { value: 'Tablero en Looker' } })
    fireEvent.blur(noteInputs[1])
    await waitFor(() => {
      expect(onToggleAction).toHaveBeenCalledWith(expect.objectContaining({
        actionKey: 'action_1',
        evidenceNote: 'Tablero en Looker',
      }))
    })

    // Hito STAR + Mentor IA + Guía 5 min
    expect(screen.getByRole('checkbox', { name: /Completar práctica STAR/i })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Leer micro-guía/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/biblioteca?guide=guide-data-decisions')

    fireEvent.click(screen.getByRole('button', { name: /Sparring con Mentor IA/i }))
    expect(mentorListener).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalled()

    window.removeEventListener('elvia:open-mentor', mentorListener)
  })

  test('CompetenciesRadarChart muestra comparativa Antes vs Después (toggle y badge Δ)', () => {
    render(
      <CompetenciesRadarChart
        scores={[
          { id: 'c1', shortName: 'Analítico', name: 'Analítico', score: 8.2, expected: 8.0, gap: 0.2, fitPct: 100, level: 'strength' },
        ]}
        previousScores={[{ id: 'c1', score: 6.7 }]}
        onSelectCompetency={vi.fn()}
      />
    )

    const toggle = screen.getByRole('button', { name: /Comparar con evaluación inicial/i })
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(/Δ\+1\.5/)).toBeTruthy()

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByText(/Δ\+1\.5/)).toBeNull()
  })

  test('getCompetencyGuides entrega 6 micro-guías bilingües y cubre todo COMPETENCY_GUIDE_MAP', () => {
    const esGuides = getCompetencyGuides('es')
    const enGuides = getCompetencyGuides('en')
    expect(esGuides).toHaveLength(6)
    expect(enGuides).toHaveLength(6)

    const ids = new Set(esGuides.map((g) => g.id))
    expect(enGuides.map((g) => g.id)).toEqual(esGuides.map((g) => g.id))
    for (const guideId of Object.values(COMPETENCY_GUIDE_MAP)) {
      expect(ids.has(guideId)).toBe(true)
    }
    for (const g of esGuides) {
      expect(g.categoria).toBe('Competencias')
      expect(g.secciones.length).toBeGreaterThanOrEqual(4)
    }
  })

  test('PilarSemana deriva días desde bloques y embebe Mi Semana con brechas de Competencias 2.0', async () => {
    mockGetWeeklyPlan.mockResolvedValue(SAMPLE_PLAN)

    render(
      <PilarSemana
        data={{ bloques: { 'Lun_9am-11am': true, 'Mié_9am-11am': true } }}
        onChange={vi.fn()}
        onSave={vi.fn()}
      />
    )

    expect(screen.getByText('4h')).toBeTruthy()
    expect(screen.getAllByText('Lun').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('Mié').length).toBeGreaterThanOrEqual(2)
    await waitFor(() => {
      expect(screen.getByText('Foco de brecha: Transformación IA')).toBeTruthy()
    })
    expect(screen.queryByText(/Editar horario semanal/i)).toBeNull()
  })

  test('Entrevista mantiene FeatureLocked sin prefill y desbloquea práctica STAR desde Competencias 2.0', () => {
    render(<Entrevista />)
    expect(screen.getByTestId('feature-locked')).toBeTruthy()
    cleanup()

    sessionStorage.setItem('entrevista_prefill', JSON.stringify({
      competencyId: 'ai_process_transformation',
      assessmentId: 'assess-w1',
    }))
    render(<Entrevista />)
    expect(screen.getByTestId('entrevista-app')).toBeTruthy()
  })

  test('computeRecommendedWeeklyHours ajusta horas de cierre de brechas vs búsqueda según las brechas', () => {
    const balanced = computeRecommendedWeeklyHours([
      { gap: 0.4 },
      { gap: 0.1 },
    ])
    expect(balanced).toEqual({ totalHours: 16, gapHours: 2, searchHours: 14, gapCount: 0, priorityGapCount: 0 })

    const moderate = computeRecommendedWeeklyHours([
      { gap: -1.8 },
      { gap: -0.9 },
      { gap: -0.5 },
    ])
    expect(moderate).toEqual({ totalHours: 16, gapHours: 6, searchHours: 10, gapCount: 3, priorityGapCount: 1 })
  })

  test('ExitPulseReminderModal se muestra solo desde el día 7 en usuarios B2B sin respuesta y respeta snooze', async () => {
    mockExitPulseGetStatus.mockResolvedValueOnce({ eligible: true, submitted: false, daysActive: 3, companyName: 'Acme' })
    render(<ExitPulseReminderModal />)
    await waitFor(() => expect(mockExitPulseGetStatus).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('dialog')).toBeNull()
    cleanup()

    mockExitPulseGetStatus.mockResolvedValueOnce({ eligible: true, submitted: false, daysActive: 8, companyName: 'Acme' })
    render(<ExitPulseReminderModal />)
    await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: /Responder Indicador ELVIA/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/pulso-empresa')
  })

  test('Sprint 1 UX: 1 bloque en semana alcanza 100%, Entrevista sobrevive F5 vía query param y ExitPulse se silencia en rutas de foco', async () => {
    // 1. No trampa 95%: 1 bloque otorga 20/20 pts del pilar semana y 10/10 en total
    const perfilCompleto = { nombre1: 'Ana', pais: 'México', telefono1: '5512345678', salario_esperado: '60000' }
    const jp1Bloque = {
      perfil: { nivel_educativo: 'Maestría', anios_experiencia: '6-10', top5empresas: ['Acme'] },
      autoconocimiento: { hard_skills: ['SQL', 'Python'], competencias_v2: { completed_at: '2026-12-08T00:00:00Z' } },
      semana: { bloques: { 'Lun_9am-11am': true } },
      finanzas: { optOut: true },
      oferta: {
        oferta_valor: 'Oferta de valor suficientemente larga para validación.',
        ikigai_amas: 'a'.repeat(55),
        ikigai_bueno: 'b'.repeat(55),
        ikigai_necesita: 'c'.repeat(55),
        ikigai_pagar: 'd'.repeat(55),
      },
      optimizer: { cv_generado: true },
    }
    expect(calcularPorPilar(jp1Bloque, perfilCompleto).semana).toBe(100)
    expect(calcularProgreso(jp1Bloque, perfilCompleto)).toBe(100)

    // 2. Resiliencia F5 en /entrevista cuando sessionStorage ya fue limpiado
    window.history.replaceState({}, '', '/entrevista?competency=data_literacy&assessment=assess-1')
    render(<Entrevista />)
    expect(screen.getByTestId('entrevista-app')).toBeTruthy()
    cleanup()

    // 3. ExitPulseReminderModal se suprime en flujos profundos como /entrevista
    mockLocation.pathname = '/entrevista'
    mockExitPulseGetStatus.mockResolvedValueOnce({ eligible: true, submitted: false, daysActive: 9, companyName: 'Acme' })
    render(<ExitPulseReminderModal />)
    expect(mockExitPulseGetStatus).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
