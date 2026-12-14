const mockComplete = jest.fn();

jest.mock('../src/platform/ai/complete', () => ({
  complete: (...args) => mockComplete(...args),
}));

const { analizarLinkedin, parseJsonResilient } = require('../src/platform/ai/tasks/linkedin');

beforeEach(() => {
  jest.clearAllMocks();
});

describe('linkedin AI JSON resilience', () => {
  test('parseJsonResilient limpia saltos de línea literales y comas finales dentro de strings JSON', () => {
    const raw = 'Aquí tu resultado:\n```json\n{"puntaje_global": 84, "resumen_global": "Línea 1\nLínea 2", "top_acciones": ["Uno", "Dos",],}\n```\nNota adicional {ignorada}';
    const parsed = parseJsonResilient(raw);
    expect(parsed.puntaje_global).toBe(84);
    expect(parsed.resumen_global).toBe('Línea 1\nLínea 2');
    expect(parsed.top_acciones).toEqual(['Uno', 'Dos']);
  });

  test('analizarLinkedin ejecuta 1 reparación automática cuando la respuesta inicial trae JSON inválido', async () => {
    mockComplete
      .mockResolvedValueOnce('{"puntaje_global": 80, "resumen_global": "Dijo "Transformación" sin escapar"}')
      .mockResolvedValueOnce('{"puntaje_global": 80, "resumen_global": "Dijo \\"Transformación\\" corregido", "top_acciones": [], "secciones": {}, "sugerencias_aplicables": {}}');

    const res = await analizarLinkedin({ secciones: { titular: 'Gerente de Operaciones' } });
    expect(res.puntaje_global).toBe(80);
    expect(mockComplete).toHaveBeenCalledTimes(2);
  });

  test('analizarLinkedin etiqueta AI_PARSE_ERROR si persiste JSON inválido tras reparación', async () => {
    mockComplete
      .mockResolvedValueOnce('{invalido')
      .mockResolvedValueOnce('sin json');

    await expect(analizarLinkedin({ secciones: { titular: 'Gerente' } }))
      .rejects.toMatchObject({ code: 'AI_PARSE_ERROR' });
  });
});
