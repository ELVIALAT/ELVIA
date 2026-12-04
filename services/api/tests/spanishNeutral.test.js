const { sanitizeVoseo, appendNeutralSpanishSystem } = require('../src/platform/ai/shared/spanishNeutral')

describe('spanishNeutral — estandarización a español neutro ("tú")', () => {
  test('reemplaza voseo rioplatense ("Contás", "necesitás", "podés", "tenés") conservando mayúsculas', () => {
    const input = 'Tienes 49 licencias. Contás con un total de 50 cupos. Si necesitás ampliar este número, podés compartir el listado y tenés soporte.'
    expect(sanitizeVoseo(input)).toBe(
      'Tienes 49 licencias. Cuentas con un total de 50 cupos. Si necesitas ampliar este número, puedes compartir el listado y tienes soporte.'
    )
  })

  test('reemplaza imperativos con voseo y "para vos / con vos" sin alterar palabras estándar agudas', () => {
    const input = 'Mirá el panel, ingresá los datos para vos y estás listo; además tendrás más claridad en inglés.'
    expect(sanitizeVoseo(input)).toBe(
      'Mira el panel, ingresa los datos para ti y estás listo; además tendrás más claridad en inglés.'
    )
  })

  test('appendNeutralSpanishSystem agrega la regla en string y en bloques sin duplicar', () => {
    const once = appendNeutralSpanishSystem('Eres ELVIA.')
    expect(once).toContain('QUEDA ESTRICTAMENTE PROHIBIDO usar voseo')
    expect(appendNeutralSpanishSystem(once)).toBe(once)

    const arr = appendNeutralSpanishSystem([{ type: 'text', text: 'Base' }])
    expect(arr).toHaveLength(2)
  })
})
