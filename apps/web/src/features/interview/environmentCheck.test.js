import { describe, test, expect } from 'vitest'
import { clasificarIluminacion, clasificarRuidoAmbiental } from './environmentCheck'

describe('environmentCheck — clasificación local de iluminación y ruido ($0)', () => {
  test('detecta iluminación baja cuando el rostro está muy oscuro', () => {
    const res = clasificarIluminacion({ brilloCentro: 40, brilloBorde: 60 })
    expect(res.estadoLuz).toBe('oscura')
    expect(res.estado).toBe('mejorar')
  })

  test('detecta contraluz cuando el fondo supera ampliamente el brillo central', () => {
    const res = clasificarIluminacion({ brilloCentro: 95, brilloBorde: 210 })
    expect(res.estadoLuz).toBe('contraluz')
    expect(res.contraluz).toBe(true)
    expect(res.estado).toBe('atencion')
  })

  test('clasifica iluminación equilibrada como óptima', () => {
    const res = clasificarIluminacion({ brilloCentro: 145, brilloBorde: 140 })
    expect(res.estadoLuz).toBe('optima')
    expect(res.estado).toBe('ok')
    expect(res.contraluz).toBe(false)
  })

  test('clasifica ruido ambiental en bajo, moderado y alto', () => {
    expect(clasificarRuidoAmbiental(0.008).estadoRuido).toBe('bajo')
    expect(clasificarRuidoAmbiental(0.045).estadoRuido).toBe('moderado')
    expect(clasificarRuidoAmbiental(0.12).estadoRuido).toBe('alto')
  })
})
