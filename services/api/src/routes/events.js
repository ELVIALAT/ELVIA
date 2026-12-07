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

module.exports = router;
