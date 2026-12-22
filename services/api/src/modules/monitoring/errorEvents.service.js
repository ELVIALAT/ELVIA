// Registro y deduplicación de errores operativos (Cliente / Servidor / Guardián)
// + Diagnóstico IA bajo demanda con tope duro mensual ($1.00 USD/mes).

const crypto = require('node:crypto');
const { scrubPii, sendTelegramAlert } = require('../../platform/alerts/telegram.service');
const { complete } = require('../../platform/ai/complete');
const { TASKS } = require('../../platform/ai/policy');

const AI_TRIAGE_MONTHLY_CAP_USD = 1.0;

function hashUserId(userId) {
  if (!userId) return null;
  const pepper = process.env.AUDIT_HASH_PEPPER || 'elvia-monitoring';
  return crypto.createHash('sha256').update(`${pepper}:${userId}`).digest('hex').slice(0, 24);
}

function sanitizeRoute(rawRoute) {
  const withoutQuery = String(rawRoute || '/').split('?')[0].split('#')[0].trim();
  const safe = scrubPii(withoutQuery || '/').slice(0, 160);
  return safe.startsWith('/') ? safe : `/${safe}`;
}

function sanitizeMessage(rawMsg) {
  return scrubPii(String(rawMsg || 'Error no especificado').replace(/\s+/g, ' ').trim()).slice(0, 500);
}

function computeFingerprint({ source, route, httpStatus, errorCode, message }) {
  const normalizedMsg = sanitizeMessage(message)
    .toLowerCase()
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27}\b/gi, '<uuid>')
    .replace(/\b\d+\b/g, '<n>')
    .slice(0, 160);
  return crypto
    .createHash('sha256')
    .update(`${source}|${route}|${httpStatus || ''}|${errorCode || ''}|${normalizedMsg}`)
    .digest('hex')
    .slice(0, 32);
}

async function recordErrorEvent(db, {
  source = 'server',
  severity = 'error',
  companyId = null,
  userId = null,
  route = '/',
  httpStatus = null,
  errorCode = null,
  message = '',
  status = 'open',
  autoActionTaken = null,
  notifyTelegram = true,
} = {}) {
  const safeSource = ['client', 'server', 'guardian'].includes(source) ? source : 'server';
  const safeSeverity = ['warn', 'error', 'critical'].includes(severity) ? severity : 'error';
  const safeStatus = ['open', 'mitigated', 'resolved'].includes(status) ? status : 'open';
  const safeRoute = sanitizeRoute(route);
  const safeMessage = sanitizeMessage(message);
  const safeCode = errorCode ? scrubPii(String(errorCode)).slice(0, 60) : null;
  const safeHttp = Number.isInteger(httpStatus) ? httpStatus : null;
  const fingerprint = computeFingerprint({
    source: safeSource,
    route: safeRoute,
    httpStatus: safeHttp,
    errorCode: safeCode,
    message: safeMessage,
  });

  let savedRow = null;
  let isNewOpen = false;

  if (db && typeof db.from === 'function') {
    try {
      const nowIso = new Date().toISOString();
      if (safeStatus === 'open') {
        const { data: existing } = await db
          .from('platform_error_events')
          .select('id, occurrences')
          .eq('fingerprint', fingerprint)
          .eq('status', 'open')
          .maybeSingle();

        if (existing?.id) {
          const { data: updated } = await db
            .from('platform_error_events')
            .update({
              occurrences: Number(existing.occurrences || 1) + 1,
              last_seen_at: nowIso,
              ...(autoActionTaken ? { auto_action_taken: String(autoActionTaken).slice(0, 300) } : {}),
            })
            .eq('id', existing.id)
            .select()
            .maybeSingle();
          savedRow = updated || { ...existing, occurrences: Number(existing.occurrences || 1) + 1 };
        }
      }

      if (!savedRow) {
        const { data: inserted, error: insertErr } = await db
          .from('platform_error_events')
          .insert({
            source: safeSource,
            severity: safeSeverity,
            company_id: companyId || null,
            user_hash: hashUserId(userId),
            route: safeRoute,
            http_status: safeHttp,
            error_code: safeCode,
            message: safeMessage,
            fingerprint,
            occurrences: 1,
            first_seen_at: nowIso,
            last_seen_at: nowIso,
            status: safeStatus,
            auto_action_taken: autoActionTaken ? String(autoActionTaken).slice(0, 300) : null,
          })
          .select()
          .maybeSingle();

        if (!insertErr) {
          savedRow = inserted;
          isNewOpen = true;
        }
      }
    } catch {
      // No bloquear ni arrojar errores secundarios desde el logger
    }
  }

  if (notifyTelegram && (safeSeverity === 'error' || safeSeverity === 'critical' || safeStatus === 'mitigated')) {
    const labelMap = {
      client: 'Error en Pantalla (Web)',
      server: 'Error en Servidor (API)',
      guardian: 'Guardián L1 — Acción automática',
    };
    const tgSeverity = safeStatus === 'mitigated' ? 'mitigated' : safeSeverity;
    sendTelegramAlert({
      title: labelMap[safeSource] || 'Alerta ELVIA',
      severity: tgSeverity,
      dedupKey: `err:${fingerprint}`,
      lines: [
        `Ruta: ${safeRoute}${safeHttp ? ` (HTTP ${safeHttp})` : ''}`,
        safeCode ? `Código: ${safeCode}` : null,
        `Detalle: ${safeMessage.slice(0, 180)}`,
        autoActionTaken ? `Acción L1: ${autoActionTaken}` : null,
      ],
    }).catch(() => {});
  }

  return { row: savedRow, fingerprint, isNewOpen };
}

async function getAiTriageMonthlySpend(db) {
  if (!db || typeof db.from !== 'function') return 0;
  try {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const { data, error } = await db
      .from('ai_usage')
      .select('cost_usd')
      .eq('task', TASKS.GUARDIAN_ERROR_TRIAGE)
      .gte('created_at', startOfMonth.toISOString())
      .range(0, 1999);
    if (error || !Array.isArray(data)) return 0;
    return data.reduce((acc, row) => acc + (Number(row?.cost_usd) || 0), 0);
  } catch {
    return 0;
  }
}

async function diagnoseErrorWithAi(db, errorId) {
  const { data: errRow, error } = await db
    .from('platform_error_events')
    .select('id, source, severity, route, http_status, error_code, message, occurrences, auto_action_taken, ai_diagnosis')
    .eq('id', errorId)
    .maybeSingle();

  if (error || !errRow) {
    const notFound = new Error('Evento de error no encontrado');
    notFound.status = 404;
    throw notFound;
  }

  const spentUsd = await getAiTriageMonthlySpend(db);
  if (spentUsd >= AI_TRIAGE_MONTHLY_CAP_USD) {
    const capErr = new Error('Se alcanzó el tope mensual de $1.00 USD para diagnósticos IA del Guardián.');
    capErr.status = 429;
    throw capErr;
  }

  const safeMsg = sanitizeMessage(errRow.message);
  const res = await complete({
    task: TASKS.GUARDIAN_ERROR_TRIAGE,
    maxTokens: 320,
    system: [
      'Eres un ingeniero SRE senior de ELVIA (SaaS B2B React + Node.js/Express + Supabase).',
      'Responde en español neutro (tú), de forma ultra concisa (máximo 4 líneas).',
      'Incluye: (1) causa raíz más probable, (2) impacto en el usuario y (3) primer paso concreto para resolverlo.',
      'No inventes datos personales ni repitas correos.',
    ].join('\n'),
    user: JSON.stringify({
      source: errRow.source,
      severity: errRow.severity,
      route: errRow.route,
      http_status: errRow.http_status,
      error_code: errRow.error_code,
      occurrences: errRow.occurrences,
      auto_action_taken: errRow.auto_action_taken,
      message: safeMsg,
    }),
  });

  const diagnosis = String(res?.text || res?.content || res || '').trim().slice(0, 1200);
  if (diagnosis) {
    await db
      .from('platform_error_events')
      .update({ ai_diagnosis: diagnosis })
      .eq('id', errorId);
  }

  const updatedSpent = await getAiTriageMonthlySpend(db);
  return {
    id: errorId,
    diagnosis,
    monthlySpentUsd: Number(updatedSpent.toFixed(4)),
    capUsd: AI_TRIAGE_MONTHLY_CAP_USD,
  };
}

module.exports = {
  AI_TRIAGE_MONTHLY_CAP_USD,
  hashUserId,
  sanitizeRoute,
  sanitizeMessage,
  computeFingerprint,
  recordErrorEvent,
  getAiTriageMonthlySpend,
  diagnoseErrorWithAi,
};
