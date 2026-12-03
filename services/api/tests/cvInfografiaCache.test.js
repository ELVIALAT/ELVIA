jest.mock('../src/platform/ai', () => ({
  corregirProyectoLaboral: jest.fn(),
}));
jest.mock('../src/middleware/dailyCap', () => ({
  incrementDailyCap: jest.fn(),
  consumeDailyCap: jest.fn(),
}));

const { corregirProyectoLaboral } = require('../src/platform/ai');
const { consumeDailyCap } = require('../src/middleware/dailyCap');
const { generarInfografiaProyecto } = require('../src/modules/cv/cv.controller');

function makeRequest({ profile, existing = null, saved = {} }) {
  const response = { status: jest.fn(), json: jest.fn() };
  response.status.mockReturnValue(response);

  const profileQuery = {
    select: jest.fn(() => profileQuery),
    eq: jest.fn(() => profileQuery),
    single: jest.fn().mockResolvedValue({ data: profile, error: null }),
  };
  const cvQuery = {
    select: jest.fn(() => cvQuery),
    eq: jest.fn(() => cvQuery),
    filter: jest.fn(() => cvQuery),
    order: jest.fn(() => cvQuery),
    limit: jest.fn().mockResolvedValue({ data: existing ? [existing] : [], error: null }),
    insert: jest.fn((payload) => { saved.payload = payload; return cvQuery; }),
    update: jest.fn((payload) => { saved.payload = payload; return cvQuery; }),
    single: jest.fn().mockResolvedValue({ data: { id: existing?.id || 'infografia-1' }, error: null }),
  };
  const db = {
    from: jest.fn((table) => table === 'profiles' ? profileQuery : cvQuery),
  };

  return {
    req: { supabase: db, user: { id: 'user-1' } },
    res: response,
    next: jest.fn(),
    saved,
  };
}

describe('generarInfografiaProyecto — cache por contenido', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    consumeDailyCap.mockResolvedValue({ allowed: true, date: '2026-12-03' });
    corregirProyectoLaboral.mockImplementation(async (proyecto) => proyecto);
  });

  test('reutiliza el documento sin cuota ni llamada de IA si el contenido no cambió', async () => {
    const profile = {
      nombre1: 'Ana', apellido1: 'López',
      job_search_profile: { autoconocimiento: { hard_skills: ['SQL'], soft_skills: ['Liderazgo'] } },
    };
    const first = makeRequest({ profile });
    await generarInfografiaProyecto(first.req, first.res, first.next);
    const stored = {
      id: 'infografia-1',
      contenido: first.saved.payload.contenido,
      metadata: first.saved.payload.metadata,
    };

    const second = makeRequest({ profile, existing: stored });
    await generarInfografiaProyecto(second.req, second.res, second.next);

    expect(consumeDailyCap).toHaveBeenCalledTimes(1);
    expect(corregirProyectoLaboral).toHaveBeenCalledTimes(1);
    expect(second.res.json).toHaveBeenCalledWith({
      id: 'infografia-1',
      datosCorregidos: JSON.parse(stored.contenido),
      cached: true,
    });
    expect(second.saved.payload).toBeUndefined();
  });

  test('regenera y reemplaza el documento cuando cambian los datos del proyecto', async () => {
    const profile = {
      nombre1: 'Ana', apellido1: 'López',
      job_search_profile: { autoconocimiento: { hard_skills: ['SQL'], soft_skills: ['Liderazgo'] } },
    };
    const first = makeRequest({ profile });
    await generarInfografiaProyecto(first.req, first.res, first.next);
    const existing = {
      id: 'infografia-1',
      contenido: first.saved.payload.contenido,
      metadata: first.saved.payload.metadata,
    };
    profile.job_search_profile.autoconocimiento.hard_skills.push('Python');

    const changed = makeRequest({ profile, existing });
    await generarInfografiaProyecto(changed.req, changed.res, changed.next);

    expect(consumeDailyCap).toHaveBeenCalledTimes(2);
    expect(corregirProyectoLaboral).toHaveBeenCalledTimes(2);
    expect(changed.saved.payload.metadata.source_hash).not.toBe(existing.metadata.source_hash);
    expect(changed.res.json).toHaveBeenCalledWith(expect.objectContaining({ id: 'infografia-1' }));
  });
});
