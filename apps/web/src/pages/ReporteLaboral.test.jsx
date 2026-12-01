import { describe, test, expect, vi } from 'vitest'

vi.mock('../services/authService', () => ({
  supabase: {},
}))

import { mapearRitmoSemanal } from './ReporteLaboral'

describe('ReporteLaboral — mapearRitmoSemanal', () => {
  test('ilumina correctamente las llaves reales de PilarSemana (Lun..Dom con acentos y sin acentos)', () => {
    const grid = mapearRitmoSemanal({
      'Lun_9am-11am': true,
      'Mié_1pm-3pm': true,
      'Vie_7am-9am': true,
      'Vie_5pm-7pm': true,
      'Sáb_11am-1pm': true,
      'Dom_3pm-5pm': false,
    })

    expect(grid).toHaveLength(7)
    // Lunes mañana
    expect(grid[0]).toEqual({ short: 'L', am: true, pm: false })
    // Martes vacío
    expect(grid[1]).toEqual({ short: 'M', am: false, pm: false })
    // Miércoles tarde
    expect(grid[2]).toEqual({ short: 'X', am: false, pm: true })
    // Viernes mañana y tarde
    expect(grid[4]).toEqual({ short: 'V', am: true, pm: true })
    // Sábado mañana
    expect(grid[5]).toEqual({ short: 'S', am: true, pm: false })
    // Domingo false -> inactivo
    expect(grid[6]).toEqual({ short: 'D', am: false, pm: false })
  })

  test('mantiene compatibilidad con llaves legacy lunes_am / miercoles_pm', () => {
    const grid = mapearRitmoSemanal({
      lunes_am: true,
      miercoles_pm: true,
    })
    expect(grid[0]).toEqual({ short: 'L', am: true, pm: false })
    expect(grid[2]).toEqual({ short: 'X', am: false, pm: true })
  })
})
