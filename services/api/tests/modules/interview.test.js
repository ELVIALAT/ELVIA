// Tests del módulo interview (service, schemas y PII-lock de política IA).
jest.mock('../../src/platform/ai', () => ({
  generarPreguntasEntrevista: jest.fn(async () => ['¿Cuál es tu mayor logro?']),
  evaluarEntrevista: jest.fn(async () => ({
    puntuacion: 85,
    resumen: 'Buen desempeño',
    detalle: [{ id: 1, pregunta: 'P1', calificacion: 4, comentario: 'Bien', referencia_cv: 'Cita tu proyecto X' }],
  })),
  analizarEntornoEntrevista: jest.fn(async () => ({
    estado_general: 'bueno',
    resumen: 'Buen encuadre y luz frontal.',
    items: [
      { categoria: 'Fondo', estado: 'atencion', sugerencia: 'Considera usar desenfoque o pared neutra.' },
    ],
  })),
}));
jest.mock('../../src/modules/interview/interview.repository');

const ai = require('../../src/platform/ai');
const repo = require('../../src/modules/interview/interview.repository');
const svc = require('../../src/modules/interview/interview.service');
const schemas = require('../../src/modules/interview/interview.schemas');
const { TASKS, POLICY, resolve } = require('../../src/platform/ai/policy');

beforeEach(() => jest.clearAllMocks());

describe('interview.policy — PII-lock obligatorio para CV y fotograma', () => {
  test('INTERVIEW_EVALUAR e INTERVIEW_ENTORNO están bloqueados a Claude (piiLock: true)', () => {
    expect(POLICY[TASKS.INTERVIEW_EVALUAR].piiLock).toBe(true);
    expect(POLICY[TASKS.INTERVIEW_ENTORNO].piiLock).toBe(true);
    expect(resolve(TASKS.INTERVIEW_EVALUAR).provider).toBe('claude');
    expect(resolve(TASKS.INTERVIEW_ENTORNO).provider).toBe('claude');
    expect(POLICY[TASKS.INTERVIEW_ENTORNO].claudeModel).toBe('haiku');
  });
});

describe('interview.service.generarPreguntas', () => {
  test('lanza ValidationError sin cargo', async () => {
    await expect(svc.generarPreguntas({})).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  test('genera preguntas con cargo válido', async () => {
    const out = await svc.generarPreguntas({ cargo: 'Backend Dev' });
    expect(out.preguntas).toHaveLength(1);
  });
});

describe('interview.service.evaluar', () => {
  test('lanza ValidationError sin preguntas/respuestas', async () => {
    await expect(svc.evaluar({}, 'u1', { preguntas: [], respuestas: [] }))
      .rejects.toMatchObject({ code: 'VALIDATION' });
  });

  test('evalúa con cv_base y GUARDA reporte en evaluación final', async () => {
    const out = await svc.evaluar({}, 'u1', {
      cargo: 'Dev',
      preguntas: ['P1'],
      respuestas: ['R1'],
      feedbackPorPregunta: false,
      cv_base: 'Director de Operaciones en Acme LATAM: reduje costos 18%.',
    });
    expect(out.puntuacion).toBe(85);
    expect(ai.evaluarEntrevista).toHaveBeenCalledWith(
      expect.objectContaining({ cv_base: 'Director de Operaciones en Acme LATAM: reduje costos 18%.' }),
    );
    expect(repo.saveReport).toHaveBeenCalledTimes(1);
  });

  test('NO guarda reporte en feedback por pregunta', async () => {
    await svc.evaluar({}, 'u1', {
      cargo: 'Dev', preguntas: ['P1'], respuestas: ['R1'], feedbackPorPregunta: true,
    });
    expect(repo.saveReport).not.toHaveBeenCalled();
  });
});

describe('interview.service.analizarEntorno y schema Zod', () => {
  const validB64 = 'A'.repeat(200);

  test('rechaza cuando falta consentimiento explícito', () => {
    const parsed = schemas.analizarEntorno.safeParse({
      consentimiento: false,
      imageBase64: validB64,
    });
    expect(parsed.success).toBe(false);
  });

  test('acepta data URL JPEG con consentimiento y limpia el prefijo sin persistir en DB', async () => {
    const dataUrl = `data:image/jpeg;base64,${validB64}`;
    const parsed = schemas.analizarEntorno.safeParse({
      consentimiento: true,
      imageBase64: dataUrl,
      mediaType: 'image/jpeg',
      metricasLocales: { estadoRuido: 'bajo', nivelRuidoDb: -54, estadoLuz: 'optima', brillo: 145, contraluz: false },
    });
    expect(parsed.success).toBe(true);

    const out = await svc.analizarEntorno(parsed.data);
    expect(out.estado_general).toBe('bueno');
    expect(ai.analizarEntornoEntrevista).toHaveBeenCalledWith(
      expect.objectContaining({
        imageBase64: validB64,
        mediaType: 'image/jpeg',
      }),
    );
    expect(repo.saveReport).not.toHaveBeenCalled();
  });
});
