import { describe, test, expect } from 'vitest'
import {
  normalizeFinanzas,
  calcularResumenFinanciero,
  crearMesDesdeBase,
  calcularEvolucionMensual,
  toLegacyRecursos,
  formatYearMonth,
} from './calculos'

describe('features/finance/calculos — motor financiero ELVIA', () => {
  test('calcula P&L, runway normal, runway austeridad, semáforo y capital invertible seguro', () => {
    const fin = normalizeFinanzas({
      moneda: 'MXN',
      liquidacionNeta: 300000,
      ahorrosLiquidos: 60000, // colchón total = 360,000
      mesesReservaEmprendimiento: 6,
      ingresos: [{ id: 'hogar', nombre: 'Pareja', monto: 10000 }],
      gastosFijos: [{ id: 'vivienda', nombre: 'Renta', monto: 30000 }],
      gastosVariables: [{ id: 'ocio', nombre: 'Ocio', monto: 15000 }],
      gastosBusqueda: [
        { id: 'li', nombre: 'LinkedIn', monto: 5000, activo: true },
        { id: 'inactivo', nombre: 'Otro', monto: 9999, activo: false },
      ],
    })

    const r = calcularResumenFinanciero(fin)
    expect(r.colchonTotal).toBe(360000)
    expect(r.totalIngresos).toBe(10000)
    expect(r.totalFijos).toBe(30000)
    expect(r.totalVariables).toBe(15000)
    expect(r.totalBusqueda).toBe(5000)
    expect(r.totalEgresosNormal).toBe(50000)
    expect(r.totalEgresosAusteridad).toBe(35000)
    expect(r.deficitNormal).toBe(40000) // 50k - 10k
    expect(r.deficitAusteridad).toBe(25000) // 35k - 10k
    expect(r.runwayNormalMeses).toBe(9.0) // 360k / 40k
    expect(r.runwayAusteridadMeses).toBe(14.4) // 360k / 25k
    expect(r.mesesExtraAusteridad).toBe(5.4)
    expect(r.semaforo).toBe('solido')
    // Reserva = 6 * 30,000 = 180,000 → Capital invertible seguro = 360,000 - 180,000 = 180,000
    expect(r.reservaSeguridad).toBe(180000)
    expect(r.capitalInvertibleSeguro).toBe(180000)
  })

  test('flujo positivo (ingresos >= egresos) no consume liquidación y marca semáforo positivo', () => {
    const fin = normalizeFinanzas({
      moneda: 'USD',
      liquidacionNeta: 20000,
      ingresos: [{ id: 'f', nombre: 'Freelance', monto: 5000 }],
      gastosFijos: [{ id: 'r', nombre: 'Renta', monto: 3000 }],
      gastosVariables: [{ id: 'o', nombre: 'Ocio', monto: 1000 }],
      gastosBusqueda: [],
    })
    const r = calcularResumenFinanciero(fin)
    expect(r.flujoPositivoNormal).toBe(true)
    expect(r.runwayNormalMeses).toBeNull()
    expect(r.semaforo).toBe('positivo')
    expect(r.balanceMensual).toBe(1000)
  })

  test('alerta cuando runway < 3 meses y capital invertible nunca es negativo', () => {
    const fin = normalizeFinanzas({
      liquidacionNeta: 40000,
      gastosFijos: [{ id: 'r', nombre: 'Renta', monto: 25000 }],
      gastosVariables: [],
      gastosBusqueda: [],
    })
    const r = calcularResumenFinanciero(fin)
    expect(r.runwayNormalMeses).toBe(1.6)
    expect(r.semaforo).toBe('alerta')
    expect(r.capitalInvertibleSeguro).toBe(0)
  })

  test('migra recursos legacy excluyendo optima/b2cOnly y genera toLegacyRecursos sincronizado', () => {
    const fin = normalizeFinanzas(null, {
      moneda: 'COP',
      recursos: [
        { id: '2', nombre: 'Internet', costo: 150000, tengo: true },
        { id: 'optima', nombre: 'Suscripción', costo: 999, tengo: true, b2cOnly: true },
      ],
    }, 'Colombia')
    expect(fin.moneda).toBe('COP')
    expect(fin.gastosBusqueda).toHaveLength(1)
    expect(fin.gastosBusqueda[0]).toMatchObject({ nombre: 'Internet', monto: 150000, activo: true })

    const legacy = toLegacyRecursos(fin)
    expect(legacy.moneda).toBe('COP')
    expect(legacy.recursos[0]).toMatchObject({ nombre: 'Internet', costo: 150000, tengo: true })
  })

  test('seguimiento mensual calcula variación vs presupuesto y saldo restante acumulado', () => {
    const base = normalizeFinanzas({
      liquidacionNeta: 100000,
      gastosFijos: [{ id: 'r', nombre: 'Renta', monto: 20000 }],
      gastosVariables: [{ id: 'o', nombre: 'Ocio', monto: 5000 }],
      gastosBusqueda: [],
      meses: {
        '2026-12': {
          ingresos: [{ id: 'i1', nombre: 'Freelance', monto: 5000 }],
          gastosFijos: [{ id: 'r', nombre: 'Renta', monto: 20000 }],
          gastosVariables: [{ id: 'o', nombre: 'Ocio', monto: 10000 }],
          gastosBusqueda: [],
        },
        '2027-01': {
          ingresos: [],
          gastosFijos: [{ id: 'r', nombre: 'Renta', monto: 20000 }],
          gastosVariables: [{ id: 'o', nombre: 'Ocio', monto: 0 }],
          gastosBusqueda: [],
        },
      },
    })
    const ev = calcularEvolucionMensual(base)
    expect(ev.historial).toHaveLength(2)
    expect(ev.historial[0]).toMatchObject({ ym: '2026-12', balance: -25000, saldoRestante: 75000, variacionVsPresupuesto: 5000 })
    expect(ev.historial[1]).toMatchObject({ ym: '2027-01', balance: -20000, saldoRestante: 55000, variacionVsPresupuesto: -5000 })
    expect(ev.saldoRestanteActual).toBe(55000)
    expect(ev.runwayActualizadoMeses).toBe(2.2) // 55,000 / 25,000

    const pref = crearMesDesdeBase(base)
    expect(pref.gastosFijos[0].monto).toBe(20000)
    expect(formatYearMonth('2026-12')).toBe('Dic 2026')
  })
})
