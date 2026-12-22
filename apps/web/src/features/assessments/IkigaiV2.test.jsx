// @vitest-environment jsdom
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import i18n from '../../i18n'

const { mockGetLatestIkigai, mockGetIkigaiQuestions, mockSubmitIkigai } = vi.hoisted(() => ({
  mockGetLatestIkigai: vi.fn(),
  mockGetIkigaiQuestions: vi.fn(),
  mockSubmitIkigai: vi.fn(),
}))

vi.mock('./api', () => ({
  assessmentsApi: {
    getLatestIkigai: (...args) => mockGetLatestIkigai(...args),
    getIkigaiQuestions: (...args) => mockGetIkigaiQuestions(...args),
    submitIkigai: (...args) => mockSubmitIkigai(...args),
  },
}))

vi.mock('../career-project/api', () => ({
  careerProjectApi: {
    getAccessToken: vi.fn(async () => 'fake-token'),
  },
}))

vi.mock('../../components/common/HelpBadge', () => ({
  default: () => null,
}))

import IkigaiVennDiagram from './IkigaiVennDiagram'
import IkigaiWizard from './IkigaiWizard'
import PilarOfertaDeValor from '../career-project/components/PilarOfertaDeValor'

const SAMPLE_INSTRUMENT = {
  instrumentVersion: 'ikigai_maxdiff_v2_2027',
  locale: 'es',
  totalScreens: 2,
  blocks: [
    { id: 'love', order: 1, title: 'Lo que amas' },
    { id: 'good', order: 2, title: 'En lo que destacas' },
  ],
  screens: [
    {
      id: 'love_1',
      index: 1,
      pillar: 'love',
      blockOrder: 1,
      blockTitle: 'Lo que amas',
      prompt: '¿Qué actividad te da más energía?',
      options: [
        { id: 'love_1_a', label: 'Diseñar estrategias de crecimiento', cluster: 'business' },
        { id: 'love_1_b', label: 'Mentorear equipos y líderes', cluster: 'human' },
        { id: 'love_1_c', label: 'Automatizar flujos con IA', cluster: 'ai_data' },
        { id: 'love_1_d', label: 'Lanzar un negocio nuevo', cluster: 'business' },
      ],
    },
    {
      id: 'good_1',
      index: 2,
      pillar: 'good',
      blockOrder: 2,
      blockTitle: 'En lo que destacas',
      prompt: '¿Para qué talento te buscan primero?',
      options: [
        { id: 'good_1_a', label: 'Mediar conversaciones tensas', cluster: 'human' },
        { id: 'good_1_b', label: 'Estructurar diagnósticos con datos', cluster: 'ai_data' },
        { id: 'good_1_c', label: 'Detectar palancas de impacto', cluster: 'business' },
        { id: 'good_1_d', label: 'Traducir IA a lenguaje directivo', cluster: 'ai_data' },
      ],
    },
  ],
}

const SAMPLE_ASSESSMENT = {
  id: 'ikigai-1',
  archetype: 'ai_catalyst',
  archetypeMeta: {
    id: 'ai_catalyst',
    name: 'Catalizador de IA y Negocio',
    tagline: 'Unes fluidez tecnológica y analítica con retorno financiero real.',
    superpower: 'Traducir datos en ahorro e ingresos.',
    watchout: 'Asegurar acompañamiento humano al equipo.',
  },
  pillarScores: { love: 84, good: 88, need: 79, paid: 81, ikigaiIndex: 83 },
  intersections: { passion: 86, mission: 82, profession: 85, vocation: 80 },
  talentStack: {
    crossReferencedWithCompetencies: true,
    clusters: [
      { id: 'ai_data', label: 'IA, Datos y Pensamiento Analítico', shortLabel: 'IA y Datos', score: 88 },
      { id: 'business', label: 'Visión de Negocio y Ejecución', shortLabel: 'Negocio', score: 78 },
      { id: 'human', label: 'Liderazgo Humano y Colaboración', shortLabel: 'Humano', score: 70 },
    ],
  },
  executiveInsight: 'Tu perfil combina fluidez tecnológica con criterio financiero.',
  quadrantDrafts: {
    ikigai_amas: 'Me energiza construir sistemas inteligentes y simplificar procesos complejos junto a equipos multidisciplinarios orientados a resultados.',
    ikigai_bueno: 'Destaco convirtiendo datos dispersos en diagnósticos accionables y decisiones claras que reducen costos operativos medibles.',
    ikigai_necesita: 'Quiero ayudar a organizaciones a cerrar la brecha entre experimentar con IA y generar productividad sostenible con enfoque humano.',
    ikigai_pagar: 'Las empresas valoran pagar por mi mezcla escasa de automatización práctica, lectura financiera y liderazgo claro de proyectos.',
  },
  triggerQuestions: {
    ikigai_amas: '¿Qué proyecto te hizo perder la noción del tiempo?',
    ikigai_bueno: '¿Qué logro te reconocen con mayor frecuencia?',
    ikigai_necesita: '¿Qué fallo de tu industria quieres ayudar a resolver?',
    ikigai_pagar: '¿Qué combinación escasa justifica tu siguiente paquete salarial?',
  },
  careerRoutes: [
    { type: 'corporate', affinityPct: 86, title: 'Liderazgo Corporativo', rationale: 'Alto ajuste.' },
    { type: 'consulting', affinityPct: 78, title: 'Consultoría Especializada', rationale: 'Demanda alta.' },
    { type: 'entrepreneurship', affinityPct: 64, title: 'Negocio Propio', rationale: 'Escalable.' },
  ],
}

describe('Ikigai 2.0 Frontend Components', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    i18n.changeLanguage('es')
  })

  afterEach(() => {
    cleanup()
  })

  test('IkigaiVennDiagram renderiza los 4 círculos, 4 intersecciones y modo forPdf en SVG puro', () => {
    const { container } = render(
      <IkigaiVennDiagram
        pillarScores={SAMPLE_ASSESSMENT.pillarScores}
        intersections={SAMPLE_ASSESSMENT.intersections}
        forPdf
      />
    )
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg.getAttribute('role')).toBe('img')
    expect(svg.getAttribute('viewBox')).toBe('0 0 440 420')
    expect(svg.textContent).toContain('Lo que amas')
    expect(svg.textContent).toContain('En lo que')
    expect(svg.textContent).toContain('destacas')
    expect(svg.textContent).toContain('El mundo')
    expect(svg.textContent).toContain('necesita')
    expect(svg.textContent).toContain('Por lo que te pagan')
    expect(svg.textContent).toContain('84%')
    expect(svg.textContent).toContain('83%')
    expect(svg.textContent).toContain('Pasión')
    expect(svg.textContent).toContain('Misión')
    expect(svg.textContent).toContain('Profesión')
    expect(svg.textContent).toContain('Vocación')
  })

  test('IkigaiWizard muestra contador explícito, evita marcar misma opción como Más y Menos y envía al finalizar', async () => {
    const onSubmit = vi.fn(async () => true)
    render(
      <IkigaiWizard
        instrument={SAMPLE_INSTRUMENT}
        userId="u-1"
        onSubmit={onSubmit}
      />
    )

    expect(screen.getByTestId('ikigai-wizard-counter').textContent).toContain('1 / 2')

    const optA = screen.getByTestId('ikigai-option-love_1_a')
    const optB = screen.getByTestId('ikigai-option-love_1_b')

    // Marcar Más en A y luego Menos en A cambia el rol sin duplicar
    const mostBtnA = optA.querySelectorAll('button')[0]
    const leastBtnA = optA.querySelectorAll('button')[1]
    fireEvent.click(mostBtnA)
    expect(mostBtnA.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(leastBtnA)
    expect(leastBtnA.getAttribute('aria-pressed')).toBe('true')
    expect(mostBtnA.getAttribute('aria-pressed')).toBe('false')

    // Completar pantalla 1 con Más en B y Menos en A
    const mostBtnB = optB.querySelectorAll('button')[0]
    fireEvent.click(mostBtnB)

    fireEvent.click(screen.getByText('Siguiente'))
    expect(screen.getByTestId('ikigai-wizard-counter').textContent).toContain('2 / 2')

    const opt2A = screen.getByTestId('ikigai-option-good_1_a')
    const opt2C = screen.getByTestId('ikigai-option-good_1_c')
    fireEvent.click(opt2A.querySelectorAll('button')[0])
    fireEvent.click(opt2C.querySelectorAll('button')[1])

    fireEvent.click(screen.getByText('Calcular mi Ikigai'))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })
    expect(onSubmit.mock.calls[0][0].answers).toEqual([
      { screenId: 'love_1', mostOptionId: 'love_1_b', leastOptionId: 'love_1_a' },
      { screenId: 'good_1', mostOptionId: 'good_1_a', leastOptionId: 'good_1_c' },
    ])
  })

  test('PilarOfertaDeValor integra Ikigai 2.0, aplica borrador en las 4 cajas editables y muestra preguntas detonadoras', async () => {
    mockGetLatestIkigai.mockResolvedValueOnce({ assessment: SAMPLE_ASSESSMENT })
    const onChange = vi.fn()
    const onSave = vi.fn()

    const { rerender } = render(
      <MemoryRouter>
        <PilarOfertaDeValor
          data={{}}
          onChange={onChange}
          onSave={onSave}
          contexto={{ hard_skills: ['SQL'], soft_skills: [], niveles_cargo: ['Gerente'], areas: ['Operaciones'] }}
          userId="u-1"
        />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Catalizador de IA y Negocio')).toBeTruthy()
    })
    expect(screen.getByText('Cruzado con Competencias 2.0')).toBeTruthy()

    // Aplicar borrador a las 4 reflexiones
    fireEvent.click(screen.getByText('Usar esta propuesta y editar con mis palabras'))
    expect(onChange).toHaveBeenCalledTimes(1)
    const updatedPayload = onChange.mock.calls[0][0]
    expect(updatedPayload.ikigai_amas).toContain('Me energiza construir sistemas inteligentes')
    expect(updatedPayload.ikigai_pagar).toContain('automatización práctica')

    // Re-renderizar con datos aplicados + ikigai_v2 summary para verificar preguntas detonadoras en cada cuadrante
    rerender(
      <MemoryRouter>
        <PilarOfertaDeValor
          data={{
            ...updatedPayload,
            ikigai_v2: {
              trigger_questions: SAMPLE_ASSESSMENT.triggerQuestions,
            },
          }}
          onChange={onChange}
          onSave={onSave}
          contexto={{ hard_skills: ['SQL'], soft_skills: [], niveles_cargo: ['Gerente'], areas: ['Operaciones'] }}
          userId="u-1"
        />
      </MemoryRouter>
    )

    expect(screen.getByText('¿Qué proyecto te hizo perder la noción del tiempo?')).toBeTruthy()
    expect(screen.getByText('Generar borrador con ELVIA')).toBeTruthy()
  })
})
