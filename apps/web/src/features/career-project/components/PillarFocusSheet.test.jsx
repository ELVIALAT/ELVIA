// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '../../../i18n'
import { PILARES } from '../constants'
import DashboardResumen from './DashboardResumen'
import PillarFocusSheet from './PillarFocusSheet'
import PilarSemana from './PilarSemana'
import EditorDiagnosticoFinanciero from '../../finance/components/EditorDiagnosticoFinanciero'

vi.mock('../../../hooks/useWeeklyPlan', () => ({
  useWeeklyPlan: () => ({
    plan: null,
    loading: false,
    error: null,
    refresh: vi.fn(),
    toggleTask: vi.fn(),
  }),
}))

describe('Sprint 2 — Hub 6 cajas y PillarFocusSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  test('DashboardResumen renderiza las 6 cajas en orden y destaca el siguiente paso recomendado', () => {
    const onSelect = vi.fn()
    const { container } = render(
      <MemoryRouter>
        <DashboardResumen
          data={{}}
          perfil={{ nombre1: 'Ana', apellido1: 'López', pais: 'México' }}
          pct={0}
          onSelect={onSelect}
          activePilar="perfil"
          sheetOpen={false}
        />
      </MemoryRouter>
    )

    const cards = container.querySelectorAll('button[data-pilar]')
    expect(cards).toHaveLength(6)
    expect(container.textContent).not.toContain('NaN%')
    expect(screen.getByText('Siguiente paso')).toBeTruthy()
    expect(screen.getAllByText('Continuar')).toHaveLength(1)
    expect(screen.getAllByText('Comenzar')).toHaveLength(5)

    fireEvent.click(cards[1])
    expect(onSelect).toHaveBeenCalledWith('autoconocimiento')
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

    // Escape sin cambios sucios cierra directo
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)

    // Con cambios sin guardar, Escape muestra confirmación antes de descartar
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
    expect(screen.getByText('Salir al tablero')).toBeTruthy()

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
    expect(screen.getByText('3. Runway y guardado')).toBeTruthy()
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
