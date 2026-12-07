// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'
import i18n from '../i18n'
import SessionTimeoutModal from '../components/common/SessionTimeoutModal'
import {
  IDLE_TIMEOUT_MS,
  clearSessionActivity,
  dispatchSessionActivity,
  getStorageKeys,
  markSessionActivity,
  resolveIdleTimeoutMs,
  useIdleSessionTimeout,
} from './useIdleSessionTimeout'

function TestTimeoutHarness({
  enabled = true,
  scope = 'app',
  userId = 'user-1',
  timeoutMs = 15 * 60 * 1000,
  warningMs = 60 * 1000,
  onTimeout = vi.fn(),
}) {
  const { isWarning, secondsLeft, continueSession, logoutNow } = useIdleSessionTimeout({
    enabled,
    scope,
    userId,
    timeoutMs,
    warningMs,
    onTimeout,
  })

  return (
    <div>
      <span data-testid="warning-state">{isWarning ? 'open' : 'closed'}</span>
      <span data-testid="seconds-left">{secondsLeft}</span>
      <SessionTimeoutModal
        open={isWarning}
        secondsLeft={secondsLeft}
        totalWarningSeconds={Math.ceil(warningMs / 1000)}
        onContinue={continueSession}
        onLogout={logoutNow}
      />
    </div>
  )
}

describe('useIdleSessionTimeout & SessionTimeoutModal', () => {
  beforeEach(async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-06T12:00:00.000Z'))
    localStorage.clear()
    await i18n.changeLanguage('es')
  })

  afterEach(() => {
    cleanup()
    clearSessionActivity('app')
    clearSessionActivity('admin')
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  test('resolveIdleTimeoutMs aplica 15 min a Admin y RR. HH., y 30 min a Participantes', () => {
    expect(resolveIdleTimeoutMs({ isAdmin: true, isCompanyAdmin: false })).toBe(IDLE_TIMEOUT_MS.admin)
    expect(resolveIdleTimeoutMs({ isAdmin: false, isCompanyAdmin: true })).toBe(IDLE_TIMEOUT_MS.hr)
    expect(resolveIdleTimeoutMs({ isAdmin: false, isCompanyAdmin: false })).toBe(IDLE_TIMEOUT_MS.participant)
    expect(IDLE_TIMEOUT_MS.admin).toBe(15 * 60 * 1000)
    expect(IDLE_TIMEOUT_MS.hr).toBe(15 * 60 * 1000)
    expect(IDLE_TIMEOUT_MS.participant).toBe(30 * 60 * 1000)
  })

  test('muestra la alerta 60s antes, decrementa el conteo y ejecuta onTimeout("idle_timeout") al llegar a 0', () => {
    const onTimeout = vi.fn()
    render(<TestTimeoutHarness onTimeout={onTimeout} timeoutMs={15 * 60 * 1000} />)

    expect(screen.getByTestId('warning-state').textContent).toBe('closed')
    expect(screen.queryByRole('alertdialog')).toBeNull()

    // Avanzar 14 minutos exactos -> entra en ventana de advertencia de 60s
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000)
    })

    expect(screen.getByRole('alertdialog')).not.toBeNull()
    expect(screen.getByText('¿Sigues ahí?')).not.toBeNull()
    expect(screen.getByText(/60 segundos/)).not.toBeNull()

    // Avanzar 30s -> quedan 30s
    act(() => {
      vi.advanceTimersByTime(30 * 1000)
    })
    expect(screen.getByText(/30 segundos/)).not.toBeNull()
    expect(onTimeout).not.toHaveBeenCalled()

    // Avanzar otros 30s -> llega a 0 y dispara cierre automático
    act(() => {
      vi.advanceTimersByTime(30 * 1000)
    })
    expect(onTimeout).toHaveBeenCalledTimes(1)
    expect(onTimeout).toHaveBeenCalledWith('idle_timeout')
  })

  test('movimiento pasivo del mouse NO cierra el modal abierto, pero pulsar "Continuar en la sesión" sí lo cierra y reinicia el reloj', () => {
    const onTimeout = vi.fn()
    render(<TestTimeoutHarness onTimeout={onTimeout} timeoutMs={15 * 60 * 1000} />)

    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000)
    })
    expect(screen.getByRole('alertdialog')).not.toBeNull()

    // Movimiento accidental de mouse no debe ocultar el modal
    act(() => {
      fireEvent.mouseMove(window)
      vi.advanceTimersByTime(5 * 1000)
    })
    expect(screen.getByRole('alertdialog')).not.toBeNull()

    // Clic explícito en Continuar en la sesión
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /Continuar en la sesión/i }))
    })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(screen.getByTestId('warning-state').textContent).toBe('closed')

    // Debe esperar otros 14 minutos completos tras reiniciar
    act(() => {
      vi.advanceTimersByTime(13 * 60 * 1000)
    })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(onTimeout).not.toHaveBeenCalled()
  })

  test('pulsar "Cerrar sesión ahora" dispara onTimeout("manual") y limpia localStorage', () => {
    const onTimeout = vi.fn()
    render(<TestTimeoutHarness scope="admin" userId="adm-1" onTimeout={onTimeout} timeoutMs={15 * 60 * 1000} />)

    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000)
    })
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /Cerrar sesión ahora/i }))
    })

    const { activityKey, ownerKey } = getStorageKeys('admin')
    expect(onTimeout).toHaveBeenCalledTimes(1)
    expect(onTimeout).toHaveBeenCalledWith('manual')
    expect(localStorage.getItem(activityKey)).toBeNull()
    expect(localStorage.getItem(ownerKey)).toBeNull()
  })

  test('si el timestamp en localStorage ya superó el tiempo de inactividad al recargar o reabrir, dispara onTimeout("expired_away") de inmediato', () => {
    const onTimeout = vi.fn()
    const sixteenMinutesAgo = Date.now() - 16 * 60 * 1000
    markSessionActivity('app', 'user-stale', sixteenMinutesAgo)

    render(<TestTimeoutHarness userId="user-stale" onTimeout={onTimeout} timeoutMs={15 * 60 * 1000} />)

    expect(onTimeout).toHaveBeenCalledTimes(1)
    expect(onTimeout).toHaveBeenCalledWith('expired_away')
  })

  test('evento cross-tab storage con timestamp más reciente reinicia el temporizador y cierra la alerta abierta', () => {
    const onTimeout = vi.fn()
    render(<TestTimeoutHarness userId="user-sync" onTimeout={onTimeout} timeoutMs={15 * 60 * 1000} />)

    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000)
    })
    expect(screen.getByRole('alertdialog')).not.toBeNull()

    const newerTs = Date.now()
    const { activityKey } = getStorageKeys('app')
    markSessionActivity('app', 'user-sync', newerTs)
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: activityKey, newValue: String(newerTs) }))
    })

    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(onTimeout).not.toHaveBeenCalled()
  })

  test('dispatchSessionActivity (heartbeat del simulador de voz) mantiene viva la sesión', () => {
    const onTimeout = vi.fn()
    render(<TestTimeoutHarness userId="user-voice" onTimeout={onTimeout} timeoutMs={15 * 60 * 1000} />)

    // A los 10 min despachamos heartbeat de voz
    act(() => {
      vi.advanceTimersByTime(10 * 60 * 1000)
      dispatchSessionActivity()
    })

    // Avanzar otros 10 min (20 min totales desde el inicio, solo 10 min desde el heartbeat)
    act(() => {
      vi.advanceTimersByTime(10 * 60 * 1000)
    })

    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(onTimeout).not.toHaveBeenCalled()
  })
})
