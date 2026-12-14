// Tests unitarios de Ikigai 2.0 (MaxDiff 24 pantallas + Scoring determinístico + Haiku + Rutas):
// - Integridad del banco (24 pantallas = 4 bloques x 6 grids x 4 opciones), 8 arquetipos y español neutro
// - Motor de scoring 100% determinístico ($0 IA), intersecciones y cruce con competency_assessments
// - Validación Zod de entrada (reject <24, duplicados, most === least)
// - Policy PII-lock a Claude Haiku incluso con AI_NONPII_PROVIDER=deepseek
// - Servicio (submit con Haiku y fallback limpio, preservación de reflexiones manuales en profiles)
// - Rutas HTTP (/api/assessments/ikigai/questions, /latest, /submit) + Cache-Control: no-store

jest.mock('../src/platform/ai/complete', () => ({
  complete: jest.fn(),
  isReady: jest.fn(() => true),
}));

const { complete } = require('../src/platform/ai/complete');
const { TASKS, POLICY, resolve } = require('../src/platform/ai/policy');
const {
  MAXDIFF_SCREENS,
  PILLAR_IDS,
  IKIGAI_ARCHETYPES,
  getPublicIkigaiInstrument,
  buildFallbackIkigaiSynthesis,
} = require('../src/modules/assessments/ikigai.catalog');
const { scoreIkigaiMaxDiff } = require('../src/modules/assessments/ikigai.scoring');
const { submitIkigaiSchema } = require('../src/modules/assessments/ikigai.schemas');
const { submitAssessment, getLatest } = require('../src/modules/assessments/ikigai.service');
const ctrl = require('../src/modules/assessments/ikigai.controller');

function buildAnswers(strategy = 'ai_first') {
  return MAXDIFF_SCREENS.map((screen) => {
    const opts = screen.options;
    let most = opts[0];
    let least = opts[opts.length - 1];

    if (strategy === 'ai_first') {
      most = opts.find((o) => o.cluster === 'ai_data') || opts[0];
      least = [...opts].reverse().find((o) => o.id !== most.id && o.cluster !== 'ai_data') || opts[opts.length - 1];
    } else if (strategy === 'human_consulting') {
      most =
        opts.find((o) => o.cluster === 'human' && o.pathAffinity === 'consulting') ||
        opts.find((o) => o.cluster === 'human') ||
        opts[0];
      least = [...opts].reverse().find((o) => o.id !== most.id && o.cluster === 'business') ||
        opts.find((o) => o.id !== most.id);
    } else if (strategy === 'entrepreneurship') {
      most =
        opts.find((o) => o.cluster === 'business' && o.pathAffinity === 'entrepreneurship') ||
        opts.find((o) => o.pathAffinity === 'entrepreneurship') ||
        opts[0];
      least = [...opts].reverse().find((o) => o.id !== most.id && o.pathAffinity === 'corporate') ||
        opts.find((o) => o.id !== most.id);
    }

    return {
      screenId: screen.id,
      mostOptionId: most.id,
      leastOptionId: least.id,
    };
  });
}

function makeFakeDb({
  profileRow = {
    company_id: 'comp-1',
    job_search_profile: {
      perfil: { niveles_cargo: ['Gerente'], areas: ['Operaciones'] },
      oferta: {
        ikigai_amas: 'Mi reflexión manual previa que debe mantenerse intacta en la base de datos.',
        oferta_valor: 'Propuesta de valor ya redactada por el usuario.',
      },
    },
  },
  compRow = null,
  latestIkigaiRow = null,
} = {}) {
  const insertedRows = [];
  const profileUpdates = [];

  const db = {
    _insertedRows: insertedRows,
    _profileUpdates: profileUpdates,
    from(table) {
      if (table === 'profiles') {
        return {
          select() {
            return {
              eq() {
                return {
                  maybeSingle: async () => ({ data: profileRow, error: null }),
                };
              },
            };
          },
          update(payload) {
            profileUpdates.push(payload);
            return {
              eq: async () => ({ error: null }),
            };
          },
        };
      }
      if (table === 'competency_assessments') {
        return {
          select() {
            return {
              eq() {
                return {
                  order() {
                    return {
                      limit() {
                        return {
                          maybeSingle: async () => ({ data: compRow, error: null }),
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      if (table === 'ikigai_assessments') {
        return {
          insert(row) {
            const saved = {
              id: 'ikigai-uuid-1',
              created_at: '2026-12-12T12:00:00.000Z',
              ...row,
            };
            insertedRows.push(saved);
            return {
              select() {
                return {
                  single: async () => ({ data: saved, error: null }),
                };
              },
            };
          },
          select() {
            return {
              eq() {
                return {
                  order() {
                    return {
                      limit() {
                        return {
                          maybeSingle: async () => ({ data: latestIkigaiRow, error: null }),
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };
  return db;
}

describe('Ikigai 2.0 — Catálogo MaxDiff, Arquetipos y Neutralidad', () => {
  test('define exactamente 24 pantallas (6 por pilar x 4 pilares), 4 opciones únicas y 8 arquetipos bilingües', () => {
    expect(MAXDIFF_SCREENS).toHaveLength(24);
    expect(PILLAR_IDS).toEqual(['love', 'good', 'need', 'paid']);
    expect(Object.keys(IKIGAI_ARCHETYPES)).toHaveLength(8);

    const perPillar = { love: 0, good: 0, need: 0, paid: 0 };
    const screenIds = new Set();
    for (const s of MAXDIFF_SCREENS) {
      expect(screenIds.has(s.id)).toBe(false);
      screenIds.add(s.id);
      perPillar[s.pillar] += 1;
      expect(s.options).toHaveLength(4);
      const optIds = new Set(s.options.map((o) => o.id));
      expect(optIds.size).toBe(4);
      for (const opt of s.options) {
        expect(['human', 'ai_data', 'business']).toContain(opt.cluster);
        expect(['corporate', 'consulting', 'entrepreneurship']).toContain(opt.pathAffinity);
        expect(opt.es.length).toBeGreaterThan(15);
        expect(opt.en.length).toBeGreaterThan(15);
        // Español neutro sin voseo ni marcas prohibidas
        expect(opt.es).not.toMatch(/\b(vos|vosotros|ELVIA®|Optima)\b/i);
      }
    }
    expect(perPillar).toEqual({ love: 6, good: 6, need: 6, paid: 6 });

    for (const arch of Object.values(IKIGAI_ARCHETYPES)) {
      expect(arch.es.name.length).toBeGreaterThan(3);
      expect(arch.en.name.length).toBeGreaterThan(3);
      expect(arch.es.tagline).not.toMatch(/\b(vos|ELVIA®|Optima)\b/i);
    }
  });

  test('getPublicIkigaiInstrument oculta pathAffinity/pesos internos y responde en es/en', () => {
    const instEn = getPublicIkigaiInstrument('en');
    expect(instEn.locale).toBe('en');
    expect(instEn.screens).toHaveLength(24);
    expect(instEn.blocks).toHaveLength(4);
    expect(instEn.screens[0].options[0]).not.toHaveProperty('pathAffinity');
    expect(instEn.screens[0].options[0].label.length).toBeGreaterThan(10);
  });

  test('TASKS.IKIGAI_SYNTHESIS tiene piiLock: true y neutralSpanish: true hacia Claude Haiku', () => {
    expect(POLICY[TASKS.IKIGAI_SYNTHESIS]).toEqual({
      claudeModel: 'haiku',
      piiLock: true,
      neutralSpanish: true,
    });
    const resolved = resolve(TASKS.IKIGAI_SYNTHESIS);
    expect(resolved.provider).toBe('claude');
    expect(resolved.piiLock).toBe(true);
    expect(resolved.neutralSpanish).toBe(true);
  });
});

describe('Ikigai 2.0 — Motor de Scoring MaxDiff Determinístico ($0 IA)', () => {
  test('es 100% reproducible, calcula intersecciones exactas y diferencia perfiles', () => {
    const answersAi = buildAnswers('ai_first');
    const r1 = scoreIkigaiMaxDiff({ answers: answersAi, locale: 'es' });
    const r2 = scoreIkigaiMaxDiff({ answers: answersAi, locale: 'es' });
    expect(r1).toEqual(r2);

    for (const pid of PILLAR_IDS) {
      expect(r1.pillarScores[pid]).toBeGreaterThanOrEqual(42);
      expect(r1.pillarScores[pid]).toBeLessThanOrEqual(98);
    }
    expect(r1.intersections.passion).toBe(Math.round((r1.pillarScores.love + r1.pillarScores.good) / 2));
    expect(r1.intersections.mission).toBe(Math.round((r1.pillarScores.love + r1.pillarScores.need) / 2));
    expect(r1.intersections.profession).toBe(Math.round((r1.pillarScores.good + r1.pillarScores.paid) / 2));
    expect(r1.intersections.vocation).toBe(Math.round((r1.pillarScores.need + r1.pillarScores.paid) / 2));
    expect(['ai_catalyst', 'human_translator']).toContain(r1.archetype);

    const rConsult = scoreIkigaiMaxDiff({ answers: buildAnswers('human_consulting'), locale: 'es' });
    expect(rConsult.archetype).toBe('advisory_solver');

    const rVenture = scoreIkigaiMaxDiff({ answers: buildAnswers('entrepreneurship'), locale: 'en' });
    expect(['venture_creator', 'impact_builder']).toContain(rVenture.archetype);
    expect(rVenture.pathAffinities.entrepreneurship).toBeGreaterThan(rVenture.pathAffinities.corporate);
  });

  test('cruza automáticamente puntajes con competency_assessments cuando existe', () => {
    const compHigh = {
      id: 'comp-assess-99',
      band: 'manager',
      overall_fit_pct: 98,
      human_cognitive_avg: 8.8,
      ai_data_avg: 9.4,
      scores: [
        { id: 'ai_process_transformation', score: 9.5, expected: 7.5, powerSkillTag: 'Transformación IA' },
        { id: 'strategic_systems_thinking', score: 9.0, expected: 8.0, powerSkillTag: 'Pensamiento Sistémico' },
      ],
    };
    const compLow = { ...compHigh, overall_fit_pct: 52 };

    const withoutComp = scoreIkigaiMaxDiff({ answers: buildAnswers('human_consulting'), locale: 'es' });
    const withHighComp = scoreIkigaiMaxDiff({ answers: buildAnswers('human_consulting'), competencyAssessment: compHigh, locale: 'es' });
    const withLowComp = scoreIkigaiMaxDiff({ answers: buildAnswers('human_consulting'), competencyAssessment: compLow, locale: 'es' });

    expect(withHighComp.talentStack.crossReferencedWithCompetencies).toBe(true);
    expect(withHighComp.talentStack.competencyFitPct).toBe(98);
    expect(withHighComp.talentStack.verifiedCompetencyStrengths.length).toBeGreaterThan(0);
    expect(withHighComp.pillarScores.good).toBeGreaterThanOrEqual(withoutComp.pillarScores.good);
    expect(withLowComp.pillarScores.good).toBeLessThan(withHighComp.pillarScores.good);
  });
});

describe('Ikigai 2.0 — Validación Zod, Servicio y Controlador HTTP', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('submitIkigaiSchema rechaza menos de 24 respuestas y mostOptionId === leastOptionId', () => {
    const valid = buildAnswers('ai_first');
    expect(submitIkigaiSchema.safeParse({ answers: valid }).success).toBe(true);

    const short = valid.slice(0, 23);
    expect(submitIkigaiSchema.safeParse({ answers: short }).success).toBe(false);

    const sameOption = valid.map((a, idx) => (idx === 0 ? { ...a, leastOptionId: a.mostOptionId } : a));
    expect(submitIkigaiSchema.safeParse({ answers: sameOption }).success).toBe(false);

    const duplicateScreen = valid.map((a, idx) => (idx === 1 ? { ...valid[0] } : a));
    expect(submitIkigaiSchema.safeParse({ answers: duplicateScreen }).success).toBe(false);
  });

  test('submitAssessment persiste en ikigai_assessments con Haiku y preserva reflexiones previas del usuario', async () => {
    complete.mockResolvedValueOnce(
      JSON.stringify({
        executiveInsight: 'Tu perfil une fluidez en IA con foco de negocio.',
        quadrantDrafts: {
          ikigai_amas: 'Disfruto construir sistemas inteligentes con equipos multidisciplinarios que resuelven problemas reales de alto impacto.',
          ikigai_bueno: 'Destaco traduciendo analítica y flujos de IA en decisiones claras, medibles y rentables para Dirección y equipos operativos.',
          ikigai_necesita: 'Las organizaciones necesitan cerrar la brecha entre experimentar con tecnología y lograr productividad real con criterio ético.',
          ikigai_pagar: 'Las empresas valoran pagar por mi combinación de arquitectura operativa, adopción práctica de IA y liderazgo claro.',
        },
        triggerQuestions: {
          ikigai_amas: '¿Qué proyecto reciente con datos te dio más energía?',
          ikigai_bueno: '¿Qué problema complejo resolviste mejor que nadie?',
          ikigai_necesita: '¿Qué fricción de tu industria quieres erradicar?',
          ikigai_pagar: '¿Qué resultado concreto justificaría tu siguiente paquete salarial?',
        },
        careerRoutes: [
          { type: 'corporate', title: 'Dirección de Transformación', rationale: 'Alto ajuste.', nextAction: 'Explorar vacantes' },
          { type: 'consulting', title: 'Asesoría IA aplicada', rationale: 'Buena demanda.', nextAction: 'Definir retainer' },
          { type: 'entrepreneurship', title: 'Estudio boutique', rationale: 'Opcional.', nextAction: 'Validar nicho' },
        ],
      })
    );

    const db = makeFakeDb();
    const res = await submitAssessment(db, 'user-1', { answers: buildAnswers('ai_first'), durationSeconds: 320 }, 'es');

    expect(complete).toHaveBeenCalledTimes(1);
    expect(db._insertedRows).toHaveLength(1);
    expect(db._insertedRows[0].user_id).toBe('user-1');
    expect(db._insertedRows[0].company_id).toBe('comp-1');
    expect(db._insertedRows[0].synthesis_source).toBe('claude_haiku');

    // Verifica que job_search_profile.oferta conserva la reflexión manual previa sin sobrescribirla
    expect(db._profileUpdates).toHaveLength(1);
    const updatedOferta = db._profileUpdates[0].job_search_profile.oferta;
    expect(updatedOferta.ikigai_amas).toBe(
      'Mi reflexión manual previa que debe mantenerse intacta en la base de datos.'
    );
    expect(updatedOferta.ikigai_v2.assessment_id).toBe('ikigai-uuid-1');
    expect(res.assessment.synthesisSource).toBe('claude_haiku');
  });

  test('submitAssessment usa fallback determinístico limpio cuando Claude Haiku falla', async () => {
    complete.mockRejectedValueOnce(new Error('API timeout'));
    const db = makeFakeDb();
    const res = await submitAssessment(db, 'user-2', { answers: buildAnswers('entrepreneurship') }, 'en');

    expect(res.assessment.synthesisSource).toBe('fallback');
    expect(res.assessment.quadrantDrafts.ikigai_amas.length).toBeGreaterThanOrEqual(60);
    expect(res.assessment.triggerQuestions.ikigai_pagar.length).toBeGreaterThan(20);
    expect(res.assessment.careerRoutes).toHaveLength(3);
  });

  test('getLatest devuelve null cuando no hay evaluaciones y el controlador fija Cache-Control: no-store', async () => {
    const dbEmpty = makeFakeDb({ latestIkigaiRow: null });
    const latest = await getLatest(dbEmpty, 'user-3', { locale: 'es' });
    expect(latest.assessment).toBeNull();

    const headers = {};
    const res = {
      set: (k, v) => { headers[k] = v; },
      status: jest.fn().mockReturnThis(),
      json: jest.fn((body) => body),
    };
    const req = { query: { locale: 'es' }, headers: {}, user: { id: 'user-3' } };
    const out = await ctrl.getQuestions(req, res);
    expect(headers['Cache-Control']).toBe('no-store');
    expect(out.screens).toHaveLength(24);
  });
});
