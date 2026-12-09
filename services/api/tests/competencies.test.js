// Tests unitarios de Competencias 2.0:
// - Integridad del catálogo WEF 2027 (4 bandas, 7 competencias, 14 SJT, 7 bloques BIBD balanceados)
// - Blindaje de payload público (sin weights ni competencyId)
// - Neutralidad del español (cero voseo, vosotros, Optima, ELVIA®)
// - Mapeo de NIVELES_CARGO -> banda
// - Motor de scoring 100% determinístico + validaciones 400
// - Policy PII-lock a Claude Haiku incluso con AI_NONPII_PROVIDER=deepseek
// - Persistencia en competency_assessments + merge en profiles.job_search_profile + fallback

jest.mock('../src/platform/ai/complete', () => ({
  complete: jest.fn(),
}));

const { complete } = require('../src/platform/ai/complete');
const { TASKS, POLICY, resolve } = require('../src/platform/ai/policy');
const {
  BANDS,
  BAND_IDS,
  mapRoleLevelsToBand,
  getPublicInstrument,
} = require('../src/modules/competencies/competencies.catalog');
const { scoreAssessment, computeTargetReadiness } = require('../src/modules/competencies/competencies.scoring');
const { submitAssessment, getLatest } = require('../src/modules/competencies/competencies.service');

describe('Competencias 2.0 — Catálogo e Instrumento WEF 2027', () => {
  test('cada una de las 4 bandas define 7 competencias (5 cognitivas/humanas + 2 AI & Data), 14 SJT y 7 bloques BIBD', () => {
    expect(BAND_IDS).toEqual(['ic', 'supervisor', 'manager', 'director']);

    for (const bandId of BAND_IDS) {
      const cat = BANDS[bandId];
      expect(cat.competencies).toHaveLength(7);

      const human = cat.competencies.filter((c) => c.category === 'cognitive_human');
      const ai = cat.competencies.filter((c) => c.category === 'ai_data');
      expect(human).toHaveLength(5);
      expect(ai).toHaveLength(2);

      // 14 SJT: exactamente 2 por competencia y pesos estándar [0.25, 0.55, 0.80, 1.00]
      expect(cat.sjt).toHaveLength(14);
      const sjtCounts = new Map();
      for (const item of cat.sjt) {
        sjtCounts.set(item.competencyId, (sjtCounts.get(item.competencyId) || 0) + 1);
        expect(Object.values(item.weights).sort((a, b) => a - b)).toEqual([0.25, 0.55, 0.8, 1]);
      }
      for (const comp of cat.competencies) {
        expect(sjtCounts.get(comp.id)).toBe(2);
      }

      // 7 bloques ipsativos BIBD: 4 items distintos por bloque, cada competencia aparece exactamente 4 veces
      expect(cat.ipsativeBlocks).toHaveLength(7);
      const ipsCounts = new Map();
      for (const block of cat.ipsativeBlocks) {
        expect(block.items).toHaveLength(4);
        const uniqueComps = new Set(block.items.map((it) => it.competencyId));
        expect(uniqueComps.size).toBe(4);
        for (const it of block.items) {
          ipsCounts.set(it.competencyId, (ipsCounts.get(it.competencyId) || 0) + 1);
          expect(it.es.length).toBeGreaterThan(10);
          expect(it.en.length).toBeGreaterThan(10);
        }
      }
      for (const comp of cat.competencies) {
        expect(ipsCounts.get(comp.id)).toBe(4);
      }
    }
  });

  test('getPublicInstrument oculta pesos y competencyId y entrega textos bilingües', () => {
    const esInst = getPublicInstrument('manager', 'es');
    expect(esInst.band).toBe('manager');
    expect(esInst.sjt).toHaveLength(14);
    expect(esInst.ipsativeBlocks).toHaveLength(7);

    for (const item of esInst.sjt) {
      expect(item.weights).toBeUndefined();
      expect(item.competencyId).toBeUndefined();
      expect(item.options).toHaveLength(4);
    }
    for (const block of esInst.ipsativeBlocks) {
      for (const it of block.items) {
        expect(it.competencyId).toBeUndefined();
        expect(typeof it.text).toBe('string');
      }
    }

    const enInst = getPublicInstrument('director', 'en');
    expect(enInst.locale).toBe('en');
    expect(enInst.bandMeta.label).toMatch(/Executive/i);
  });

  test('todos los textos en español cumplen español neutro (cero voseo, vosotros, ELVIA® ni Optima)', () => {
    const forbiddenRe = /(?<![\p{L}])(vos|podés|tenés|contás|necesitás|querés|sabés|hacés|debés|venís|decís|sentís|mirá|fijate|ingresá|cargá|enviá|revisá|hablá|acá|vosotros|podéis|tenéis|necesitáis|Optima)(?![\p{L}])/iu;
    for (const bandId of BAND_IDS) {
      const serialized = JSON.stringify(BANDS[bandId]);
      expect(serialized).not.toMatch(forbiddenRe);
      expect(serialized).not.toContain('ELVIA®');
    }
  });

  test('mapRoleLevelsToBand mapea todos los NIVELES_CARGO y prioriza el nivel superior', () => {
    expect(mapRoleLevelsToBand(['Analista'])).toBe('ic');
    expect(mapRoleLevelsToBand(['Asistente'])).toBe('ic');
    expect(mapRoleLevelsToBand(['Asesor externo'])).toBe('ic');
    expect(mapRoleLevelsToBand(['Jefe'])).toBe('supervisor');
    expect(mapRoleLevelsToBand(['Coordinador'])).toBe('supervisor');
    expect(mapRoleLevelsToBand(['Gerente'])).toBe('manager');
    expect(mapRoleLevelsToBand(['Director'])).toBe('director');
    expect(mapRoleLevelsToBand(['C-Level'])).toBe('director');
    expect(mapRoleLevelsToBand(['Analista', 'Gerente'])).toBe('manager');
    expect(mapRoleLevelsToBand(['Gerente', 'Director'])).toBe('director');
    expect(mapRoleLevelsToBand([])).toBe('ic');
  });
});

describe('Competencias 2.0 — Motor de Scoring Determinístico', () => {
  function buildAnswers(bandId, strategy = 'best') {
    const cat = BANDS[bandId];
    const sjtAnswers = {};
    for (const item of cat.sjt) {
      const sorted = Object.entries(item.weights).sort((a, b) => a[1] - b[1]);
      sjtAnswers[item.id] = strategy === 'best' ? sorted[sorted.length - 1][0] : sorted[0][0];
    }
    const ipsativeAnswers = {};
    for (const block of cat.ipsativeBlocks) {
      ipsativeAnswers[block.id] = {
        most: block.items[0].key,
        least: block.items[3].key,
      };
    }
    return { sjtAnswers, ipsativeAnswers };
  }

  test('rechaza con status 400 cuando falta una respuesta SJT o most === least en ipsativo', () => {
    const { sjtAnswers, ipsativeAnswers } = buildAnswers('ic', 'best');
    const missingSjt = { ...sjtAnswers };
    delete missingSjt.ic_sjt_1;

    expect(() => scoreAssessment({ band: 'ic', sjtAnswers: missingSjt, ipsativeAnswers }))
      .toThrow(/escenario ic_sjt_1/i);

    const invalidIps = {
      ...ipsativeAnswers,
      ic_ips_1: { most: 'p1', least: 'p1' },
    };
    expect(() => scoreAssessment({ band: 'ic', sjtAnswers, ipsativeAnswers: invalidIps }))
      .toThrow(/ic_ips_1/i);
  });

  test('calcula puntajes, brechas, ajuste % y promedios de forma determinística', () => {
    const best = buildAnswers('supervisor', 'best');
    const resBest = scoreAssessment({ band: 'supervisor', ...best, durationSeconds: 520 });

    expect(resBest.overallFitPct).toBeGreaterThanOrEqual(90);
    expect(resBest.humanCognitiveAvg).toBeGreaterThanOrEqual(8.5);
    expect(resBest.aiDataAvg).toBeGreaterThanOrEqual(8.5);
    expect(resBest.verifiedPowerSkills.length).toBeGreaterThanOrEqual(3);
    expect(resBest.verifiedPowerSkills.length).toBeLessThanOrEqual(6);
    expect(resBest.responseQuality.fastCompletion).toBe(false);

    const worst = buildAnswers('supervisor', 'worst');
    const resWorst = scoreAssessment({ band: 'supervisor', ...worst, durationSeconds: 45 });

    expect(resWorst.overallFitPct).toBeLessThan(50);
    expect(resWorst.gaps.length).toBe(7);
    expect(resWorst.responseQuality.fastCompletion).toBe(true);
    for (const s of resWorst.scores) {
      expect(s.score).toBeLessThan(s.expected);
      expect(s.level).toBe('priority_gap');
    }
  });

  test('computeTargetReadiness proyecta brechas al nivel objetivo solo cuando targetBand > band', () => {
    const best = buildAnswers('supervisor', 'best');
    const sameBand = scoreAssessment({ band: 'supervisor', targetBand: 'supervisor', ...best });
    expect(sameBand.targetBand).toBeNull();
    expect(sameBand.targetReadiness).toBeNull();

    const lowerBand = computeTargetReadiness({ currentBand: 'manager', targetBand: 'ic', scores: sameBand.scores });
    expect(lowerBand).toBeNull();

    const jump = scoreAssessment({ band: 'supervisor', targetBand: 'manager', ...best });
    expect(jump.targetBand).toBe('manager');
    expect(jump.targetReadiness).toBeTruthy();
    expect(jump.targetReadiness.bandDelta).toBe(1);
    expect(jump.targetReadiness.readinessPct).toBeGreaterThan(0);
    expect(jump.targetReadiness.nextBandCompetencies).toHaveLength(7);
  });
});

describe('Competencias 2.0 — Política IA y Persistencia/Fallback', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('COMPETENCY_SYNTHESIS siempre usa Claude Haiku con piiLock: true y neutralSpanish: true', () => {
    expect(POLICY[TASKS.COMPETENCY_SYNTHESIS]).toEqual({
      claudeModel: 'haiku',
      piiLock: true,
      neutralSpanish: true,
    });
    const resolved = resolve(TASKS.COMPETENCY_SYNTHESIS);
    expect(resolved.provider).toBe('claude');
    expect(resolved.piiLock).toBe(true);
    expect(resolved.neutralSpanish).toBe(true);
    expect(resolved.model).toMatch(/haiku/i);
  });

  function makeMockDb({ existingJsp = { autoconocimiento: { hard_skills: ['SQL', 'Python'] } } } = {}) {
    const state = { inserted: null, updatedProfile: null };
    const compTable = {
      insert: jest.fn((row) => ({
        select: jest.fn(() => ({
          single: jest.fn(async () => {
            state.inserted = { id: 'assess-1', created_at: '2026-12-08T22:00:00Z', ...row };
            return { data: state.inserted, error: null };
          }),
        })),
      })),
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          order: jest.fn(() => ({
            limit: jest.fn(async () => ({
              data: state.inserted ? [state.inserted] : [],
              error: null,
            })),
          })),
        })),
      })),
    };
    const profilesTable = {
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          maybeSingle: jest.fn(async () => ({
            data: { job_search_profile: existingJsp },
            error: null,
          })),
        })),
      })),
      update: jest.fn((payload) => ({
        eq: jest.fn(async () => {
          state.updatedProfile = payload;
          return { error: null };
        }),
      })),
    };
    return {
      state,
      db: {
        from: jest.fn((table) => {
          if (table === 'competency_assessments') return compTable;
          if (table === 'profiles') return profilesTable;
          throw new Error(`Unexpected table ${table}`);
        }),
      },
    };
  }

  function makeFullValidPayload(band = 'ic') {
    const cat = BANDS[band];
    const sjtAnswers = {};
    cat.sjt.forEach((it) => { sjtAnswers[it.id] = 'b'; });
    const ipsativeAnswers = {};
    cat.ipsativeBlocks.forEach((b) => {
      ipsativeAnswers[b.id] = { most: b.items[0].key, least: b.items[2].key };
    });
    return { band, sjtAnswers, ipsativeAnswers, durationSeconds: 320, targetRole: 'Data Analyst' };
  }

  test('submitAssessment guarda en competency_assessments, sincroniza soft_skills y preserva hard_skills', async () => {
    complete.mockResolvedValueOnce(JSON.stringify({
      executiveSummary: 'Perfil sólido en pensamiento analítico y datos.',
      strengthsNarrative: 'Destacas en análisis estructurado.',
      plan30Days: [
        { week: 1, focus: 'IA Aplicada', action: 'Crear 3 prompts con verificación.' },
        { week: 2, focus: 'Agilidad', action: 'Definir checklist de prioridades.' },
        { week: 3, focus: 'Colaboración', action: 'Resumir acuerdos por escrito.' },
        { week: 4, focus: 'Entrevista', action: 'Practicar 3 historias STAR.' },
      ],
      byCompetency: {
        analytical_thinking: {
          interpretation: 'Por encima del referente esperado.',
          actions30Days: ['A1', 'A2', 'A3'],
          starQuestions: ['Q1', 'Q2', 'Q3'],
        },
      },
    }));

    const { db, state } = makeMockDb();
    const res = await submitAssessment(db, 'user-123', makeFullValidPayload('ic'), 'es', {});

    expect(complete).toHaveBeenCalledTimes(1);
    expect(state.inserted.synthesis_source).toBe('ai');
    expect(state.inserted.user_id).toBe('user-123');
    expect(res.assessment.id).toBe('assess-1');
    expect(res.assessment.scores).toHaveLength(7);
    expect(res.assessment.scores[0].starQuestions).toHaveLength(3);

    // Verifica que hard_skills existentes se preservaron y soft_skills se sincronizó
    const synced = state.updatedProfile.job_search_profile.autoconocimiento;
    expect(synced.hard_skills).toEqual(['SQL', 'Python']);
    expect(Array.isArray(synced.soft_skills)).toBe(true);
    expect(synced.soft_skills.length).toBeGreaterThanOrEqual(3);
    expect(synced.competencias_v2.assessment_id).toBe('assess-1');
    expect(synced.competencias_v2.band).toBe('ic');

    // getLatest devuelve la evaluación recién guardada
    const latest = await getLatest(db, 'user-123', { locale: 'es' });
    expect(latest.assessment.id).toBe('assess-1');
    expect(latest.history).toHaveLength(1);
  });

  test('submitAssessment degrada limpiamente a fallback determinístico si Claude Haiku falla', async () => {
    complete.mockRejectedValueOnce(new Error('Provider timeout'));
    const { db, state } = makeMockDb();
    const res = await submitAssessment(db, 'user-123', makeFullValidPayload('director'), 'en', {});

    expect(state.inserted.synthesis_source).toBe('fallback');
    expect(res.assessment.synthesisSource).toBe('fallback');
    expect(res.assessment.plan30Days).toHaveLength(4);
    expect(res.assessment.scores).toHaveLength(7);
    for (const s of res.assessment.scores) {
      expect(s.starQuestions).toHaveLength(3);
      expect(s.actions30Days).toHaveLength(3);
    }
  });
});
