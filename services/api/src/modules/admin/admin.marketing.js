const express = require('express')
const { z } = require('zod')
const { supabaseAdmin } = require('../../lib/supabase')
const { validate } = require('../../middleware/validate')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { hasStaffPermission } = require('../identity/staffPermissions')
const { recordAuditEvent } = require('./audit.service')

const keys = ['seo_title', 'seo_meta_description']
const router = express.Router()

router.get('/seo', requireStaffPermission('marketing:view_assigned'), async (_req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('landing_config')
      .select('config_key,config_value')
      .in('config_key', keys)
    if (error) throw error
    res.json(data)
  } catch {
    res.status(503).json({ error: 'No se pudo consultar la configuración SEO.' })
  }
})

router.put(
  '/seo',
  requireStaffPermission('marketing:manage'),
  validate(z.object({ config_key: z.enum(keys), config_value: z.string().max(1000) }).strict()),
  async (req, res) => {
    try {
      const { error } = await supabaseAdmin
        .from('landing_config')
        .upsert({ ...req.body, updated_at: new Date().toISOString() }, { onConflict: 'config_key' })
      if (error) throw error
      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.seo_updated',
          metadata: { config_key: req.body.config_key },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )
      res.json({ ok: true })
    } catch {
      res.status(503).json({ error: 'No se pudo guardar la configuración SEO.' })
    }
  }
)

router.get('/campaigns-summary', requireStaffPermission('marketing:view_assigned'), async (req, res) => {
  try {
    let query = supabaseAdmin
      .from('company_portfolio')
      .select('company_id,name,slug,is_active,has_contract,kam_id,seat_count,activated,pending,expired,available,default_locale')
      .order('name')

    if (req.staffRole === 'kam') {
      query = query.eq('kam_id', req.user.id)
    }

    const { data, error } = await query.range(0, 199)
    if (error) throw error

    const canViewClientIdentity = hasStaffPermission(req.staffRole, 'companies:view_assigned')
    const rawCampaigns = data || []
    const campaigns = canViewClientIdentity
      ? rawCampaigns
      : rawCampaigns.length === 0
        ? []
        : [
            rawCampaigns.reduce(
              (acc, c) => ({
                ...acc,
                seat_count: acc.seat_count + (Number(c.seat_count) || 0),
                activated: acc.activated + (Number(c.activated) || 0),
                pending: acc.pending + (Number(c.pending) || 0),
                expired: acc.expired + (Number(c.expired) || 0),
                available: acc.available + (Number(c.available) || 0),
              }),
              {
                company_id: 'global-b2b-aggregate',
                name: 'Consolidado Global Programas B2B',
                slug: null,
                is_active: true,
                has_contract: true,
                kam_id: null,
                seat_count: 0,
                activated: 0,
                pending: 0,
                expired: 0,
                available: 0,
                default_locale: null,
              }
            ),
          ]

    res.json({
      campaigns,
      canManageMarketing: hasStaffPermission(req.staffRole, 'marketing:manage'),
    })
  } catch {
    res.status(503).json({ error: 'No se pudo consultar el resumen de campañas por cliente.' })
  }
})

module.exports = router
