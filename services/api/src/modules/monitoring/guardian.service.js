// Guardián L1 (determinístico, $0/mes):
// - Circuit breaker en memoria para proveedores externos de vacantes (Google Jobs, Adzuna, Jooble).
// - Ciclo de salud + auto-mitigación segura (DB, web pública, campañas sending atascadas >30 min,
//   y visibilidad de invitaciones fallidas recientes sin disparar correos duplicados a ciegas).

const { sendTelegramAlert } = require('../../platform/alerts/telegram.service');
const { recordErrorEvent } = require('./errorEvents.service');

const FAILURE_THRESHOLD = 3;
const FAILURE_WINDOW_MS = 5 * 60 * 1000;
const CIRCUIT_OPEN_MS = 15 * 60 * 1000;
const STUCK_CAMPAIGN_MS = 30 * 60 * 1000;
const HEALTH_TIMEOUT_MS = 5000;

const MONITORED_PROVIDERS = ['google_jobs', 'adzuna', 'jooble'];
const circuitState = new Map();

function ensureProviderState(name) {
  if (!circuitState.has(name)) {
    circuitState.set(name, {
      failures: 0,
      firstFailureAt: null,
      openUntil: null,
      lastError: null,
      lastSuccessAt: null,
    });
  }
  return circuitState.get(name);
}

function isProviderCircuitOpen(name, now = Date.now()) {
  const st = circuitState.get(name);
  if (!st || !st.openUntil) return false;
  if (now >= st.openUntil) {
    st.openUntil = null;
    st.failures = 0;
    st.firstFailureAt = null;
    return false;
  }
  return true;
}

function recordProviderSuccess(name, now = Date.now()) {
  const st = ensureProviderState(name);
  st.failures = 0;
  st.firstFailureAt = null;
  st.openUntil = null;
  st.lastError = null;
  st.lastSuccessAt = new Date(now).toISOString();
}

function recordProviderFailure(name, reason = 'error', db = null, now = Date.now()) {
  const st = ensureProviderState(name);
  if (!st.firstFailureAt || now - st.firstFailureAt > FAILURE_WINDOW_MS) {
    st.firstFailureAt = now;
    st.failures = 1;
  } else {
    st.failures += 1;
  }
  st.lastError = String(reason || 'error').slice(0, 140);

  let tripped = false;
  if (st.failures >= FAILURE_THRESHOLD && !st.openUntil) {
    st.openUntil = now + CIRCUIT_OPEN_MS;
    tripped = true;
    const actionMsg = `Circuit breaker abierto 15 min para ${name}; sirviendo caché y otras fuentes sanas.`;
    recordErrorEvent(db, {
      source: 'guardian',
      severity: 'warn',
      route: `/api/jobs/${name}`,
      errorCode: 'PROVIDER_CIRCUIT_OPEN',
      message: `Proveedor de vacantes ${name} con fallos consecutivos (${st.lastError}).`,
      status: 'mitigated',
      autoActionTaken: actionMsg,
      notifyTelegram: true,
    }).catch(() => {});
  }
  return { tripped, failures: st.failures, openUntil: st.openUntil };
}

function getProviderCircuitStates(now = Date.now()) {
  const list = [];
  for (const name of MONITORED_PROVIDERS) {
    const st = ensureProviderState(name);
    const isOpen = Boolean(st.openUntil && now < st.openUntil);
    list.push({
      provider: name,
      state: isOpen ? 'open' : 'closed',
      failures: st.failures,
      openUntil: isOpen ? new Date(st.openUntil).toISOString() : null,
      lastError: st.lastError,
      lastSuccessAt: st.lastSuccessAt,
    });
  }
  return list;
}

function resetProviderCircuits() {
  circuitState.clear();
}

async function runGuardianL1Cycle(db, { triggerType = 'cron', fetchImpl = global.fetch } = {}) {
  const startedAt = Date.now();
  const safeTrigger = triggerType === 'manual' ? 'manual' : 'cron';
  const checks = {
    database: { ok: false, latencyMs: null },
    webFrontend: { ok: false, status: null, latencyMs: null },
    jobProviders: getProviderCircuitStates(),
    stuckCampaigns: { found: 0, recovered: 0 },
    failedInvites24h: { count: 0 },
  };
  const actionsTaken = [];
  let status = 'ok';

  // 1. Chequeo de Base de Datos (Supabase)
  if (db && typeof db.from === 'function') {
    const t0 = Date.now();
    try {
      const { error } = await db.from('companies').select('id').limit(1);
      checks.database = { ok: !error, latencyMs: Date.now() - t0 };
      if (error) status = 'degraded';
    } catch {
      checks.database = { ok: false, latencyMs: Date.now() - t0 };
      status = 'degraded';
    }
  }

  // 2. Chequeo de Frontend público (https://elvia.lat)
  const webUrl = String(process.env.FRONTEND_URL || 'https://elvia.lat').replace(/\/+$/, '');
  const webT0 = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
  try {
    const res = await fetchImpl(webUrl, { method: 'GET', signal: controller.signal });
    checks.webFrontend = { ok: res.ok, status: res.status, latencyMs: Date.now() - webT0 };
    if (!res.ok) status = 'degraded';
  } catch (err) {
    checks.webFrontend = { ok: false, status: null, error: err?.name || 'network_error', latencyMs: Date.now() - webT0 };
    status = 'degraded';
  } finally {
    clearTimeout(timer);
  }

  // 3. Auto-recuperación de campañas comerciales atascadas en 'sending' > 30 min
  if (db && typeof db.from === 'function') {
    try {
      const cutoffIso = new Date(Date.now() - STUCK_CAMPAIGN_MS).toISOString();
      const { data: stuck } = await db
        .from('marketing_campaigns')
        .select('id')
        .eq('status', 'sending')
        .lt('updated_at', cutoffIso)
        .range(0, 49);

      if (Array.isArray(stuck) && stuck.length > 0) {
        checks.stuckCampaigns.found = stuck.length;
        const ids = stuck.map((c) => c.id);
        const { error: updErr } = await db
          .from('marketing_campaigns')
          .update({ status: 'failed', updated_at: new Date().toISOString() })
          .in('id', ids)
          .eq('status', 'sending');
        if (!updErr) {
          checks.stuckCampaigns.recovered = stuck.length;
          actionsTaken.push(`Se desbloquearon ${stuck.length} campaña(s) atascada(s) en estado sending (>30 min).`);
          if (status === 'ok') status = 'mitigated';
        }
      }
    } catch {
      // Tabla opcional o mock sin marketing_campaigns
    }

    // 4. Visibilidad de invitaciones fallidas recientes (últimas 24 h, excluyendo *.elvia.demo)
    try {
      const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: failedRows } = await db
        .from('company_allowlist')
        .select('id, email')
        .eq('delivery_status', 'failed')
        .gte('added_at', since24h)
        .range(0, 99);
      if (Array.isArray(failedRows)) {
        const realFailed = failedRows.filter((r) => !String(r?.email || '').endsWith('.elvia.demo'));
        checks.failedInvites24h.count = realFailed.length;
        if (realFailed.length > 0) {
          actionsTaken.push(`Detectadas ${realFailed.length} invitación(es) real(es) con error de entrega en las últimas 24 h (revisar en Portal HR / Empresas).`);
          if (status === 'ok') status = 'degraded';
        }
      }
    } catch {
      // noop
    }
  }

  // 5. Detectar circuit breakers abiertos en vacantes
  const openCircuits = checks.jobProviders.filter((p) => p.state === 'open');
  if (openCircuits.length > 0 && status === 'ok') {
    status = 'mitigated';
    actionsTaken.push(`Circuit breaker activo en: ${openCircuits.map((c) => c.provider).join(', ')}.`);
  }

  const durationMs = Date.now() - startedAt;
  let telegramNotified = false;
  if (status !== 'ok' || actionsTaken.length > 0) {
    const tg = await sendTelegramAlert({
      title: `Guardián L1 — Estado: ${status.toUpperCase()}`,
      severity: status === 'degraded' ? 'error' : 'mitigated',
      dedupKey: `guardian:${status}:${openCircuits.map((c) => c.provider).join(',')}`,
      lines: [
        `DB: ${checks.database.ok ? 'OK' : 'FALLO'} (${checks.database.latencyMs ?? '-'} ms)`,
        `Web: ${checks.webFrontend.ok ? 'OK' : 'FALLO'} (${checks.webFrontend.status ?? '-'})`,
        checks.failedInvites24h.count > 0 ? `Invitaciones fallidas 24h: ${checks.failedInvites24h.count}` : null,
        ...actionsTaken,
      ],
    });
    telegramNotified = Boolean(tg?.ok);
  }

  const runRecord = {
    trigger_type: safeTrigger,
    status,
    checks,
    actions_taken: actionsTaken,
    telegram_notified: telegramNotified,
    duration_ms: durationMs,
  };

  if (db && typeof db.from === 'function') {
    try {
      await db.from('guardian_runs').insert(runRecord);
    } catch {
      // No romper si la migración aún no corre
    }
  }

  return {
    ok: true,
    ...runRecord,
    executed_at: new Date().toISOString(),
  };
}

module.exports = {
  MONITORED_PROVIDERS,
  isProviderCircuitOpen,
  recordProviderSuccess,
  recordProviderFailure,
  getProviderCircuitStates,
  resetProviderCircuits,
  runGuardianL1Cycle,
};
