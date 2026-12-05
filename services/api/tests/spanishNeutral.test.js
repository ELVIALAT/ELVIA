const {
  sanitizeVoseo,
  appendNeutralSpanishSystem,
  appendNeutralEnglishSystem,
  NEUTRAL_ENGLISH_RULE,
} = require('../src/platform/ai/shared/spanishNeutral')
const { TASKS, resolve } = require('../src/platform/ai/policy')
const { getAiContext, runWithAiContext, setAiLocale } = require('../src/platform/ai/context')
const aiContextMiddleware = require('../src/middleware/aiContext')
const tts = require('../src/modules/interview/interview.tts')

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

  test('reemplaza formas adicionales de voseo/vosotros sin tocar pretérito -í ni agudas -ás/-és', () => {
    const input = 'Creés que avanzás bien; aseguráte no, asegurate y optimizá el CV como queréis. Yo construí y resumí mis logros; además estás con más interés.'
    expect(sanitizeVoseo(input)).toBe(
      'Crees que avanzas bien; aseguráte no, asegúrate y optimiza el CV como quieren. Yo construí y resumí mis logros; además estás con más interés.'
    )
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

describe('neutralEnglish & request-scoped locale routing', () => {
  test('appendNeutralEnglishSystem agrega NEUTRAL_ENGLISH_RULE en string, bloques y system vacío sin duplicar', () => {
    const once = appendNeutralEnglishSystem('You are ELVIA.')
    expect(once).toContain('STRICT LANGUAGE RULE (NEUTRAL INTERNATIONAL ENGLISH)')
    expect(appendNeutralEnglishSystem(once)).toBe(once)

    const arr = appendNeutralEnglishSystem([{ type: 'text', text: 'Base' }])
    expect(arr).toHaveLength(2)
    expect(arr[1].text).toContain('STRICT LANGUAGE RULE (NEUTRAL INTERNATIONAL ENGLISH)')
    expect(appendNeutralEnglishSystem(arr)).toBe(arr)

    expect(appendNeutralEnglishSystem(undefined)).toBe(NEUTRAL_ENGLISH_RULE.trim())
  })

  test('context.js inicializa locale en "es" y aiContext middleware lee X-ELVIA-Locale o body.locale', () => {
    const defaultLocale = runWithAiContext(() => getAiContext().locale)
    expect(defaultLocale).toBe('es')

    const explicit = runWithAiContext(() => {
      setAiLocale('en-US')
      return getAiContext().locale
    })
    expect(explicit).toBe('en')

    let seenHeaderLocale
    aiContextMiddleware({ headers: { 'x-elvia-locale': 'en' }, body: {} }, {}, () => {
      seenHeaderLocale = getAiContext().locale
    })
    expect(seenHeaderLocale).toBe('en')

    let seenBodyLocale
    aiContextMiddleware({ headers: {}, body: { locale: 'en' } }, {}, () => {
      seenBodyLocale = getAiContext().locale
    })
    expect(seenBodyLocale).toBe('en')
  })

  test('complete() respeta aiContext en vs es y omite tareas solo-extracción en inglés salvo petición explícita', async () => {
    const claudeMock = jest.fn(async () => ({ text: 'Podés revisar tus logros.', usage: null }))
    const deepseekMock = jest.fn(async () => ({ text: 'Contás con buenas métricas.', usage: null }))

    await new Promise((resolveDone, rejectDone) => {
      jest.isolateModules(async () => {
        try {
          jest.doMock('../src/platform/ai/providers/claude', () => ({ name: 'claude', call: claudeMock, isReady: () => true }))
          jest.doMock('../src/platform/ai/providers/deepseek', () => ({ name: 'deepseek', call: deepseekMock, isReady: () => true }))
          jest.doMock('../src/platform/ai/cost/ledger', () => ({ recordCost: jest.fn() }))

          const { complete } = require('../src/platform/ai/complete')
          const { runWithAiContext: runIsolated, setAiLocale: setIsolatedLocale } = require('../src/platform/ai/context')

          // 1) En locale 'en', MENTOR_CHAT añade regla en inglés, omite regla español y NO corre sanitizeVoseo
          const enReply = await runIsolated(async () => {
            setIsolatedLocale('en')
            return complete({
              task: TASKS.MENTOR_CHAT,
              system: 'Eres ELVIA.',
              messages: [{ role: 'user', content: 'Hello' }],
            })
          })
          expect(deepseekMock).toHaveBeenCalledTimes(1)
          const enSystem = deepseekMock.mock.calls[0][0].system
          expect(enSystem).toContain('STRICT LANGUAGE RULE (NEUTRAL INTERNATIONAL ENGLISH)')
          expect(enSystem).not.toContain('REGLA ESTRICTA DE IDIOMA (ESPAÑOL NEUTRO)')
          expect(enReply).toBe('Contás con buenas métricas.')

          // 2) En locale 'en', INTERVIEW_PREGUNTAS (sin system previo) recibe system en inglés
          await runIsolated(async () => {
            setIsolatedLocale('en')
            return complete({
              task: TASKS.INTERVIEW_PREGUNTAS,
              messages: [{ role: 'user', content: 'Generate questions' }],
            })
          })
          expect(claudeMock.mock.calls[0][0].system).toContain('STRICT LANGUAGE RULE (NEUTRAL INTERNATIONAL ENGLISH)')

          // 3) En locale 'en', CV_EXTRACT_PROFILE (solo extracción) NO inyecta regla inglés automáticamente
          await runIsolated(async () => {
            setIsolatedLocale('en')
            return complete({
              task: TASKS.CV_EXTRACT_PROFILE,
              system: 'Extract JSON profile',
              messages: [{ role: 'user', content: 'CV...' }],
            })
          })
          expect(claudeMock.mock.calls[1][0].system).toBe('Extract JSON profile')

          // 4) Si se pasa locale: 'en' explícito en extracción, sí se aplica
          await runIsolated(async () => {
            return complete({
              task: TASKS.CV_EXTRACT_PROFILE,
              system: 'Extract JSON profile',
              messages: [{ role: 'user', content: 'CV...' }],
              locale: 'en',
            })
          })
          expect(claudeMock.mock.calls[2][0].system).toContain('STRICT LANGUAGE RULE (NEUTRAL INTERNATIONAL ENGLISH)')

          // 5) En locale 'es' (default), MENTOR_CHAT aplica español neutro y sanitiza voseo
          const esReply = await runIsolated(async () => {
            setIsolatedLocale('es')
            return complete({
              task: TASKS.MENTOR_CHAT,
              system: 'Eres ELVIA.',
              messages: [{ role: 'user', content: 'Hola' }],
            })
          })
          expect(deepseekMock.mock.calls[1][0].system).toContain('REGLA ESTRICTA DE IDIOMA (ESPAÑOL NEUTRO)')
          expect(esReply).toBe('Cuentas con buenas métricas.')

          resolveDone()
        } catch (err) {
          rejectDone(err)
        }
      })
    })
  })
})

describe('interview.tts — selección de voz Google Chirp 3 HD bilingüe (es/en)', () => {
  const originalFetch = global.fetch

  afterEach(() => {
    global.fetch = originalFetch
    delete process.env.GOOGLE_TTS_API_KEY
    delete process.env.GOOGLE_TTS_VOICE
    delete process.env.GOOGLE_TTS_VOICE_EN
  })

  test('resolveGoogleVoice mapea a en-US-Chirp3-HD-* cuando locale es "en" y mantiene es-US-Chirp3-HD-* en "es"', () => {
    expect(tts.resolveGoogleVoice('nova', 'en')).toEqual({
      name: 'en-US-Chirp3-HD-Aoede',
      languageCode: 'en-US',
    })
    expect(tts.resolveGoogleVoice('shimmer', 'en')).toEqual({
      name: 'en-US-Chirp3-HD-Leda',
      languageCode: 'en-US',
    })
    expect(tts.resolveGoogleVoice('alloy', 'en')).toEqual({
      name: 'en-US-Chirp3-HD-Kore',
      languageCode: 'en-US',
    })
    expect(tts.resolveGoogleVoice('nova', 'es')).toEqual({
      name: 'es-US-Chirp3-HD-Aoede',
      languageCode: 'es-US',
    })
  })

  test('synthesize usa en-US-Chirp3-HD-Leda en Google TTS cuando locale es "en"', async () => {
    process.env.GOOGLE_TTS_API_KEY = 'AIza-test-key'
    const mp3Mock = Buffer.from('ID3-en-audio')
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ audioContent: mp3Mock.toString('base64') }),
    }))

    const out = await tts.synthesize('Tell me about your leadership impact.', 'shimmer', 'en')
    expect(out.toString()).toBe('ID3-en-audio')
    const [, init] = global.fetch.mock.calls[0]
    const body = JSON.parse(init.body)
    expect(body.voice).toEqual({ languageCode: 'en-US', name: 'en-US-Chirp3-HD-Leda' })
  })
})

describe('CV explicit locale override & interview environment enum normalization', () => {
  test('explicit locale en complete() y optimizeCV("es") prevalece sobre X-ELVIA-Locale="en"', async () => {
    const claudeMock = jest.fn(async () => ({ text: 'Resumen profesional optimizado.', usage: null }))
    const completeSpy = jest.fn(async (opts) => opts.task === TASKS.CV_CORREGIR_PROYECTO
      ? '{"objetivoLaboral":"Lead Operations"}'
      : '<CV>Texto del CV</CV>')

    await new Promise((resolveDone, rejectDone) => {
      jest.isolateModules(async () => {
        try {
          jest.doMock('../src/platform/ai/providers/claude', () => ({ name: 'claude', call: claudeMock, isReady: () => true }))
          jest.doMock('../src/platform/ai/providers/deepseek', () => ({ name: 'deepseek', call: jest.fn(), isReady: () => true }))
          jest.doMock('../src/platform/ai/cost/ledger', () => ({ recordCost: jest.fn() }))

          const { complete } = require('../src/platform/ai/complete')
          const { runWithAiContext: runIso, setAiLocale: setIso } = require('../src/platform/ai/context')

          await runIso(async () => {
            setIso('en')
            return complete({
              task: TASKS.CV_OPTIMIZE,
              system: 'Optimiza este CV al formato Harvard.',
              messages: [{ role: 'user', content: 'CV...' }],
              locale: 'es',
            })
          })
          expect(claudeMock.mock.calls[0][0].system).not.toContain('STRICT LANGUAGE RULE (NEUTRAL INTERNATIONAL ENGLISH)')
          resolveDone()
        } catch (err) {
          rejectDone(err)
        }
      })
    })

    await new Promise((resolveDone, rejectDone) => {
      jest.isolateModules(async () => {
        try {
          jest.doMock('../src/platform/ai/complete', () => ({ complete: completeSpy }))
          jest.doMock('../src/platform/ai/shared/parsers', () => ({
            parsearRespuestaOptimize: (t) => ({ cvOptimizado: t, cambios: [], recommendations: [] }),
            parsearRespuestaMatch: jest.fn(),
          }))
          const { runWithAiContext: runIso, setAiLocale: setIso } = require('../src/platform/ai/context')
          const { optimizeCV, corregirProyectoLaboral } = require('../src/platform/ai/tasks/cv')

          await runIso(async () => {
            setIso('en')
            await optimizeCV('Senior Finance Manager', 'es', {})
            await corregirProyectoLaboral({ objetivoLaboral: 'Lead Operations' })
          })
          expect(completeSpy.mock.calls[0][0].locale).toBe('es')
          expect(completeSpy.mock.calls[1][0].locale).toBe('en')
          expect(completeSpy.mock.calls[1][0].messages[0].content).toContain('neutral international corporate English')
          resolveDone()
        } catch (err) {
          rejectDone(err)
        }
      })
    })
  })

  test('analizarEntornoEntrevista normaliza enums traducidos al inglés a tokens canónicos esperados por la UI', async () => {
    const mockJson = JSON.stringify({
      estado_general: 'Excellent',
      resumen: 'Clean background and clear lighting.',
      items: [
        { categoria: 'Lighting', estado: 'Good', sugerencia: 'Balanced key light.' },
        { categoria: 'Background', estado: 'Improve', sugerencia: 'Remove visible cables.' },
        { categoria: 'Framing', estado: 'Attention', sugerencia: 'Center camera at eye level.' },
      ],
    })

    await new Promise((resolveDone, rejectDone) => {
      jest.isolateModules(async () => {
        try {
          jest.doMock('../src/platform/ai/complete', () => ({ complete: jest.fn(async () => mockJson) }))
          const { analizarEntornoEntrevista } = require('../src/platform/ai/tasks/interview')
          const res = await analizarEntornoEntrevista({ imageBase64: 'Zm9v', mediaType: 'image/jpeg' })
          expect(res.estado_general).toBe('excelente')
          expect(res.items.map((i) => i.estado)).toEqual(['ok', 'mejorar', 'atencion'])
          resolveDone()
        } catch (err) {
          rejectDone(err)
        }
      })
    })
  })
})
