// admin.config — POST /config: upsert de configuración del sitio (SEO, copy,
// landing). Tabla landing_config, keyed por config_key. Permiso `platform:config_manage`.

const express = require('express')
const auth = require('../../middleware/auth')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { supabaseAdmin } = require('../../lib/supabase')
const { recordAuditEvent } = require('./audit.service')

const router = express.Router()

router.post('/config', auth, requireStaffPermission('platform:config_manage'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  const { config_key, config_value } = req.body

  if (!config_key) {
    return res.status(400).json({ error: 'config_key es requerido' })
  }

  try {
    const { error } = await supabaseAdmin
      .from('landing_config')
      .upsert({ config_key, config_value, updated_at: new Date().toISOString() }, { onConflict: 'config_key' })

    if (error) throw error

    await recordAuditEvent(
      {
        category: 'config',
        action: 'platform.config_updated',
        metadata: { config_key },
        req,
        statusCode: 200,
      },
      { db: supabaseAdmin }
    )

    res.json({ ok: true, message: `Configuración '${config_key}' actualizada.` })
  } catch (err) {
    console.error('[Admin] Error actualizando config:', err?.code || err?.name || 'Error')
    res.status(500).json({ error: 'Error actualizando configuración' })
  }
})

module.exports = router
