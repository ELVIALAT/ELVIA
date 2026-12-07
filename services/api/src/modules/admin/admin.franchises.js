// admin.franchises — gestión SuperAdmin del catálogo MVP de Franquicias + kill-switch global.
// Montado bajo admin.routes (auth + requireSuperAdminMFA + auditAdmin); reaplica requireRole('super_admin').
const express = require('express');
const auth = require('../../middleware/auth');
const requireRole = require('../../middleware/requireAdmin');
const { validate } = require('../../middleware/validate');
const { supabaseAdmin } = require('../../lib/supabase');
const {
  LATAM_US_COUNTRIES,
  resolveCountryMeta,
  getFxRates,
  toUsd,
} = require('../../platform/fx/rates.service');
const {
  franchisePayload,
  franchiseUpdate,
  franchiseBulk,
  franchisesConfig,
} = require('../entrepreneurship/entrepreneurship.schemas');

const router = express.Router();
const superAdmin = [auth, requireRole('super_admin')];

function toSlug(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

function normalizeFranchiseMonetaryFields(body, fxRates) {
  const out = { ...body };
  const countryMeta = body.country ? resolveCountryMeta(body.country) : null;
  if (countryMeta) {
    out.country = countryMeta.code;
  }

  const currency = body.currency_code || countryMeta?.currency || 'USD';
  if (body.currency_code !== undefined || body.country !== undefined) {
    out.currency_code = currency;
  }

  if (body.city !== undefined) {
    out.city = body.city ? String(body.city).trim() : null;
  }

  if (body.investment_min_local != null) {
    const computedUsd = toUsd(body.investment_min_local, currency, fxRates);
    if (body.investment_min_usd == null && computedUsd != null) {
      out.investment_min_usd = Math.round(computedUsd);
    }
  } else if (body.investment_min_usd != null) {
    out.investment_min_usd = Math.round(Number(body.investment_min_usd));
    if (out.investment_min_local === undefined) {
      out.investment_min_local = out.investment_min_usd;
      out.currency_code = body.currency_code || 'USD';
    }
  }

  if (body.investment_max_local != null) {
    const computedUsd = toUsd(body.investment_max_local, currency, fxRates);
    if (body.investment_max_usd == null && computedUsd != null) {
      out.investment_max_usd = Math.round(computedUsd);
    }
  } else if (body.investment_max_usd != null) {
    out.investment_max_usd = Math.round(Number(body.investment_max_usd));
    if (out.investment_max_local === undefined) {
      out.investment_max_local = out.investment_max_usd;
      out.currency_code = body.currency_code || 'USD';
    }
  }

  return out;
}

// GET /api/admin/franchises — lista todas las franquicias + estado del kill-switch global + FX diario
router.get('/franchises', ...superAdmin, async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const [{ data: list, error }, { data: cfg }, fx] = await Promise.all([
      supabaseAdmin
        .from('franchises')
        .select('*')
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: false })
        .range(0, 199),
      supabaseAdmin
        .from('landing_config')
        .select('config_value')
        .eq('config_key', 'franchises_enabled')
        .maybeSingle(),
      getFxRates(),
    ]);

    if (error && error.code !== '42P01') throw error;
    const enabled = cfg ? String(cfg.config_value).toLowerCase() !== 'false' : true;
    return res.json({
      enabled,
      franchises: list || [],
      fx,
      countries: LATAM_US_COUNTRIES,
    });
  } catch (err) {
    console.error('[admin/franchises GET]', err.message);
    return res.status(500).json({ error: 'Error consultando el catálogo de franquicias' });
  }
});

// PATCH /api/admin/franchises-config — kill-switch global del módulo de Franquicias
router.patch('/franchises-config', ...superAdmin, validate(franchisesConfig), async (req, res) => {
  try {
    const enabled = Boolean(req.body.enabled);
    const { error } = await supabaseAdmin
      .from('landing_config')
      .upsert(
        { config_key: 'franchises_enabled', config_value: String(enabled), updated_at: new Date().toISOString() },
        { onConflict: 'config_key' },
      );
    if (error) throw error;
    return res.json({ ok: true, enabled });
  } catch (err) {
    console.error('[admin/franchises-config PATCH]', err.message);
    return res.status(500).json({ error: 'Error actualizando visibilidad de franquicias' });
  }
});

// POST /api/admin/franchises — crear franquicia
router.post('/franchises', ...superAdmin, validate(franchisePayload), async (req, res) => {
  try {
    const fx = await getFxRates();
    const normalized = normalizeFranchiseMonetaryFields(req.body, fx.rates);
    const slug = normalized.slug || toSlug(normalized.name);
    if (!slug) return res.status(400).json({ error: 'No se pudo generar un slug válido' });

    const row = {
      ...normalized,
      slug,
      contact_email: normalized.contact_email || null,
      logo_url: normalized.logo_url || null,
      info_url: normalized.info_url || null,
      created_by: req.user?.id || null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabaseAdmin
      .from('franchises')
      .insert(row)
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Ya existe una franquicia con ese slug.' });
      throw error;
    }
    return res.status(201).json({ franchise: data });
  } catch (err) {
    console.error('[admin/franchises POST]', err.message);
    return res.status(500).json({ error: 'Error creando la franquicia' });
  }
});

// POST /api/admin/franchises/bulk — importación masiva (preparada para catálogo AMF)
router.post('/franchises/bulk', ...superAdmin, validate(franchiseBulk), async (req, res) => {
  try {
    const fx = await getFxRates();
    const nowIso = new Date().toISOString();
    const rows = req.body.items.map((item) => {
      const normalized = normalizeFranchiseMonetaryFields(item, fx.rates);
      return {
        ...normalized,
        slug: normalized.slug || toSlug(normalized.name),
        contact_email: normalized.contact_email || null,
        logo_url: normalized.logo_url || null,
        info_url: normalized.info_url || null,
        created_by: req.user?.id || null,
        updated_at: nowIso,
      };
    });

    const { data, error } = await supabaseAdmin
      .from('franchises')
      .upsert(rows, { onConflict: 'slug' })
      .select('id, name, slug');

    if (error) throw error;
    return res.status(201).json({ imported: (data || []).length, franchises: data || [] });
  } catch (err) {
    console.error('[admin/franchises/bulk POST]', err.message);
    return res.status(500).json({ error: 'Error importando franquicias' });
  }
});

// PATCH /api/admin/franchises/:id — actualizar o activar/desactivar franquicia
router.patch('/franchises/:id', ...superAdmin, validate(franchiseUpdate), async (req, res) => {
  try {
    const fx = await getFxRates();
    const updates = {
      ...normalizeFranchiseMonetaryFields(req.body, fx.rates),
      updated_at: new Date().toISOString(),
    };
    if (updates.contact_email === '') updates.contact_email = null;
    const { data, error } = await supabaseAdmin
      .from('franchises')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      if (error.code === 'PGRST116') return res.status(404).json({ error: 'Franquicia no encontrada' });
      throw error;
    }
    return res.json({ franchise: data });
  } catch (err) {
    console.error('[admin/franchises PATCH]', err.message);
    return res.status(500).json({ error: 'Error actualizando la franquicia' });
  }
});

// DELETE /api/admin/franchises/:id — eliminar franquicia
router.delete('/franchises/:id', ...superAdmin, async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('franchises')
      .delete()
      .eq('id', req.params.id);
    if (error) throw error;
    return res.json({ ok: true });
  } catch (err) {
    console.error('[admin/franchises DELETE]', err.message);
    return res.status(500).json({ error: 'Error eliminando la franquicia' });
  }
});

module.exports = router;
