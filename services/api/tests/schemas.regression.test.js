const interviewSchemas = require('../src/modules/interview/interview.schemas');
const linkedinSchemas = require('../src/modules/linkedin/linkedin.schemas');

describe('Regresión Pase 5 — Schemas Zod de Interview y LinkedIn Pro', () => {
  test('interview.schemas.evaluar acepta preguntas como objetos { id, pregunta, tipo } y como strings', () => {
    const payloadObj = {
      cargo: 'Director de Operaciones',
      empresa: 'MercadoLibre',
      entrevistador: 'HR',
      preguntas: [
        { id: 1, pregunta: 'Cuéntame sobre tu mayor logro reduciendo costos.', tipo: 'tecnica' },
        '¿Cómo lideras equipos distribuidos en LATAM?',
      ],
      respuestas: ['Reduje costos en 18%...', 'Uso rituales semanales...'],
      feedbackPorPregunta: false,
    };
    const parsed = interviewSchemas.evaluar.safeParse(payloadObj);
    expect(parsed.success).toBe(true);
  });

  test('linkedin.schemas.analizar acepta contextoLaboral como objeto job_search_profile, string o null', () => {
    const payloadObj = {
      titular: 'Director de Operaciones LATAM',
      extracto: '12+ años liderando operaciones...',
      contextoLaboral: {
        perfil: { cargo_objetivo: 'Director de Operaciones' },
        objetivoLaboral: 'Director de Operaciones',
        sectoresInteres: ['Tecnología'],
      },
    };
    expect(linkedinSchemas.analizar.safeParse(payloadObj).success).toBe(true);
    expect(linkedinSchemas.analizar.safeParse({ titular: 'Test', contextoLaboral: 'texto plano' }).success).toBe(true);
    expect(linkedinSchemas.analizar.safeParse({ titular: 'Test', contextoLaboral: null }).success).toBe(true);
  });
});
