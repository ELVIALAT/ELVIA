// Regresión P0: /api/cv/generar arrojaba ReferenceError: profileData is not defined (HTTP 500).
jest.mock('@anthropic-ai/sdk', () => {
  return jest.fn().mockImplementation(() => ({
    messages: {
      create: jest.fn().mockResolvedValue({
        content: [{
          text: '<CV>ALEJANDRO PAZ\nRESUMEN\nEjecutivo.</CV>\n<CAMBIOS>- Agrupación de habilidades</CAMBIOS>\n<RECOMENDACIONES>- Agregar métricas</RECOMENDACIONES>',
        }],
      }),
    },
  }))
})

const { generarCV } = require('../src/modules/cv/cv.generar.controller')

describe('POST /api/cv/generar — regresión ReferenceError', () => {
  const prevKey = process.env.ANTHROPIC_API_KEY
  beforeAll(() => { process.env.ANTHROPIC_API_KEY = 'test-key' })
  afterAll(() => {
    if (prevKey === undefined) delete process.env.ANTHROPIC_API_KEY
    else process.env.ANTHROPIC_API_KEY = prevKey
  })

  test('responde 200 con optimizedCV sin lanzar ReferenceError', async () => {
    const req = {
      user: { id: 'u-1' },
      body: {
        datos: {
          nombre: 'Alejandro',
          apellido: 'Paz',
          resumen: 'Ejecutivo con amplia experiencia en liderazgo y estrategia comercial.',
          habilidades: ['Liderazgo', 'Gestión de Proyectos', 'IA aplicada a RRHH'],
          experiencias: [{ empresa: 'APAZ', cargo: 'Director', descripcion: 'Lideré operación.' }],
        },
        language: 'es',
      },
      supabase: {
        from: () => ({
          insert: () => ({
            select: () => ({
              single: async () => ({ data: { id: 'cv-123' }, error: null }),
            }),
          }),
        }),
      },
    }
    const res = {
      statusCode: 200,
      status: jest.fn(function (c) { this.statusCode = c; return this }),
      json: jest.fn(),
    }
    await generarCV(req, res, jest.fn())
    expect(res.status).not.toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      id: 'cv-123',
      optimizedCV: expect.stringContaining('ALEJANDRO PAZ'),
      watermark: false,
    }))
  })
})
