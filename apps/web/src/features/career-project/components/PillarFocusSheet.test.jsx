// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '../../../i18n'
import { PILARES } from '../constants'
import DashboardResumen from './DashboardResumen'
import GerenteHero from './GerenteHero'
import OnboardingVideoModal, { getIntroSeenKey } from './OnboardingVideoModal'
import PillarFocusSheet from './PillarFocusSheet'
import PilarSemana from './PilarSemana'
import EditorDiagnosticoFinanciero from '../../finance/components/EditorDiagnosticoFinanciero'

vi.mock('../../competencies/api', () => ({
  competenciesApi: {
    getWeeklyPlan: vi.fn(),
    toggleWeeklyCheck: vi.fn(),
  },
}))

vi.mock('../../../hooks/useWeeklyPlan', () => ({
  useWeeklyPlan: () => ({
    plan: null,
    loading: false,
    error: null,
    refresh: vi.fn(),
    toggleTask: vi.fn(),
  }),
}))

describe('Sprint 2 — Hub Calma Ejecutiva, GerenteHero, Video Guía y PillarFocusSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
  })

  test('DashboardResumen renderiza las 6 tarjetas limpias sin verde neón y abre descripción al tocar "?" sin navegar', () => {
    const onSelect = vi.fn()
    const { container } = render(
      <MemoryRouter>
        <DashboardResumen
          data={{}}
          perfil={{ nombre1: 'Ana', apellido1: 'López', pais: 'México' }}
          pct={10}
          onSelect={onSelect}
          activePilar="perfil"
          sheetOpen={false}
        />
      </MemoryRouter>
    )

    const cards = container.querySelectorAll('[data-pilar]')
    expect(cards).toHaveLength(6)
    expect(container.innerHTML).not.toMatch(/bg-emerald-|text-emerald-|border-emerald-/)
    expect(container.textContent).not.toContain('NaN%')
    expect(screen.getByText(/Siguiente paso/)).toBeTruthy()
    expect(screen.getAllByText('Continuar')).toHaveLength(2)
    expect(screen.getAllByText('Comenzar')).toHaveLength(10)

    // Tocar "?" revela la descripción y no dispara onSelect
    const helpBtn = container.querySelector('[data-help-toggle="autoconocimiento"]')
    expect(helpBtn.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(helpBtn)
    expect(helpBtn.getAttribute('aria-pressed')).toBe('true')
    expect(onSelect).not.toHaveBeenCalled()

    // Clic directo sobre la tarjeta sí abre el pilar
    fireEvent.click(cards[1])
    expect(onSelect).toHaveBeenCalledWith('autoconocimiento')
  })

  test('GerenteHero muestra 4 indicadores estratégicos relevantes y ancla del Video Guía bajo Infografía Ejecutiva', () => {
    const onOpenVideoGuide = vi.fn()
    const { container } = render(
      <GerenteHero
        pct={50}
        porPilar={{ perfil: 100, autoconocimiento: 100, recursos: 0, semana: 100, oferta: 0, documentos: 0 }}
        data={{
          autoconocimiento: { competencias_v2: { overall_fit_pct: 86 } },
          semana: { bloques: { 'Lun_7am-9am': true, 'Mar_7am-9am': true } },
          finanzas: { optOut: true },
        }}
        perfil={{ pais: 'México' }}
        onOpenVideoGuide={onOpenVideoGuide}
        handleClickGenerarInfografia={vi.fn()}
        generandoPdf={false}
      />
    )

    expect(container.textContent).toContain('3 de 6 completos')
    expect(container.textContent).toContain('86%')
    expect(container.textContent).toContain('Privado')
    expect(container.textContent).toContain('4 h/sem')
    expect(container.textContent).not.toContain('NaN%')

    const anchor = screen.getByTestId('video-guide-anchor')
    fireEvent.click(anchor)
    expect(onOpenVideoGuide).toHaveBeenCalledTimes(1)
  })

  test('OnboardingVideoModal cambia de escena y persiste "No volver a mostrar al entrar"', () => {
    const onClose = vi.fn()
    render(<OnboardingVideoModal open userId="user-qa-1" onClose={onClose} />)

    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText(/Escena 1 de 4/)).toBeTruthy()

    fireEvent.click(screen.getByText(/2\. Foco por paso/))
    expect(screen.getByText(/Escena 2 de 4/)).toBeTruthy()

    const checkbox = screen.getByRole('checkbox')
    fireEvent.click(checkbox)
    expect(localStorage.getItem(getIntroSeenKey('user-qa-1'))).toBe('1')

    fireEvent.click(screen.getByText('Empezar ahora'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('PillarFocusSheet abre como dialog, soporta Escape y confirma si hay cambios sin guardar', () => {
    const onClose = vi.fn()
    const onNavigate = vi.fn()
    const onSaveAndContinue = vi.fn()

    const { rerender } = render(
      <PillarFocusSheet
        open
        pilar={PILARES[1]}
        pilarIndex={1}
        totalPilares={PILARES.length}
        pctPilar={40}
        prevPilar={PILARES[0]}
        nextPilar={PILARES[2]}
        subStepInfo={{ current: 2, total: 3, label: 'Competencias' }}
        saving={false}
        saved={false}
        hasUnsavedChanges={false}
        onClose={onClose}
        onNavigate={onNavigate}
        onSaveAndContinue={onSaveAndContinue}
      >
        <div>Contenido enfocado</div>
      </PillarFocusSheet>
    )

    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByText(/Paso 2 de 3 · Competencias/)).toBeTruthy()
    expect(screen.getByText('Contenido enfocado')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)

    rerender(
      <PillarFocusSheet
        open
        pilar={PILARES[1]}
        pilarIndex={1}
        totalPilares={PILARES.length}
        pctPilar={40}
        prevPilar={PILARES[0]}
        nextPilar={PILARES[2]}
        hasUnsavedChanges
        onClose={onClose}
        onNavigate={onNavigate}
        onSaveAndContinue={onSaveAndContinue}
      >
        <div>Editando</div>
      </PillarFocusSheet>
    )

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert')).toBeTruthy()

    fireEvent.click(screen.getByText('Salir al tablero'))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  test('PillarFocusSheet navega Anterior y Guardar y continuar en el footer fijo', () => {
    const onNavigate = vi.fn()
    const onSaveAndContinue = vi.fn()

    render(
      <PillarFocusSheet
        open
        pilar={PILARES[1]}
        pilarIndex={1}
        totalPilares={PILARES.length}
        pctPilar={100}
        prevPilar={PILARES[0]}
        nextPilar={PILARES[2]}
        onClose={vi.fn()}
        onNavigate={onNavigate}
        onSaveAndContinue={onSaveAndContinue}
      >
        <div>Body</div>
      </PillarFocusSheet>
    )

    fireEvent.click(screen.getByText('Anterior'))
    expect(onNavigate).toHaveBeenCalledWith('perfil')

    fireEvent.click(screen.getByText('Guardar y continuar'))
    expect(onSaveAndContinue).toHaveBeenCalledWith('recursos')
  })

  test('EditorDiagnosticoFinanciero divide en 3 micro-pasos cuando stepped=true', () => {
    const onSubStepChange = vi.fn()
    render(
      <EditorDiagnosticoFinanciero
        value={{}}
        pais="México"
        onChange={vi.fn()}
        onSave={vi.fn()}
        mode="autoconocimiento"
        stepped
        onSubStepChange={onSubStepChange}
      />
    )

    expect(screen.getByText('1. Privacidad y colchón')).toBeTruthy()
    expect(screen.getByText('2. Ingresos y gastos')).toBeTruthy()
    expect(screen.getByText('3. Análisis y guardado')).toBeTruthy()
    expect(onSubStepChange).toHaveBeenCalledWith({
      current: 1,
      total: 3,
      label: 'Privacidad y colchón',
    })

    fireEvent.click(screen.getByText('Continuar a Ingresos y gastos'))
    expect(onSubStepChange).toHaveBeenCalledWith({
      current: 2,
      total: 3,
      label: 'Ingresos y gastos',
    })
  })

  test('PilarSemana incluye tarjetas verticales móviles para días activos', () => {
    render(
      <PilarSemana
        data={{ dias: ['Lun'], bloques: { 'Lun_7am-9am': true } }}
        onChange={vi.fn()}
        onSave={vi.fn()}
        justSaved={false}
        hideEmbeddedWeeklyPlan
      />
    )

    const mobileCards = screen.getByTestId('schedule-mobile-cards')
    expect(mobileCards).toBeTruthy()
    expect(mobileCards.textContent).toContain('7am-9am')
    expect(mobileCards.textContent).toContain('2h')
  })
})
