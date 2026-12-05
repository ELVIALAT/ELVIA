// routes/public.js — endpoints públicos controlados:
// 1. Detección de idioma por país de conexión sin almacenar IPs (`/locale`).
// 2. Catálogo público publicado de Biblioteca e Infografías (`/content`).
// 3. Baja comercial en 1 clic RFC 8058 (`/marketing/unsubscribe/:token`) sin exponer PII.
// 4. Webhook autenticado e idempotente para captura de Leads B2B Meta / WhatsApp (`/webhooks/leads`).

const crypto = require('node:crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { supabase, supabaseAdmin } = require('../lib/supabase');
const { escapeHtml } = require('../platform/email/client');
const { recordAuditEvent, hashIdentifier } = require('../modules/admin/audit.service');

const router = express.Router();

const SPANISH_COUNTRIES = new Set([
  'AR', 'BO', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'ES', 'GQ',
  'GT', 'HN', 'MX', 'NI', 'PA', 'PE', 'PR', 'PY', 'SV', 'UY', 'VE',
]);

function resolveLocaleFromHeaders(headers = {}) {
  const rawCountry =
    headers['cf-ipcountry'] ||
    headers['x-country'] ||
    headers['x-vercel-ip-country'] ||
    '';

  const country = String(rawCountry).trim().toUpperCase();
  const validCountry = /^[A-Z]{2}$/.test(country) && country !== 'XX' && country !== 'T1'
    ? country
    : null;

  if (validCountry) {
    return {
      country: validCountry,
      defaultLang: SPANISH_COUNTRIES.has(validCountry) ? 'es' : 'en',
    };
  }

  // Sin header de país (ej. desarrollo local o proxy sin geo): usar Accept-Language
  const acceptLang = String(headers['accept-language'] || '').toLowerCase();
  const primary = acceptLang.split(',')[0]?.trim() || '';
  const defaultLang = primary.startsWith('en') ? 'en' : 'es';

  return { country: null, defaultLang };
}

function timingSafeSecretEqual(provided, expected) {
  if (!provided || !expected || typeof provided !== 'string' || typeof expected !== 'string') {
    return false;
  }
  const digestA = crypto.createHash('sha256').update(provided).digest();
  const digestB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
});

router.get('/locale', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(resolveLocaleFromHeaders(req.headers));
});

const PUBLIC_LANDING_EDITIONS = new Set(['editorial', 'executive']);
const PUBLIC_LANDING_FOCUSES = new Set(['hr_corporate', 'exec_transition']);

router.get('/landing-config', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const defaults = {
    seo_title: '',
    seo_meta_description: '',
    landing_edition: 'editorial',
    landing_focus: 'hr_corporate',
  };
  const publicReader = typeof supabase?.from === 'function' ? supabase : supabaseAdmin;
  if (!publicReader) return res.json(defaults);

  try {
    // Lectura de mínimo privilegio con cliente anon sujeto a RLS (`public_read_landing_seo_config`)
    const { data, error } = await publicReader
      .from('landing_config')
      .select('config_key,config_value')
      .in('config_key', ['seo_title', 'seo_meta_description', 'landing_edition', 'landing_focus']);
    if (error) throw error;

    const out = { ...defaults };
    for (const row of data || []) {
      if (row.config_key === 'seo_title') out.seo_title = String(row.config_value || '');
      if (row.config_key === 'seo_meta_description') out.seo_meta_description = String(row.config_value || '');
      if (row.config_key === 'landing_edition' && PUBLIC_LANDING_EDITIONS.has(row.config_value)) {
        out.landing_edition = row.config_value;
      }
      if (row.config_key === 'landing_focus' && PUBLIC_LANDING_FOCUSES.has(row.config_value)) {
        out.landing_focus = row.config_value;
      }
    }
    return res.json(out);
  } catch {
    return res.json(defaults);
  }
});

// Catálogo vivo de piezas publicadas para `/biblioteca` e `/infografias`
router.get('/content', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!supabaseAdmin) return res.json({ items: [] });

  try {
    let q = supabaseAdmin
      .from('marketing_content_items')
      .select('id,kind,slug,category,read_minutes,tags,title_es,title_en,summary_es,summary_en,sections_es,sections_en,infographic_spec,cover_image_url,citations,published_at')
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .order('created_at', { ascending: false });

    if (req.query.kind === 'article' || req.query.kind === 'infographic') {
      q = q.eq('kind', req.query.kind);
    }

    const { data, error } = await q.range(0, 99);
    if (error) throw error;
    return res.json({ items: data || [] });
  } catch {
    return res.status(503).json({ error: 'No se pudo consultar el catálogo editorial.' });
  }
});

// Baja comercial RFC 8058 a prueba de escáneres corporativos (Safe Links / Proofpoint):
// - GET muestra únicamente el formulario de confirmación (NUNCA muta estado en GET).
// - POST ejecuta la baja idempotente (tanto desde el formulario HTML como List-Unsubscribe-Post).
async function markLeadUnsubscribed(token) {
  if (!z.string().uuid().safeParse(token).success) {
    return { valid: false };
  }
  if (!supabaseAdmin) {
    throw new Error('db_unavailable');
  }
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin
    .from('marketing_b2b_leads')
    .update({ unsubscribed_at: now, updated_at: now })
    .eq('unsubscribe_token', token)
    .is('unsubscribed_at', null);
  if (error) throw error;
  return { valid: true };
}

function renderUnsubscribeHtml({ isEn, title, heading, body, confirmActionUrl = null }) {
  const safeTitle = escapeHtml(title);
  const safeHeading = escapeHtml(heading);
  const safeBody = escapeHtml(body);
  const formBlock = confirmActionUrl
    ? `<form method="POST" action="${escapeHtml(confirmActionUrl)}" style="margin-top:24px;"><button type="submit" style="background:#0B1F36;color:#FFFFFF;border:none;border-radius:10px;padding:12px 28px;font-size:14px;font-weight:700;cursor:pointer;">${escapeHtml(isEn ? 'Confirm unsubscribe' : 'Confirmar baja')}</button></form>`
    : '';
  return `<!DOCTYPE html><html lang="${isEn ? 'en' : 'es'}"><head><meta charset="utf-8"><title>${safeTitle}</title></head><body style="margin:0;padding:48px 16px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#0F172A;"><div style="max-width:460px;margin:0 auto;background:#FFFFFF;border-radius:16px;padding:32px;border:1px solid #E2E8F0;text-align:center;"><h1 style="margin:0 0 12px;font-size:22px;color:#0B1F36;">${safeHeading}</h1><p style="margin:0;font-size:15px;line-height:1.6;color:#475569;">${safeBody}</p>${formBlock}</div></body></html>`;
}

router.get('/marketing/unsubscribe/:token', webhookLimiter, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const isEn = String(req.headers['accept-language'] || '').toLowerCase().startsWith('en');
  const token = req.params.token;
  if (!z.string().uuid().safeParse(token).success) {
    return res.status(400).type('html').send(
      renderUnsubscribeHtml({
        isEn,
        title: 'ELVIA',
        heading: isEn ? 'Invalid unsubscribe link' : 'Enlace de baja no válido',
        body: isEn ? 'Please check the link in your email.' : 'Verifica el enlace incluido en tu correo.',
      })
    );
  }
  const actionPath = `/api/public/marketing/unsubscribe/${encodeURIComponent(token)}`;
  return res.status(200).type('html').send(
    renderUnsubscribeHtml({
      isEn,
      title: isEn ? 'Confirm unsubscribe · ELVIA' : 'Confirmar baja · ELVIA',
      heading: isEn ? 'Unsubscribe from commercial emails?' : '¿Deseas darte de baja?',
      body: isEn
        ? 'Click below to stop receiving commercial B2B communications from ELVIA.'
        : 'Haz clic en el botón inferior para dejar de recibir comunicaciones comerciales B2B de ELVIA.',
      confirmActionUrl: actionPath,
    })
  );
});

router.post('/marketing/unsubscribe/:token', webhookLimiter, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const wantsHtml = String(req.headers.accept || '').includes('text/html');
  const isEn = String(req.headers['accept-language'] || '').toLowerCase().startsWith('en');
  try {
    const result = await markLeadUnsubscribed(req.params.token);
    if (!result.valid) {
      if (wantsHtml) {
        return res.status(400).type('html').send(
          renderUnsubscribeHtml({
            isEn,
            title: 'ELVIA',
            heading: isEn ? 'Invalid unsubscribe link' : 'Enlace de baja no válido',
            body: isEn ? 'Please check the link in your email.' : 'Verifica el enlace incluido en tu correo.',
          })
        );
      }
      return res.status(400).json({ error: 'Token inválido' });
    }
    if (wantsHtml) {
      return res.status(200).type('html').send(
        renderUnsubscribeHtml({
          isEn,
          title: isEn ? 'Subscription updated · ELVIA' : 'Preferencias actualizadas · ELVIA',
          heading: isEn ? 'You have been unsubscribed' : 'Baja confirmada',
          body: isEn
            ? 'Your corporate email will no longer receive commercial campaigns from ELVIA.'
            : 'Tu correo corporativo ya no recibirá comunicaciones comerciales de ELVIA.',
        })
      );
    }
    return res.json({ ok: true });
  } catch {
    if (wantsHtml) {
      return res.status(503).type('html').send(
        renderUnsubscribeHtml({
          isEn,
          title: 'ELVIA',
          heading: isEn ? 'Service temporarily unavailable' : 'Servicio temporalmente no disponible',
          body: isEn ? 'Please try again in a few minutes.' : 'Intenta nuevamente en unos minutos.',
        })
      );
    }
    return res.status(503).json({ error: 'Servicio temporalmente no disponible' });
  }
});

// Verificación GET para Meta Lead Ads / WhatsApp Cloud API (fail-closed)
router.get('/webhooks/leads', webhookLimiter, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const configuredVerifyToken = (process.env.MARKETING_WEBHOOK_VERIFY_TOKEN || '').trim();
  if (!configuredVerifyToken) {
    return res.status(503).json({ error: 'Webhook no configurado' });
  }
  const mode = String(req.query['hub.mode'] || '');
  const token = String(req.query['hub.verify_token'] || '');
  const challenge = String(req.query['hub.challenge'] || '').replace(/[^\w.-]/g, '').slice(0, 256);

  if (mode === 'subscribe' && timingSafeSecretEqual(token, configuredVerifyToken) && challenge) {
    return res.status(200).type('text/plain').send(challenge);
  }
  return res.status(403).json({ error: 'Verificación rechazada' });
});

const webhookLeadSchema = z.object({
  company_name: z.string().trim().min(2).max(160),
  contact_name: z.string().trim().min(2).max(140),
  contact_email: z.string().trim().email().max(254).nullable().optional(),
  contact_phone: z.string().trim().max(40).nullable().optional(),
  country: z.string().trim().max(60).nullable().optional(),
  estimated_seats: z.number().int().min(0).max(100000).nullable().optional(),
  source: z.enum(['web_form', 'meta_ads', 'whatsapp', 'linkedin', 'referral', 'event']).default('meta_ads'),
  external_lead_id: z.string().trim().min(1).max(160).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
}).strict();

// Ingesta autenticada e idempotente de Leads B2B (Meta / WhatsApp / Formularios conectados)
router.post('/webhooks/leads', webhookLimiter, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const configuredSecret = (process.env.MARKETING_WEBHOOK_SECRET || '').trim();
  if (!configuredSecret || !supabaseAdmin) {
    return res.status(503).json({ error: 'Webhook comercial no disponible' });
  }

  const providedSecret = String(req.headers['x-elvia-webhook-secret'] || '');
  if (!timingSafeSecretEqual(providedSecret, configuredSecret)) {
    return res.status(401).json({ error: 'Firma o credencial de webhook inválida' });
  }

  const parsed = webhookLeadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Datos de prospecto inválidos' });
  }

  const payload = parsed.data;
  const cleanEmail = payload.contact_email ? payload.contact_email.toLowerCase() : null;

  try {
    const { data, error } = await supabaseAdmin
      .from('marketing_b2b_leads')
      .insert({
        company_name: payload.company_name,
        contact_name: payload.contact_name,
        contact_email: cleanEmail,
        contact_phone: payload.contact_phone || null,
        country: payload.country || null,
        estimated_seats: payload.estimated_seats ?? null,
        source: payload.source,
        stage: 'new',
        external_lead_id: payload.external_lead_id || null,
        notes: payload.notes || null,
      })
      .select('id,source,stage,created_at')
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(200).json({ ok: true, duplicate: true });
      }
      throw error;
    }

    await recordAuditEvent(
      {
        category: 'marketing',
        action: 'marketing.lead_webhook_ingested',
        targetType: 'marketing_lead',
        targetId: data.id,
        metadata: {
          source: payload.source,
          country: payload.country || null,
          contact_email_hash: hashIdentifier(cleanEmail),
        },
        req,
        statusCode: 201,
      },
      { db: supabaseAdmin }
    );

    return res.status(201).json({ ok: true, duplicate: false, leadId: data.id });
  } catch {
    return res.status(503).json({ error: 'No se pudo registrar el prospecto entrante' });
  }
});

module.exports = router;
module.exports.resolveLocaleFromHeaders = resolveLocaleFromHeaders;
module.exports.SPANISH_COUNTRIES = SPANISH_COUNTRIES;
