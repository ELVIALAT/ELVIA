// Tests unitarios para Centro de Control de Mailings y Automatizaciones (Fase 1 + Fase 2).
const {
  AUTOMATION_KEYS,
  CRITICAL_KEYS,
  DEFAULT_SETTINGS,
} = require('../src/modules/mailings/mailings.catalog');
const {
  resolveEnabledCompanies,
  updateAutomation,
  upsertCompanyOverride,
  buildPreview,
  runAutomation,
  runMasterCron,
} = require('../src/modules/mailings/mailings.service');
const {
  buildInactivity14dEmail,
  buildLicenseEnding15dEmail,
  buildHrWeeklyExecutiveDigestEmail,
  buildHrLicenseExpiryAlertEmail,
} = require('../src/platform/email/automations');
const { buildWeeklyDigestEmail } = require('../src/platform/email/transactional');

function createMockDb(seed = {}) {
  const tables = {
    email_automation_settings: (seed.settings || DEFAULT_SETTINGS).map((r) => ({ ...r })),
    companies: (seed.companies || []).map((r) => ({ ...r })),
    company_email_overrides: (seed.overrides || []).map((r) => ({ ...r })),
    email_dispatch_runs: [],
    company_allowlist: (seed.allowlist || []).map((r) => ({ ...r })),
    profiles: (seed.profiles || []).map((r) => ({ ...r })),
    company_contracts: (seed.contracts || []).map((r) => ({ ...r })),
    company_support_tickets: (seed.tickets || []).map((r) => ({ ...r })),
    participant_placements: (seed.placements || []).map((r) => ({ ...r })),
    email_log: (seed.emailLog || []).map((r) => ({ ...r })),
    competency_assessments: [],
    competency_action_progress: [],
    weekly_plan_checkins: [],
    platform_audit_logs: [],
  };

  function makeBuilder(tableName) {
    let rows = [...(tables[tableName] || [])];
    let headOnly = false;
    let countMode = false;
    let pendingOp = null;
    let eqFilters = [];
    let neqFilters = [];

    const applyFilters = (source) => source.filter((r) => {
      for (const [k, v] of eqFilters) {
        if (r[k] !== v) return false;
      }
      for (const [k, v] of neqFilters) {
        if (r[k] === v) return false;
      }
      return true;
    });

    const api = {
      select(_cols, opts = {}) {
        if (opts.count === 'exact') countMode = true;
        if (opts.head) headOnly = true;
        return api;
      },
      eq(k, v) { eqFilters.push([k, v]); return api; },
      neq(k, v) { neqFilters.push([k, v]); return api; },
      in(k, vals) {
        const set = new Set(vals);
        rows = rows.filter((r) => set.has(r[k]));
        return api;
      },
      or() { return api; },
      gte() { return api; },
      order() { return api; },
      range() { return api; },
      limit(n) { rows = rows.slice(0, n); return api; },
      insert(payload) {
        const arr = Array.isArray(payload) ? payload : [payload];
        for (const item of arr) {
          if (tableName === 'email_log') {
            const dup = tables.email_log.find((e) => e.user_id === item.user_id && e.email_type === item.email_type);
            if (dup) {
              pendingOp = { data: null, error: { code: '23505', message: 'duplicate' } };
              return api;
            }
          }
          tables[tableName].push({ id: `${tableName}-${tables[tableName].length + 1}`, created_at: new Date().toISOString(), ...item });
        }
        pendingOp = { data: arr.length === 1 ? arr[0] : arr, error: null };
        return api;
      },
      upsert(payload) {
        const arr = Array.isArray(payload) ? payload : [payload];
        for (const item of arr) {
          const idx = tables[tableName].findIndex(
            (r) => r.company_id === item.company_id && r.automation_key === item.automation_key
          );
          if (idx >= 0) tables[tableName][idx] = { ...tables[tableName][idx], ...item };
          else tables[tableName].push({ ...item });
        }
        pendingOp = { data: arr[0], error: null };
        return api;
      },
      update(patch) {
        const targets = applyFilters(tables[tableName]);
        for (const t of targets) Object.assign(t, patch);
        rows = targets;
        pendingOp = { data: targets[0] || null, error: null };
        return api;
      },
      delete() {
        const remaining = tables[tableName].filter((r) => {
          for (const [k, v] of eqFilters) {
            if (r[k] !== v) return true;
          }
          return false;
        });
        tables[tableName] = remaining;
        pendingOp = { data: null, error: null };
        return api;
      },
      maybeSingle: async () => {
        if (pendingOp) return pendingOp;
        const filtered = applyFilters(rows);
        return { data: filtered[0] || null, error: null };
      },
      single: async () => {
        if (pendingOp) return pendingOp;
        const filtered = applyFilters(rows);
        return { data: filtered[0] || null, error: filtered[0] ? null : { message: 'not found' } };
      },
      then(resolve) {
        if (pendingOp) return resolve(pendingOp);
        const filtered = applyFilters(rows);
        if (headOnly && countMode) return resolve({ data: null, count: filtered.length, error: null });
        return resolve({ data: filtered, count: countMode ? filtered.length : null, error: null });
      },
    };
    return api;
  }

  return {
    tables,
    from: (name) => makeBuilder(name),
  };
}

describe('Centro de Control de Mailings y Automatizaciones', () => {
  test('todos los 9 flujos configurables generan vista previa bilingüe segura (sin ELVIA® y escapando HTML)', () => {
    for (const key of AUTOMATION_KEYS) {
      for (const locale of ['es', 'en']) {
        const out = buildPreview(key, {
          locale,
          company: { name: 'Acme <script>alert(1)</script>', slug: 'acme', primary_color: '#00B4B8' },
        });
        expect(out.subject.length).toBeGreaterThan(5);
        expect(out.html).not.toContain('ELVIA®');
        expect(out.html).not.toContain('<script>');
        expect(out.html).not.toContain("{' '}");
      }
    }
  });

  test('buildWeeklyDigestEmail incluye brechas prioritarias y branding sin typo literal', () => {
    const out = buildWeeklyDigestEmail({
      nombre: 'Alejandro',
      locale: 'es',
      weekKey: '2026-W51',
      completedCount: 2,
      totalCount: 5,
      companyName: 'Telefónica México',
      primaryColor: '#00B4B8',
      topGaps: [{ label: 'IA y Datos', actionsPct: 40 }],
      slots: [{ category: 'gap_focus', dayLabel: 'Lun', time: '09:00', title: 'Sprint', actionText: 'Avanzar' }],
    });
    expect(out.html).toContain('Telefónica México');
    expect(out.html).toContain('IA y Datos');
    expect(out.html).toContain('40%');
    expect(out.html).not.toContain("{' '}");
  });

  test('plantillas Fase 2 renderizan ES y EN correctamente', () => {
    expect(buildInactivity14dEmail({ nombre: 'Ana', locale: 'en', progreso: 50 }).subject).toMatch(/ready/i);
    expect(buildLicenseEnding15dEmail({ nombre: 'Ana', locale: 'es', daysLeft: 12 }).subject).toContain('12');
    const hrDigest = buildHrWeeklyExecutiveDigestEmail({
      hrName: 'Laura',
      locale: 'es',
      companyName: 'Telefónica México',
      weekKey: '2026-W51',
      metrics: { seatCount: 115, activated: 70, pending: 24, expiring48h: 6, available: 15, modules: { autoconocimiento: 57, cv: 51, linkedin: 30 }, placementsTotal: 9, openTickets: 1 },
    });
    expect(hrDigest.html).toContain('115');
    expect(hrDigest.html).toContain('jamás incluye CVs individuales');
    expect(buildHrLicenseExpiryAlertEmail({ hrName: 'Laura', expiringCount: 6, companyName: 'Telefónica México' }).html).toContain('6');
  });

  test('resolveEnabledCompanies soporta global OFF + Forzar ON y global ON + Forzar OFF', async () => {
    const c1 = { id: 'c-1', name: 'Telefónica México', slug: 'telefonica-mx', is_active: true };
    const c2 = { id: 'c-2', name: 'Tec', slug: 'tec-monterrey', is_active: true };

    const db = createMockDb({
      companies: [c1, c2],
      overrides: [{ company_id: 'c-1', automation_key: 'hr_weekly_executive_digest', is_enabled: true }],
    });
    const offGlobal = await resolveEnabledCompanies(db, 'hr_weekly_executive_digest');
    expect(offGlobal.enabledCompanies.map((c) => c.id)).toEqual(['c-1']);

    await updateAutomation(db, {
      key: 'hr_weekly_executive_digest',
      input: { is_enabled: true },
      actor: { id: 'admin-1', role: 'super_admin' },
    });
    await upsertCompanyOverride(db, {
      companyId: 'c-2',
      key: 'hr_weekly_executive_digest',
      mode: 'off',
      actor: { id: 'admin-1', role: 'super_admin' },
    });
    const onGlobal = await resolveEnabledCompanies(db, 'hr_weekly_executive_digest');
    expect(onGlobal.enabledCompanies.map((c) => c.id)).toEqual(['c-1']);
  });

  test('rechaza desactivar o hacer override sobre correos críticos locked_required', async () => {
    const db = createMockDb();
    await expect(updateAutomation(db, { key: CRITICAL_KEYS[0], input: { is_enabled: false }, actor: { id: 'a1' } })).rejects.toThrow();
    await expect(upsertCompanyOverride(db, { companyId: 'c-1', key: CRITICAL_KEYS[1], mode: 'off', actor: { id: 'a1' } })).rejects.toThrow();
  });

  test('hr_weekly_executive_digest respeta dryRun y envía solo métricas agregadas sin PII', async () => {
    const sentEmails = [];
    const now = new Date('2026-12-21T14:00:00Z'); // Lunes
    const db = createMockDb({
      companies: [{ id: 'c-1', name: 'Telefónica México', slug: 'telefonica-mx', primary_color: '#00B4B8', default_locale: 'es', is_active: true }],
      overrides: [{ company_id: 'c-1', automation_key: 'hr_weekly_executive_digest', is_enabled: true }],
      contracts: [{ company_id: 'c-1', seat_count: 115 }],
      allowlist: [
        { id: 'a-1', company_id: 'c-1', status: 'activated' },
        { id: 'a-2', company_id: 'c-1', status: 'pending', activation_deadline: '2026-12-22T14:00:00Z' },
      ],
      profiles: [
        { id: 'hr-1', company_id: 'c-1', role: 'company_admin', email_principal: 'hr1@telefonica-mx.elvia.demo', nombre1: 'Laura', preferred_locale: 'es', suspended: false },
        { id: 'u-1', company_id: 'c-1', role: 'user', email_principal: 'secreto@empresa.com', nombre1: 'JuanPrivado', job_search_profile: { progreso_global: 100, cv_confirmado: true } },
      ],
    });

    const dry = await runAutomation(db, {
      key: 'hr_weekly_executive_digest',
      dryRun: true,
      now,
      sendEmailFn: async (msg) => sentEmails.push(msg),
    });
    expect(dry.evaluated).toBe(1);
    expect(dry.sent).toBe(1);
    expect(sentEmails).toHaveLength(0);

    const real = await runAutomation(db, {
      key: 'hr_weekly_executive_digest',
      dryRun: false,
      now,
      sendEmailFn: async (msg) => sentEmails.push(msg),
    });
    expect(real.sent).toBe(1);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('hr1@telefonica-mx.elvia.demo');
    expect(sentEmails[0].html).not.toContain('JuanPrivado');
    expect(sentEmails[0].html).not.toContain('secreto@empresa.com');
  });

  test('runMasterCron omite flujos semanales fuera del día configurado y flujos apagados', async () => {
    const tuesday = new Date('2026-12-22T14:00:00Z'); // Martes = 2
    const db = createMockDb({
      companies: [{ id: 'c-1', name: 'Telefónica México', slug: 'telefonica-mx', is_active: true }],
      overrides: [{ company_id: 'c-1', automation_key: 'hr_weekly_executive_digest', is_enabled: true }],
    });
    const out = await runMasterCron(db, { dryRun: true, now: tuesday, sendEmailFn: async () => {} });
    const hrWeekly = out.results.find((r) => r.key === 'hr_weekly_executive_digest');
    expect(hrWeekly.skippedReason).toBe('not_scheduled_day');
    const inactivity = out.results.find((r) => r.key === 'participant_inactivity_14d');
    expect(inactivity.skippedReason).toBe('disabled');
  });
});
