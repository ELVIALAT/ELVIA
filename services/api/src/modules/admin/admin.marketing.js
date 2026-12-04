const express = require('express')
const { z } = require('zod')
const { supabaseAdmin } = require('../../lib/supabase')
const { validate } = require('../../middleware/validate')
const keys = ['seo_title', 'seo_meta_description']
const router = express.Router()

router.use(async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('administrators').select('id')
      .eq('id', req.user.id).eq('is_active', true).in('role', ['marketing', 'super_admin']).maybeSingle()
    if (error) throw error
    if (!data) return res.status(403).json({ error: 'Se requiere acceso al módulo de Marketing.' })
    next()
  } catch {
    res.status(503).json({ error: 'No se pudo verificar el permiso de Marketing.' })
  }
})

router.get('/seo', async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('landing_config').select('config_key,config_value').in('config_key', keys)
    if (error) throw error
    res.json(data)
  } catch { res.status(503).json({ error: 'No se pudo consultar la configuración SEO.' }) }
})

router.put('/seo', validate(z.object({ config_key: z.enum(keys), config_value: z.string().max(1000) }).strict()), async (req, res) => {
  try {
    const { error } = await supabaseAdmin.from('landing_config').upsert(
      { ...req.body, updated_at: new Date().toISOString() }, { onConflict: 'config_key' })
    if (error) throw error
    res.json({ ok: true })
  } catch { res.status(503).json({ error: 'No se pudo guardar la configuración SEO.' }) }
})

module.exports = router
