import { describe, test, expect } from 'vitest'
import {
  analizarEntregaRespuesta,
  resumirEntregaGlobal,
  formatearDuracion,
} from './speechMetrics'

describe('speechMetrics — análisis local de comunicación oral', () => {
  test('calcula WPM óptimo y 0 muletillas en una respuesta ejecutiva clara', () => {
    const texto = Array(70).fill('resultados').join(' ')
    const res = analizarEntregaRespuesta(texto, 30) // 140 wpm

    expect(res.palabras).toBe(70)
    expect(res.wpm).toBe(140)
    expect(res.estadoRitmo).toBe('optimo')
    expect(res.totalMuletillas).toBe(0)
    expect(res.consejos).toHaveLength(0)
  })

  test('detecta muletillas frecuentes en español LATAM y ritmo acelerado', () => {
    const texto = 'Eh básicamente, o sea, lideré el proyecto, pues digamos que literalmente reduje costos, o sea en 18 por ciento.'
    const res = analizarEntregaRespuesta(texto, 6) // muy rápido

    expect(res.totalMuletillas).toBeGreaterThanOrEqual(5)
    expect(res.muletillas.some((m) => m.termino === 'o sea' && m.count === 2)).toBe(true)
    expect(res.estadoRitmo).toBe('rapido')
    expect(res.consejos.length).toBeGreaterThanOrEqual(2)
  })

  test('formatearDuracion y resumirEntregaGlobal consolidan promedios y top muletillas', () => {
    expect(formatearDuracion(45)).toBe('45s')
    expect(formatearDuracion(125)).toBe('2m 05s')

    const m1 = analizarEntregaRespuesta('Básicamente logré crecer ventas en veinte por ciento este trimestre en México y Colombia.', 10)
    const m2 = analizarEntregaRespuesta('O sea, básicamente coordiné equipos regionales logrando reducir tiempos operativos notablemente.', 10)
    const resumen = resumirEntregaGlobal([m1, m2])

    expect(resumen.respuestasAnalizadas).toBe(2)
    expect(resumen.duracionPromedioSeg).toBe(10)
    expect(resumen.totalMuletillas).toBe(3)
    expect(resumen.topMuletillas[0]).toEqual({ termino: 'básicamente', count: 2 })
  })
})
