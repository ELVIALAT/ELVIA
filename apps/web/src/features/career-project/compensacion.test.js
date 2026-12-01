import { describe, test, expect } from 'vitest'
import {
  calcularCompensacion,
  mergeCompensacionData,
  normalizarPrestacionesDetalle,
} from './compensacion'

describe('compensacion — motor compartido PanelCompensacion + ReporteCompensacion', () => {
  test('calcula exactamente Salario Anualizado Total para México con Aguinaldo por defecto (30 días) y Vacaciones (12 días)', () => {
    const res = calcularCompensacion({
      pais_prestaciones: 'México',
      moneda: 'MXN',
      salario_monto: '110,000',
      prestaciones: ['IMSS', 'Aguinaldo'],
      prestaciones_detalle: {}, // usuario dejó los defaults sin editar manualmente
      expectativa_salarial_monto: '130,000',
      expectativa_prestaciones: 'Prestaciones similares',
    })

    expect(res.salarioMensual).toBe(110000)
    expect(res.aguinaldoCalc).toBe(110000)
    expect(res.totalAnual).toBe(1430000)
    expect(res.totalAnualTexto).toBe('MXN 1,430,000')
    expect(res.expectativaMensualTexto).toBe('MXN 130,000')
    expect(res.expectativaPrestaciones).toBe('Prestaciones similares')
    expect(res.prestacionesItems.map((p) => p.label)).toEqual([
      'Días de vacaciones',
      'IMSS',
      'Aguinaldo',
    ])
    expect(res.prestacionesItems[0].value).toBe('12 días al año')
    expect(res.prestacionesItems[2].value).toContain('30 días')
  })

  test('multiplica Fondo de ahorro mensual × 12 solo cuando la prestación está marcada', () => {
    const activo = calcularCompensacion({
      pais_prestaciones: 'México',
      moneda: 'MXN',
      salario_monto: '100,000',
      prestaciones: ['Fondo de ahorro'],
      fondo_ahorro_monto: '3,000',
    })
    expect(activo.totalAnual).toBe(100000 * 12 + 3000 * 12)

    const desmarcado = calcularCompensacion({
      pais_prestaciones: 'México',
      moneda: 'MXN',
      salario_monto: '100,000',
      prestaciones: [],
      fondo_ahorro_monto: '3,000',
    })
    expect(desmarcado.totalAnual).toBe(100000 * 12)
  })

  test('anualiza correctamente Bono fijo según frecuencia (Trimestral × 4) y Variable mensual (× 12)', () => {
    const res = calcularCompensacion({
      pais_prestaciones: 'México',
      moneda: 'MXN',
      salario_monto: '80,000',
      bono_activo: true,
      bono_tipo: 'Bono',
      bono_frecuencia: 'Trimestral',
      bono_esquema: 'Valor',
      bono_monto: '25,000',
      bonos_extra: [
        { tipo: 'Variable mensual', variable_monto: '10,000' },
      ],
    })

    // 25,000 * 4 = 100,000 + 10,000 * 12 = 120,000 -> 220,000 bonos anuales
    expect(res.bonosAnual).toBe(220000)
    expect(res.totalAnual).toBe(80000 * 12 + 220000)
    expect(res.bonosDescripciones[0]).toContain('Trimestral')
    expect(res.bonosDescripciones[0]).toContain('MXN 100,000/año')
    expect(res.bonosDescripciones[1]).toContain('Variable mensual')
    expect(res.bonosDescripciones[1]).toContain('MXN 10,000 / mes')
  })

  test('mergeCompensacionData unifica columnas de profiles con job_search_profile y preserva la moneda propia de Gastos', () => {
    const merged = mergeCompensacionData(
      {
        pais: 'Estados Unidos',
        pais_prestaciones: 'México',
        prestaciones: ['IMSS', 'Aguinaldo'],
        prestaciones_detalle: {},
        prestaciones_otros: 'Seguro dental familiar',
        bono_activo: true,
        bono_tipo: 'Variable mensual',
        variable_monto: '15,000',
      },
      {
        perfil: {
          salario_monto: '110,000',
          moneda: 'MXN',
          expectativa_salarial_monto: '130,000',
          expectativa_prestaciones: 'Prestaciones superiores',
        },
        recursos: {
          moneda: 'USD',
          recursos: [{ id: 'net', nombre: 'Internet', costo: 40, tengo: true }],
        },
      },
    )

    expect(merged.perfil.prestaciones).toEqual(['IMSS', 'Aguinaldo'])
    expect(merged.perfil.prestaciones_detalle['Aguinaldo']).toBe('30')
    expect(merged.perfil.prestaciones_detalle['Días de vacaciones']).toBe('12')
    expect(merged.perfil.prestaciones_otros).toBe('Seguro dental familiar')
    expect(merged.perfil.expectativa_salarial_monto).toBe('130,000')
    expect(merged.recursos.moneda).toBe('USD')
  })

  test('normalizarPrestacionesDetalle respeta valores personalizados del usuario', () => {
    const norm = normalizarPrestacionesDetalle('México', ['Aguinaldo', 'Prima vacacional'], {
      'Días de vacaciones': '20',
      Aguinaldo: '45',
    })
    expect(norm['Días de vacaciones']).toBe('20')
    expect(norm['Aguinaldo']).toBe('45')
    expect(norm['Prima vacacional']).toBe('25')
  })
})
