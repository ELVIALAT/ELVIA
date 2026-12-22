// Endpoints internos de Monitoreo en Vivo, Telegram y Guardián L1 (/api/admin/monitoring/*).
// - Lectura: requireStaffPermission('platform:health_view') (super_admin, support).
// - Acciones: requireStaffPermission('platform:config_manage') (super_admin).
// - Respuestas siempre con Cache-Control: no-store.

const express = require('express');
const { z } = require('zod');
const { supabaseAdmin } = require('../../lib/supabase');
const requireStaffPermission = require('../../middleware/requireStaffPermission');
const { isTelegramConfigured, sendTelegramAlert } = require('../../platform/alerts/telegram.service');
const {
  AI_TRIAGE_MONTHLY_CAP_USD,
  getAiTriageMonthlySpend,
  diagnoseErrorWithAi,
} = require('../monitoring/errorEvents.service');
const { getProviderCircuitStates, runGuardianL1Cycle } = require('../monitoring/guardian.service');

const router = express.Router();

const MODULE_LABELS = {
  dashboard: 'Inicio / Dashboard',
  proyecto_laboral: 'Autoconocimiento',
  cv_optimizer: 'Optimizar CV',
  cv_vs_job: 'CV vs Vacante',
  mis_cvs: 'Mis Documentos',
  jobs: 'Buscar Vacantes',
  mis_vacantes: 'Mis Vacantes',
  pipeline: 'Pipeline',
  guia_salarial: 'Guía Salarial',
  linkedin_pro: 'LinkedIn® Pro',
  entrevista: 'Simulador de Entrevistas',
  finanzas: 'Finanzas Personales',
  plan_semanal: 'Brechas y Horario',
  mis_metricas: 'Mis Métricas',
  bienestar: 'Bienestar',
  emprendimiento: 'Emprendimiento',
  expertos: 'Mentor Experto',
  biblioteca: 'Biblioteca',
  ayuda: 'Manual de uso',
  perfil: 'Mi Perfil',
  mi_nuevo_empleo: '¡Ya conseguí empleo!',
  portal_hr: 'Portal RR. HH.',
  otro: 'Otras vistas',
};

function maskEmail(email) {
  const s = String(email || '').trim();
  const at = s.indexOf('@');
  if (at <= 1) return '***';
  return `${s[0]}***${s.slice(at)}`;
}

const uuidSchema = z.string().uuid();

router.get('/summary', requireStaffPermission('platform:health_view'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!supabaseAdmin) return res.status(503).json({ error: 'Servicio de monitoreo no disponible' });

  const daysRaw = Number.parseInt(req.query?.days, 10);
  const days = [1, 7, 30].includes(daysRaw) ? daysRaw : 7;
  const companyId = req.query?.companyId && uuidSchema.safeParse(req.query.companyId).success
    ? req.query.companyId
    : null;
  const sinceIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const isSuperAdmin = req.staffRole === 'super_admin';

  try {
    const [companiesRes, profilesRes, eventsRes, errorsRes, runsRes, aiSpentUsd] = await Promise.all([
      supabaseAdmin
        .from('companies')
        .select('id, name, slug')
        .eq('is_active', true)
        .order('name')
        .range(0, 199),
      (() => {
        let q = supabaseAdmin
          .from('profiles')
          .select('id, nombre1, apellido1, email_principal, role, company_id, active_minutes_total, last_active_at')
          .order('last_active_at', { ascending: false, nullsFirst: false })
          .range(0, 499);
        if (companyId) q = q.eq('company_id', companyId);
        return q;
      })(),
      supabaseAdmin
        .from('user_events')
        .select('user_id, event, feature, page, metadata, created_at')
        .gte('created_at', sinceIso)
        .order('created_at', { ascending: false })
        .range(0, 1999),
      (() => {
        let q = supabaseAdmin
          .from('platform_error_events')
          .select('*')
          .order('last_seen_at', { ascending: false })
          .range(0, 49);
        if (companyId) q = q.eq('company_id', companyId);
        return q;
      })(),
      supabaseAdmin
        .from('guardian_runs')
        .select('*')
        .order('created_at', { ascending: false })
        .range(0, 9),
      getAiTriageMonthlySpend(supabaseAdmin),
    ]);

    const companies = Array.isArray(companiesRes?.data) ? companiesRes.data : [];
    const companyMap = new Map(companies.map((c) => [c.id, c.name]));

    const profiles = Array.isArray(profilesRes?.data) ? profilesRes.data : [];
    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    const allowedUserIds = companyId ? new Set(profiles.map((p) => p.id)) : null;

    const rawEvents = Array.isArray(eventsRes?.data) ? eventsRes.data : [];
    const events = allowedUserIds
      ? rawEvents.filter((ev) => allowedUserIds.has(ev.user_id) || ev?.metadata?.company_id === companyId)
      : rawEvents;

    // Puntos calientes por módulo
    const featureStats = new Map();
    const lastByUser = new Map();
    const activeUsersInEvents = new Set();

    for (const ev of events) {
      if (ev.user_id) {
        activeUsersInEvents.add(ev.user_id);
        if (!lastByUser.has(ev.user_id)) {
          lastByUser.set(ev.user_id, {
            feature: ev.feature || 'otro',
            label: MODULE_LABELS[ev.feature] || ev.feature || 'Otras vistas',
            page: ev.page || '/',
            at: ev.created_at,
          });
        }
      }
      const key = ev.feature || 'otro';
      if (!featureStats.has(key)) {
        featureStats.set(key, {
          feature: key,
          label: MODULE_LABELS[key] || key,
          views: 0,
          users: new Set(),
        });
      }
      const entry = featureStats.get(key);
      entry.views += 1;
      if (ev.user_id) entry.users.add(ev.user_id);
    }

    const totalViews = events.length;
    const hotspots = Array.from(featureStats.values())
      .map((item) => ({
        feature: item.feature,
        label: item.label,
        views: item.views,
        uniqueUsers: item.users.size,
        pct: totalViews > 0 ? Math.round((item.views / totalViews) * 100) : 0,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 14);

    // Actividad reciente (en ventana de días o con last_active_at reciente)
    const sinceMs = Date.parse(sinceIso);
    const activeProfiles = profiles.filter((p) => {
      const lastActiveMs = p.last_active_at ? Date.parse(p.last_active_at) : 0;
      return lastActiveMs >= sinceMs || activeUsersInEvents.has(p.id);
    });

    const recentActivity = activeProfiles
      .map((p) => {
        const lastEv = lastByUser.get(p.id);
        const fullName = [p.nombre1, p.apellido1].filter(Boolean).join(' ').trim();
        return {
          userId: p.id,
          name: fullName || (isSuperAdmin ? p.email_principal : 'Participante'),
          email: isSuperAdmin ? p.email_principal : maskEmail(p.email_principal),
          role: p.role || 'user',
          companyId: p.company_id || null,
          companyName: companyMap.get(p.company_id) || '—',
          activeMinutes: Number(p.active_minutes_total || 0),
          lastActiveAt: lastEv?.at || p.last_active_at || null,
          lastFeature: lastEv?.label || '—',
          lastPage: lastEv?.page || '—',
        };
      })
      .sort((a, b) => Date.parse(b.lastActiveAt || 0) - Date.parse(a.lastActiveAt || 0))
      .slice(0, 30);

    const avgActiveMinutes = activeProfiles.length > 0
      ? Math.round(activeProfiles.reduce((s, p) => s + Number(p.active_minutes_total || 0), 0) / activeProfiles.length)
      : 0;

    const errors = errorsRes?.error || !Array.isArray(errorsRes?.data) ? [] : errorsRes.data;
    const openErrors = errors.filter((e) => e.status === 'open').length;
    const mitigatedErrors = errors.filter((e) => e.status === 'mitigated').length;
    const recentRuns = runsRes?.error || !Array.isArray(runsRes?.data) ? [] : runsRes.data;

    // Enriquecer errores con nombre de empresa
    const enrichedErrors = errors.map((e) => ({
      ...e,
      companyName: e.company_id ? (companyMap.get(e.company_id) || 'Empresa') : 'Global',
    }));

    return res.json({
      windowDays: days,
      companyId,
      companies,
      kpis: {
        activeUsers: activeProfiles.length,
        totalViews,
        avgActiveMinutes,
        openErrors,
        mitigatedErrors,
      },
      hotspots,
      recentActivity,
      errors: enrichedErrors,
      guardian: {
        telegramConfigured: isTelegramConfigured(),
        circuitStates: getProviderCircuitStates(),
        recentRuns,
        aiMonthlySpentUsd: Number(aiSpentUsd.toFixed(4)),
        aiMonthlyCapUsd: AI_TRIAGE_MONTHLY_CAP_USD,
      },
    });
  } catch (err) {
    console.error('[Monitoring] summary error:', err?.code || err?.name || 'Error');
    return res.status(500).json({ error: 'No se pudo cargar el monitoreo en vivo.' });
  }
});

router.post('/errors/:id/resolve', requireStaffPermission('platform:config_manage'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const id = req.params.id;
  if (!uuidSchema.safeParse(id).success) return res.status(400).json({ error: 'ID inválido' });
  try {
    const { error } = await supabaseAdmin
      .from('platform_error_events')
      .update({
        status: 'resolved',
        resolved_by: req.user?.id || null,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) return res.status(500).json({ error: 'No se pudo actualizar el error.' });
    return res.json({ ok: true, id });
  } catch {
    return res.status(500).json({ error: 'No se pudo actualizar el error.' });
  }
});

router.post('/errors/:id/diagnose', requireStaffPermission('platform:config_manage'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const id = req.params.id;
  if (!uuidSchema.safeParse(id).success) return res.status(400).json({ error: 'ID inválido' });
  try {
    const result = await diagnoseErrorWithAi(supabaseAdmin, id);
    return res.json({ ok: true, ...result });
  } catch (err) {
    const status = err?.status || 500;
    return res.status(status).json({ error: status < 500 ? err.message : 'No se pudo generar el diagnóstico IA.' });
  }
});

router.post('/telegram/test', requireStaffPermission('platform:config_manage'), async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!isTelegramConfigured()) {
    return res.status(400).json({
      ok: false,
      error: 'Configura TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID en Railway (ELVIA-PROD) para enviar alertas.',
    });
  }
  const result = await sendTelegramAlert({
    title: 'Prueba de alerta — ELVIA Monitoreo en Vivo',
    severity: 'success',
    force: true,
    lines: [
      'Tu canal de alertas Telegram está conectado correctamente.',
      'Recibirás avisos sin PII ante errores 5xx, activaciones B2B y acciones del Guardián L1.',
    ],
  });
  if (!result.ok) {
    return res.status(502).json({ ok: false, error: 'Telegram no confirmó el envío. Revisa el token y chat ID.' });
  }
  return res.json({ ok: true });
});

router.post('/guardian/run', requireStaffPermission('platform:config_manage'), async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const result = await runGuardianL1Cycle(supabaseAdmin, { triggerType: 'manual' });
    return res.json(result);
  } catch {
    return res.status(500).json({ ok: false, error: 'No se pudo ejecutar el Guardián L1.' });
  }
});

module.exports = router;
