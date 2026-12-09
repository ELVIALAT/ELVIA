// Tests unitarios de Plan Semanal ("Mi Semana"), Checklist de Brechas y Weekly Digest ($0 IA)
const {
  getCurrentIsoWeekKey,
  extractActiveBlocks,
  buildWeeklyAgenda,
} = require('../src/modules/competencies/weeklyPlan.builder');
const {
  upsertActionProgress,
  getWeeklyPlan,
  toggleWeeklyCheckin,
  updateDigestPreference,
} = require('../src/modules/competencies/competencies.service');
const { buildWeeklyDigestEmail } = require('../src/platform/email/transactional');
const { runWeeklyDigestJob } = require('../src/modules/competencies/weeklyDigest.job');

const SAMPLE_ASSESSMENT = {
  id: 'assess-w1',
  scores: [
    {
      id: 'ai_process_transformation',
      name: 'Transformación con IA',
      shortName: 'IA Procesos',
      score: 5.5,
      expected: 8.0,
      gap: -2.5,
      actions30Days: ['Acción IA 1', 'Acción IA 2', 'Acción IA 3'],
      starQuestions: ['¿Qué flujo automatizaste?'],
    },
    {
      id: 'data_driven_decisions',
      name: 'Decisiones con Datos',
      shortName: 'Datos KPI',
      score: 6.8,
      expected: 8.0,
      gap: -1.2,
      actions30Days: ['Acción Datos 1', 'Acción Datos 2'],
      starQuestions: ['¿Cómo auditaste tus KPIs?'],
    },
    {
      id: 'strategic_systems_thinking',
      name: 'Pensamiento Sistémico',
      shortName: 'Sistémico',
      score: 8.4,
      expected: 8.0,
      gap: 0.4,
      actions30Days: ['Acción Sistémica 1'],
      starQuestions: ['¿Qué efecto de segundo orden mitigaste?'],
    },
  ],
};

function createChainMock(resolver) {
  const state = {
    table: null,
    op: 'select',
    payload: null,
    filters: [],
    limitVal: null,
  };
  const chain = {
    select() { return chain; },
    insert(p) { state.op = 'insert'; state.payload = p; return chain; },
    upsert(p) { state.op = 'upsert'; state.payload = p; return chain; },
    update(p) { state.op = 'update'; state.payload = p; return chain; },
    eq(col, val) { state.filters.push(['eq', col, val]); return chain; },
    neq(col, val) { state.filters.push(['neq', col, val]); return chain; },
    or(expr) { state.filters.push(['or', expr]); return chain; },
    order() { return chain; },
    limit(n) { state.limitVal = n; return chain; },
    single() { return Promise.resolve(resolver({ ...state, single: true })); },
    maybeSingle() { return Promise.resolve(resolver({ ...state, single: true })); },
    then(onFulfilled, onRejected) {
      return Promise.resolve(resolver(state)).then(onFulfilled, onRejected);
    },
  };
  return {
    from(table) {
      state.table = table;
      return chain;
    },
  };
}

describe('WeeklyPlanBuilder — Horario semanal + Brechas Competencias 2.0', () => {
  test('getCurrentIsoWeekKey calcula formato ISO YYYY-Www', () => {
    expect(getCurrentIsoWeekKey(new Date('2026-12-07T12:00:00Z'))).toBe('2026-W50');
    expect(getCurrentIsoWeekKey(new Date('2026-01-05T12:00:00Z'))).toBe('2026-W02');
  });

  test('extractActiveBlocks ordena días de Lun a Dom y descarta falsos', () => {
    const blocks = extractActiveBlocks({
      'Vie_3pm-5pm': true,
      'Lun_9am-11am': true,
      'Mar_7pm-9pm': false,
      'Mié_11am-1pm': true,
      invalid_day: true,
    });
    expect(blocks.map((b) => b.slotKey)).toEqual(['Lun_9am-11am', 'Mié_11am-1pm', 'Vie_3pm-5pm']);
  });

  test('buildWeeklyAgenda asigna rutina sugerida si el usuario no ha configurado horario', () => {
    const agenda = buildWeeklyAgenda({
      scheduleBlocks: {},
      assessment: SAMPLE_ASSESSMENT,
      locale: 'es',
      weekKey: '2026-W50',
    });
    expect(agenda.hasConfiguredSchedule).toBe(false);
    expect(agenda.totalHoursConfigured).toBe(0);
    expect(agenda.totalCount).toBe(3);
    expect(agenda.slots[0].category).toBe('gap_focus');
    expect(agenda.slots[0].competencyId).toBe('ai_process_transformation');
    expect(agenda.slots[0].guideId).toBe('guide-ai-readiness');
    expect(agenda.slots[1].competencyId).toBe('data_driven_decisions');
    expect(agenda.slots[2].category).toBe('job_search');
  });

  test('buildWeeklyAgenda avanza a la siguiente acción no completada y calcula checkins', () => {
    const agenda = buildWeeklyAgenda({
      scheduleBlocks: {
        'Lun_9am-11am': true,
        'Jue_5pm-7pm': true,
      },
      assessment: SAMPLE_ASSESSMENT,
      actionProgress: [
        { competency_id: 'ai_process_transformation', action_key: 'action_0', completed: true },
      ],
      checkins: [{ slot_key: 'Lun_9am-11am', completed: true }],
      locale: 'en',
      weekKey: '2026-W50',
    });

    expect(agenda.hasConfiguredSchedule).toBe(true);
    expect(agenda.totalHoursConfigured).toBe(4);
    expect(agenda.completedCount).toBe(1);
    expect(agenda.slots[0].dayLabel).toBe('Mon');
    expect(agenda.slots[0].completed).toBe(true);
    expect(agenda.slots[0].actionText).toBe('Acción IA 2');
    expect(agenda.slots[1].category).toBe('job_search');
  });
});

describe('Competencies Service — Checklist, Weekly Plan y Digest Preference', () => {
  test('upsertActionProgress trunca evidencia a 400 chars y hace upsert idempotente', async () => {
    let savedRow = null;
    const db = createChainMock((st) => {
      savedRow = st.payload;
      return { data: st.payload, error: null };
    });

    const note = 'x'.repeat(500);
    const res = await upsertActionProgress(db, 'user-1', {
      assessmentId: 'assess-1',
      competencyId: 'data_literacy',
      actionKey: 'action_0',
      completed: true,
      evidenceNote: note,
    });

    expect(savedRow.evidence_note).toHaveLength(400);
    expect(savedRow.completed_at).toBeTruthy();
    expect(res.action_key).toBe('action_0');
  });

  test('toggleWeeklyCheckin y updateDigestPreference persisten correctamente', async () => {
    const db = createChainMock((st) => {
      if (st.table === 'weekly_plan_checkins') {
        return { data: st.payload, error: null };
      }
      if (st.table === 'profiles' && st.op === 'update') {
        return { data: { weekly_digest_opt_out: st.payload.weekly_digest_opt_out }, error: null };
      }
      return { data: null, error: null };
    });

    const check = await toggleWeeklyCheckin(db, 'user-1', {
      weekKey: '2026-W50',
      slotKey: 'Lun_9am-11am',
      category: 'gap_focus',
      competencyId: 'data_literacy',
      completed: true,
    });
    expect(check.completed).toBe(true);
    expect(check.week_key).toBe('2026-W50');

    const pref = await updateDigestPreference(db, 'user-1', true);
    expect(pref.weeklyDigestOptOut).toBe(true);
  });

  test('getWeeklyPlan integra perfil, última evaluación, acciones y checkins', async () => {
    const db = createChainMock((st) => {
      if (st.table === 'profiles') {
        return {
          data: {
            weekly_digest_opt_out: false,
            job_search_profile: { semana: { bloques: { 'Mar_9am-11am': true } } },
          },
          error: null,
        };
      }
      if (st.table === 'competency_assessments') {
        return { data: [], error: null };
      }
      return { data: [{ slot_key: 'Mar_9am-11am', completed: false }], error: null };
    });

    const plan = await getWeeklyPlan(db, 'user-1', { locale: 'es', weekKey: '2026-W50' });
    expect(plan.weekKey).toBe('2026-W50');
    expect(plan.hasConfiguredSchedule).toBe(true);
    expect(plan.slots[0].day).toBe('Mar');
    expect(plan.weeklyDigestOptOut).toBe(false);
  });
});

describe('WeeklyDigest — Plantilla Email HTML segura y Job Batch ($0 IA)', () => {
  test('buildWeeklyDigestEmail escapa HTML XSS, valida URLs y mantiene español neutro', () => {
    const built = buildWeeklyDigestEmail({
      nombre: '<script>alert(1)</script>Ana',
      locale: 'es',
      weekKey: '2026-W50',
      completedCount: 1,
      totalCount: 3,
      slots: [
        {
          category: 'gap_focus',
          dayLabel: 'Lun',
          time: '9am-11am',
          title: '<b>Brecha</b> IA',
          actionText: 'Piloto <img src=x onerror=alert(1)>',
        },
      ],
      appUrl: 'javascript:alert(1)',
      profileUrl: 'https://elvia.lat/perfil',
    });

    expect(built.subject).toBe('Tu Plan Semanal de Enfoque ELVIA (2026-W50)');
    expect(built.html).not.toContain('<script>');
    expect(built.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;Ana');
    expect(built.html).toContain('href="https://elvia.lat/dashboard"');
    expect(built.html).toContain('href="https://elvia.lat/perfil"');
  });

  test('runWeeklyDigestJob respeta dryRun, capea batchLimit en 200 y aísla errores por usuario', async () => {
    const now = new Date('2026-12-07T08:00:00Z');
    const updatedIds = [];
    let capturedLimit = null;

    const db = createChainMock((st) => {
      if (st.table === 'profiles' && st.op === 'select') {
        capturedLimit = st.limitVal;
        return {
          data: [
            {
              id: 'u-skip-empty',
              email: 'skip@example.com',
              nombre1: 'Sin Uso',
              preferred_locale: 'es',
              job_search_profile: {},
              weekly_digest_opt_out: false,
            },
            {
              id: 'u-ok',
              email: 'ok@example.com',
              nombre1: 'Carlos',
              preferred_locale: 'en',
              job_search_profile: { semana: { bloques: { 'Lun_9am-11am': true } } },
              weekly_digest_opt_out: false,
            },
            {
              id: 'u-fail',
              email: 'fail@example.com',
              nombre1: 'Laura',
              preferred_locale: 'es',
              job_search_profile: { autoconocimiento: { competencias_v2: { completed_at: '2026-12-01T00:00:00Z' } } },
              weekly_digest_opt_out: false,
            },
          ],
          error: null,
        };
      }
      if (st.table === 'profiles' && st.op === 'update') {
        const eqId = st.filters.find((f) => f[1] === 'id')?.[2];
        updatedIds.push(eqId);
        return { data: null, error: null };
      }
      return { data: [], error: null };
    });

    const drySend = jest.fn();
    const dryRes = await runWeeklyDigestJob({
      db,
      sendEmailFn: drySend,
      dryRun: true,
      batchLimit: 999,
      now,
    });
    expect(capturedLimit).toBe(200);
    expect(dryRes).toEqual({
      ok: true,
      dryRun: true,
      weekKey: '2026-W50',
      evaluated: 3,
      sent: 2,
      skipped: 1,
      errors: 0,
    });
    expect(drySend).not.toHaveBeenCalled();

    const realSend = jest.fn(async ({ to }) => {
      if (to === 'fail@example.com') throw new Error('SMTP down');
      return { id: 'msg-1' };
    });
    const realRes = await runWeeklyDigestJob({
      db,
      sendEmailFn: realSend,
      dryRun: false,
      batchLimit: 50,
      now,
    });
    expect(realRes.sent).toBe(1);
    expect(realRes.skipped).toBe(1);
    expect(realRes.errors).toBe(1);
    expect(updatedIds).toEqual(['u-ok']);
  });
});
