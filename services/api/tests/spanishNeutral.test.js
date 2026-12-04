const { sanitizeVoseo, appendNeutralSpanishSystem } = require('../src/platform/ai/shared/spanishNeutral')
const { TASKS, resolve } = require('../src/platform/ai/policy')

describe('spanishNeutral — estandarización a español neutro ("tú")', () => {
  test('reemplaza voseo rioplatense ("Contás", "necesitás", "podés", "tenés") conservando mayúsculas', () => {
    const input = 'Tienes 49 licencias. Contás con un total de 50 cupos. Si necesitás ampliar este número, podés compartir el listado y tenés soporte.'
    expect(sanitizeVoseo(input)).toBe(
      'Tienes 49 licencias. Cuentas con un total de 50 cupos. Si necesitas ampliar este número, puedes compartir el listado y tienes soporte.'
    )
  })

  test('reemplaza imperativos con voseo y "para vos / con vos / en vos" sin alterar palabras estándar agudas', () => {
    const input = 'Mirá el panel, ingresá los datos para vos, confía en vos y hablá con vos; estás listo y además tendrás más claridad en inglés.'
    expect(sanitizeVoseo(input)).toBe(
      'Mira el panel, ingresa los datos para ti, confía en ti y habla contigo; estás listo y además tendrás más claridad en inglés.'
    )
  })

  test('NO altera pretérito indefinido de 1.ª persona ("Elegí", "subí", "compartí") ni siglas VOS ni inglés/JSON', () => {
    const firstPersonCv = 'Elegí Ingeniería Industrial y subí las ventas 30%. Compartí mi experiencia con equipos regionales.'
    expect(sanitizeVoseo(firstPersonCv)).toBe(firstPersonCv)

    const acronymAndEnglish = '{"kpi":"VOS","summary":"Designed scalable APIs for VOS telemetry and led cross-functional teams."}'
    expect(sanitizeVoseo(acronymAndEnglish)).toBe(acronymAndEnglish)
  })

  test('appendNeutralSpanishSystem agrega la regla en string y en bloques sin duplicar', () => {
    const once = appendNeutralSpanishSystem('Eres ELVIA.')
    expect(once).toContain('QUEDA ESTRICTAMENTE PROHIBIDO usar voseo')
    expect(appendNeutralSpanishSystem(once)).toBe(once)

    const arr = appendNeutralSpanishSystem([{ type: 'text', text: 'Base' }])
    expect(arr).toHaveLength(2)
    expect(appendNeutralSpanishSystem(arr)).toBe(arr)
  })

  test('policy activa neutralSpanish únicamente en asistentes conversacionales y NO en extracción/CV', () => {
    expect(resolve(TASKS.HR_ASSISTANT).neutralSpanish).toBe(true)
    expect(resolve(TASKS.MENTOR_CHAT).neutralSpanish).toBe(true)
    expect(resolve(TASKS.CV_OPTIMIZE).neutralSpanish).toBe(false)
    expect(resolve(TASKS.CV_EXTRACT_PROFILE).neutralSpanish).toBe(false)
    expect(resolve(TASKS.LINKEDIN_EXTRAER).neutralSpanish).toBe(false)
  })
})
