// Agregación multidimensional de costo de IA para el dashboard FinOps / Costo IA 2.0.
// Toma las filas agregadas de las RPCs sobre `ai_usage` y computa costos USD con las
// tarifas vigentes en `rates.js`. Módulo 100% puro → testeable sin BD.
const crypto = require('node:crypto');
const { RATES, estimateCost } = require('./rates');

const round6 = (n) => Math.round(Number(n || 0) * 1e6) / 1e6;

let _ephemeralAnonPepper = null;
function anonymizeUserId(rawUserId) {
  const configured = process.env.AUDIT_HASH_PEPPER && process.env.AUDIT_HASH_PEPPER.trim();
  const pepper =
    configured ||
    (_ephemeralAnonPepper ||=
      process.env.NODE_ENV === 'test'
        ? 'jest-ephemeral-anon-pepper-only'
        : crypto.randomBytes(32).toString('hex'));
  return crypto.createHmac('sha256', pepper).update(String(rawUserId)).digest('hex').slice(0, 8);
}

function isTtsRow(r) {
  if (!r) return false;
  return (
    r.provider === 'google_tts' ||
    r.provider === 'openai_tts' ||
    r.model === 'chirp-3-hd' ||
    r.model === 'tts-1' ||
    RATES[r.model]?.unit === 'chars'
  );
}

function maskEmail(rawEmail) {
  if (!rawEmail || typeof rawEmail !== 'string') return '';
  const trimmed = rawEmail.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return '***';
  return `${trimmed[0]}***@${trimmed.slice(atIdx + 1)}`;
}

function computeExtendedTotals(rows = []) {
  let calls = 0;
  let llmCalls = 0;
  let ttsCalls = 0;
  let ttsCharacters = 0;
  let costUsd = 0;
  let llmCostUsd = 0;
  let ttsCostUsd = 0;

  for (const r of rows) {
    if (!r) continue;
    const rowCalls = Number(r.calls || 0);
    const inputTokens = Number(r.input_tokens || 0);
    const outputTokens = Number(r.output_tokens || 0);
    const cacheReadTokens = Number(r.cache_read_tokens || 0);
    const cacheWriteTokens = Number(r.cache_write_tokens || 0);
    const rowCost = estimateCost({
      model: r.model,
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
    });

    calls += rowCalls;
    costUsd += rowCost;

    if (isTtsRow(r)) {
      ttsCalls += rowCalls;
      ttsCharacters += inputTokens;
      ttsCostUsd += rowCost;
    } else {
      llmCalls += rowCalls;
      llmCostUsd += rowCost;
    }
  }

  return {
    calls,
    llmCalls,
    ttsCalls,
    ttsCharacters,
    costUsd: round6(costUsd),
    llmCostUsd: round6(llmCostUsd),
    ttsCostUsd: round6(ttsCostUsd),
  };
}

function aggregateByTenant(rows = [], names = {}) {
  const byTenant = new Map();

  for (const r of rows) {
    const key = r.company_id || '__none__';
    if (!byTenant.has(key)) {
      byTenant.set(key, {
        company_id: r.company_id || null,
        name: names[r.company_id] || null,
        calls: 0, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0,
        costUsd: 0, byModel: [],
      });
    }
    const t = byTenant.get(key);
    const inputTokens = Number(r.input_tokens || 0);
    const outputTokens = Number(r.output_tokens || 0);
    const cacheReadTokens = Number(r.cache_read_tokens || 0);
    const cacheWriteTokens = Number(r.cache_write_tokens || 0);
    const calls = Number(r.calls || 0);
    const costUsd = estimateCost({ model: r.model, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens });

    t.calls += calls;
    t.inputTokens += inputTokens;
    t.outputTokens += outputTokens;
    t.cacheReadTokens += cacheReadTokens;
    t.cacheWriteTokens += cacheWriteTokens;
    t.costUsd += costUsd;
    t.byModel.push({ provider: r.provider, model: r.model, calls, inputTokens, outputTokens, costUsd: round6(costUsd) });
  }

  const tenants = [...byTenant.values()]
    .map(t => ({ ...t, costUsd: round6(t.costUsd) }))
    .sort((a, b) => b.costUsd - a.costUsd);

  const totals = tenants.reduce(
    (acc, t) => ({ calls: acc.calls + t.calls, costUsd: round6(acc.costUsd + t.costUsd) }),
    { calls: 0, costUsd: 0 },
  );

  return { tenants, totals };
}

function aggregateByModel(rows = []) {
  const byModel = new Map();

  for (const r of rows) {
    if (!r) continue;
    const provider = r.provider || 'unknown';
    const model = r.model || 'unknown';
    const key = `${provider}::${model}`;
    const isTts = isTtsRow(r);

    if (!byModel.has(key)) {
      byModel.set(key, {
        provider,
        model,
        unit: isTts ? 'chars' : 'tokens',
        calls: 0,
        inputUnits: 0,
        outputUnits: 0,
        cacheReadUnits: 0,
        cacheWriteUnits: 0,
        costUsd: 0,
      });
    }

    const bucket = byModel.get(key);
    const calls = Number(r.calls || 0);
    const inputTokens = Number(r.input_tokens || 0);
    const outputTokens = Number(r.output_tokens || 0);
    const cacheReadTokens = Number(r.cache_read_tokens || 0);
    const cacheWriteTokens = Number(r.cache_write_tokens || 0);
    const costUsd = estimateCost({ model: r.model, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens });

    bucket.calls += calls;
    bucket.inputUnits += inputTokens;
    bucket.outputUnits += outputTokens;
    bucket.cacheReadUnits += cacheReadTokens;
    bucket.cacheWriteUnits += cacheWriteTokens;
    bucket.costUsd += costUsd;
  }

  return [...byModel.values()]
    .map((m) => ({ ...m, costUsd: round6(m.costUsd) }))
    .sort((a, b) => b.costUsd - a.costUsd || b.calls - a.calls);
}

function aggregateByTask(rows = []) {
  const byTask = new Map();

  for (const r of rows) {
    if (!r) continue;
    const task = r.task || 'unknown';
    if (!byTask.has(task)) {
      byTask.set(task, {
        task,
        calls: 0,
        inputUnits: 0,
        outputUnits: 0,
        costUsd: 0,
      });
    }

    const bucket = byTask.get(task);
    const calls = Number(r.calls || 0);
    const inputTokens = Number(r.input_tokens || 0);
    const outputTokens = Number(r.output_tokens || 0);
    const cacheReadTokens = Number(r.cache_read_tokens || 0);
    const cacheWriteTokens = Number(r.cache_write_tokens || 0);
    const costUsd = estimateCost({ model: r.model, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens });

    bucket.calls += calls;
    bucket.inputUnits += inputTokens;
    bucket.outputUnits += outputTokens;
    bucket.costUsd += costUsd;
  }

  return [...byTask.values()]
    .map((t) => ({ ...t, costUsd: round6(t.costUsd) }))
    .sort((a, b) => b.costUsd - a.costUsd || b.calls - a.calls);
}

function aggregateTopUsers(rows = [], { companyNames = {}, userProfiles = {}, includePii = false } = {}) {
  const byUser = new Map();

  for (const r of rows) {
    if (!r || !r.user_id) continue;
    const uid = String(r.user_id);
    if (!byUser.has(uid)) {
      byUser.set(uid, {
        user_id: uid,
        company_id: r.company_id || null,
        calls: 0,
        inputUnits: 0,
        outputUnits: 0,
        costUsd: 0,
      });
    }

    const u = byUser.get(uid);
    if (!u.company_id && r.company_id) {
      u.company_id = r.company_id;
    }

    const calls = Number(r.calls || 0);
    const inputTokens = Number(r.input_tokens || 0);
    const outputTokens = Number(r.output_tokens || 0);
    const cacheReadTokens = Number(r.cache_read_tokens || 0);
    const cacheWriteTokens = Number(r.cache_write_tokens || 0);
    const costUsd = estimateCost({ model: r.model, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens });

    u.calls += calls;
    u.inputUnits += inputTokens;
    u.outputUnits += outputTokens;
    u.costUsd += costUsd;
  }

  return [...byUser.values()]
    .map((u) => {
      const prof = includePii && userProfiles ? userProfiles[u.user_id] : null;
      const companyId = u.company_id || prof?.company_id || null;
      const companyName = companyId ? companyNames[companyId] || null : null;
      const anonCode = anonymizeUserId(u.user_id);
      const anonLabel = `Participante #${anonCode}`;

      let displayLabel = anonLabel;
      if (includePii && prof) {
        const nombreCompleto = [prof.nombre1, prof.apellido1].filter(Boolean).join(' ').trim();
        const masked = prof.email_principal ? maskEmail(prof.email_principal) : '';
        if (nombreCompleto) {
          displayLabel = masked ? `${nombreCompleto} (${masked})` : nombreCompleto;
        }
      }

      return {
        user_id: includePii ? u.user_id : null,
        company_id: companyId,
        company_name: companyName,
        display_label: displayLabel,
        calls: u.calls,
        inputUnits: u.inputUnits,
        outputUnits: u.outputUnits,
        costUsd: round6(u.costUsd),
      };
    })
    .sort((a, b) => b.costUsd - a.costUsd || b.calls - a.calls);
}

module.exports = {
  isTtsRow,
  maskEmail,
  computeExtendedTotals,
  aggregateByTenant,
  aggregateByModel,
  aggregateByTask,
  aggregateTopUsers,
};
