const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const auth = require('../middleware/auth');
const { supabaseAdmin } = require('../lib/supabase');

// Eventos permitidos — evita que se inserte metadata arbitraria
const ALLOWED_EVENTS = new Set([
  'page_view',
  'waitlist_open',
  'waitlist_submit',
  'waitlist_success',
  'demo_start',
  'demo_complete',
  'cta_click',
]);

const eventsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(200).json({ status: 'throttled' }),
});

/**
 * POST /api/events/track
 * Tracks a sanitized anonymous event from the public landing page.
 * Uses supabaseAdmin because public.landing_events is closed to anon/authenticated via RLS.
 */
router.post('/track', eventsLimiter, async (req, res) => {
  const { event_name, metadata } = req.body || {};

  if (!event_name || !ALLOWED_EVENTS.has(event_name)) {
    return res.status(400).json({ error: 'event_name inválido o no permitido' });
  }

  // Sanitizar metadata: solo guardar claves conocidas, nunca emails ni PII
  const safeMetadata = {};
  const ALLOWED_META_KEYS = ['section', 'button', 'source', 'step'];
  if (metadata && typeof metadata === 'object') {
    for (const key of ALLOWED_META_KEYS) {
      if (metadata[key] !== undefined) safeMetadata[key] = String(metadata[key]).slice(0, 100);
    }
  }

  try {
    const { error } = await supabaseAdmin
      .from('landing_events')
      .insert([{ event_name, metadata: safeMetadata, created_at: new Date().toISOString() }]);

    if (error) throw error;

    res.status(201).json({ status: 'ok' });
  } catch (err) {
    console.error('[Events] Error tracking event:', err?.code || err?.name || 'Error');
    // Silent fail para no romper UX
    res.status(200).json({ status: 'error' });
  }
});

const heartbeatLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || 'anon',
  handler: (_req, res) => res.status(200).json({ ok: true, throttled: true }),
});

/**
 * POST /api/events/session-heartbeat
 * Acumula minutos de uso activo del participante autenticado mediante RPC SECURITY DEFINER.
 */
router.post('/session-heartbeat', auth, heartbeatLimiter, async (req, res) => {
  const rawMinutes = Number.parseInt(req.body?.minutes, 10);
  const minutes = Number.isFinite(rawMinutes) ? Math.min(15, Math.max(1, rawMinutes)) : 5;

  if (!supabaseAdmin || typeof supabaseAdmin.rpc !== 'function') {
    return res.status(200).json({ ok: true, skipped: true });
  }

  try {
    const { error } = await supabaseAdmin.rpc('increment_user_active_minutes', {
      p_user_id: req.user.id,
      p_delta_minutes: minutes,
    });
    if (error) {
      return res.status(200).json({ ok: true, skipped: true });
    }
    return res.status(200).json({ ok: true, minutes });
  } catch {
    return res.status(200).json({ ok: true, skipped: true });
  }
});

const { recordErrorEvent } = require('../modules/monitoring/errorEvents.service');

const SAFE_ROUTE_RE = /^\/[a-zA-Z0-9/_-]{0,120}$/;

function mapPathToModule(pathname) {
  const p = String(pathname || '/').toLowerCase();
  if (p.startsWith('/dashboard')) return 'dashboard';
  if (p.startsWith('/proyecto-laboral') || p.startsWith('/bienvenida')) return 'proyecto_laboral';
  if (p.startsWith('/cv-optimizer') || p.startsWith('/cv-desde-cero')) return 'cv_optimizer';
  if (p.startsWith('/cv-vs-job')) return 'cv_vs_job';
  if (p.startsWith('/mis-cvs') || p.startsWith('/reporte-visual')) return 'mis_cvs';
  if (p.startsWith('/jobs')) return 'jobs';
  if (p.startsWith('/mis-vacantes')) return 'mis_vacantes';
  if (p.startsWith('/pipeline')) return 'pipeline';
  if (p.startsWith('/guia-salarial')) return 'guia_salarial';
  if (p.startsWith('/linkedin-pro')) return 'linkedin_pro';
  if (p.startsWith('/entrevista')) return 'entrevista';
  if (p.startsWith('/finanzas')) return 'finanzas';
  if (p.startsWith('/plan-semanal')) return 'plan_semanal';
  if (p.startsWith('/mis-metricas')) return 'mis_metricas';
  if (p.startsWith('/bienestar')) return 'bienestar';
  if (p.startsWith('/emprendimiento')) return 'emprendimiento';
  if (p.startsWith('/expertos')) return 'expertos';
  if (p.startsWith('/biblioteca') || p.startsWith('/infografias')) return 'biblioteca';
  if (p.startsWith('/ayuda')) return 'ayuda';
  if (p.startsWith('/perfil')) return 'perfil';
  if (p.startsWith('/mi-nuevo-empleo')) return 'mi_nuevo_empleo';
  if (p.startsWith('/empresa-admin') || /\/empresas\/[^/]+\/hr/.test(p)) return 'portal_hr';
  return 'otro';
}

const pageViewLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || 'anon',
  handler: (_req, res) => res.status(200).json({ ok: true, throttled: true }),
});

/**
 * POST /api/events/page-view
 * Registra navegación interna por módulo (sin PII ni contenido privado) para puntos calientes.
 */
router.post('/page-view', auth, pageViewLimiter, async (req, res) => {
  const rawPage = String(req.body?.page || '/').split('?')[0].split('#')[0].trim();
  if (!SAFE_ROUTE_RE.test(rawPage)) {
    return res.status(400).json({ error: 'Ruta inválida' });
  }
  const feature = mapPathToModule(rawPage);

  if (!supabaseAdmin || typeof supabaseAdmin.from !== 'function') {
    return res.status(200).json({ ok: true, skipped: true });
  }

  try {
    const { data: prof } = await supabaseAdmin
      .from('profiles')
      .select('company_id, role')
      .eq('id', req.user.id)
      .maybeSingle();

    await supabaseAdmin.from('user_events').insert({
      user_id: req.user.id,
      event: 'page_view',
      feature,
      page: rawPage,
      metadata: {
        company_id: prof?.company_id || null,
        role: prof?.role || 'user',
      },
    });
    return res.status(201).json({ ok: true, feature });
  } catch {
    return res.status(200).json({ ok: true, skipped: true });
  }
});

const clientErrorLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(202).json({ ok: true, throttled: true }),
});

/**
 * POST /api/events/client-error
 * Reporta errores del navegador (scrubbing anti-PII en servidor) hacia platform_error_events + Telegram.
 */
router.post('/client-error', clientErrorLimiter, async (req, res) => {
  const { route, message, errorCode, httpStatus } = req.body || {};
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'message requerido' });
  }

  let userId = null;
  let companyId = null;
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ') && supabaseAdmin?.auth?.getUser) {
    try {
      const token = authHeader.slice(7).trim();
      const { data } = await supabaseAdmin.auth.getUser(token);
      if (data?.user?.id) {
        userId = data.user.id;
        const { data: prof } = await supabaseAdmin
          .from('profiles')
          .select('company_id')
          .eq('id', userId)
          .maybeSingle();
        companyId = prof?.company_id || null;
      }
    } catch {
      // Continuar de forma anónima si el token expiró
    }
  }

  const parsedStatus = Number.isInteger(httpStatus) && httpStatus >= 400 && httpStatus <= 599
    ? httpStatus
    : null;

  await recordErrorEvent(supabaseAdmin, {
    source: 'client',
    severity: parsedStatus && parsedStatus >= 500 ? 'critical' : 'error',
    companyId,
    userId,
    route: typeof route === 'string' ? route : '/',
    httpStatus: parsedStatus,
    errorCode: typeof errorCode === 'string' ? errorCode : null,
    message,
    notifyTelegram: true,
  });

  return res.status(202).json({ ok: true });
});

module.exports = router;
