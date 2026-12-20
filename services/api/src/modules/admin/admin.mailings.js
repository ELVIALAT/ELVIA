// admin.mailings.js — Endpoints del Centro de Control de Mailings y Automatizaciones (/api/admin/mailings).
const express = require('express');
const { z } = require('zod');
const { supabaseAdmin } = require('../../lib/supabase');
const requireStaffPermission = require('../../middleware/requireStaffPermission');
const { validate } = require('../../middleware/validate');
const svc = require('../mailings/mailings.service');
const { AUTOMATION_KEYS } = require('../mailings/mailings.catalog');

const router = express.Router();
const canManageMailings = requireStaffPermission('platform:config_manage');

const updateAutomationSchema = z.object({
  is_enabled: z.boolean().optional(),
  send_day_of_week: z.union([z.coerce.number().int().min(0).max(6), z.null()]).optional(),
  send_hour_utc: z.coerce.number().int().min(0).max(23).optional(),
});

const overrideSchema = z.object({
  mode: z.enum(['inherit', 'on', 'off']),
});

const previewSchema = z.object({
  locale: z.enum(['es', 'en']).default('es'),
  companyId: z.string().uuid().optional().nullable(),
});

const testSendSchema = z.object({
  toEmail: z.string().trim().email('Ingresa un correo electrónico válido.'),
  locale: z.enum(['es', 'en']).default('es'),
  companyId: z.string().uuid().optional().nullable(),
});

const runSchema = z.object({
  dryRun: z.boolean().default(true),
  companyId: z.string().uuid().optional().nullable(),
  batchLimit: z.coerce.number().int().min(1).max(200).optional(),
});

function wrap(fn) {
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Servicio no disponible' });
    }
    try {
      const out = await fn(supabaseAdmin, req);
      return res.json(out);
    } catch (err) {
      if (err?.status && err.status < 500) {
        return res.status(err.status).json({ error: err.message });
      }
      return next(err);
    }
  };
}

router.get('/overview', canManageMailings, wrap((db) => svc.getOverview(db)));

router.patch('/automations/:key', canManageMailings, validate(updateAutomationSchema), wrap((db, req) =>
  svc.updateAutomation(db, {
    key: req.params.key,
    input: req.body,
    actor: { id: req.user?.id, role: req.staffRole || req.user?.role },
    req,
  })
));

router.put('/companies/:companyId/overrides/:key', canManageMailings, validate(overrideSchema), wrap((db, req) => {
  if (!z.string().uuid().safeParse(req.params.companyId).success) {
    throw Object.assign(new Error('ID de empresa inválido.'), { status: 400 });
  }
  return svc.upsertCompanyOverride(db, {
    companyId: req.params.companyId,
    key: req.params.key,
    mode: req.body.mode,
    actor: { id: req.user?.id, role: req.staffRole || req.user?.role },
    req,
  });
}));

router.post('/automations/:key/preview', canManageMailings, validate(previewSchema), wrap(async (db, req) => {
  if (!AUTOMATION_KEYS.includes(req.params.key)) {
    throw Object.assign(new Error('Automatización no válida.'), { status: 404 });
  }
  let company = null;
  if (req.body.companyId) {
    const { data } = await db
      .from('companies')
      .select('id, name, slug, primary_color, default_locale')
      .eq('id', req.body.companyId)
      .maybeSingle();
    company = data || null;
  }
  return svc.buildPreview(req.params.key, { locale: req.body.locale, company });
}));

router.post('/automations/:key/test-send', canManageMailings, validate(testSendSchema), wrap((db, req) =>
  svc.sendTestEmail(db, {
    key: req.params.key,
    toEmail: req.body.toEmail,
    locale: req.body.locale,
    companyId: req.body.companyId || null,
    actor: { id: req.user?.id, role: req.staffRole || req.user?.role },
    req,
  })
));

router.post('/automations/:key/run', canManageMailings, validate(runSchema), wrap((db, req) =>
  svc.runAutomation(db, {
    key: req.params.key,
    dryRun: req.body.dryRun,
    companyId: req.body.companyId || null,
    batchLimit: req.body.batchLimit,
    triggerSource: 'manual',
    executedBy: req.user?.id || null,
  })
));

module.exports = router;
