// admin.franchises — gestión SuperAdmin del catálogo MVP de Franquicias + kill-switch global.
// Montado bajo admin.routes (auth + requireSuperAdminMFA + auditAdmin); reaplica requireRole('super_admin').
const express = require('express');
const auth = require('../../middleware/auth');
const requireRole = require('../../middleware/requireAdmin');
const { validate } = require('../../middleware/validate');
const { supabaseAdmin } = require('../../lib/supabase');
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

// GET /api/admin/franchises — lista todas las franquicias + estado del kill-switch global
router.get('/franchises', ...superAdmin, async (_req, res) => {
  try {
    const [{ data: list, error }, { data: cfg }] = await Promise.all([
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
    ]);

    if (error && error.code !== '42P01') throw error;
    const enabled = cfg ? String(cfg.config_value).toLowerCase() !== 'false' : true;
    return res.json({ enabled, franchises: list || [] });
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
    const body = req.body;
    const slug = body.slug || toSlug(body.name);
    if (!slug) return res.status(400).json({ error: 'No se pudo generar un slug válido' });

    const row = {
      ...body,
      slug,
      contact_email: body.contact_email || null,
      logo_url: body.logo_url || null,
      info_url: body.info_url || null,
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
    const nowIso = new Date().toISOString();
    const rows = req.body.items.map((item) => ({
      ...item,
      slug: item.slug || toSlug(item.name),
      contact_email: item.contact_email || null,
      logo_url: item.logo_url || null,
      info_url: item.info_url || null,
      created_by: req.user?.id || null,
      updated_at: nowIso,
    }));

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
    const updates = { ...req.body, updated_at: new Date().toISOString() };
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
