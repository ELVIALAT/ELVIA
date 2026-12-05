// admin.revenue — Módulo FinOps de Revenue, Facturación B2B, Gastos Operativos (OPEX) y P&L Mensual.
// Permisos:
//   - `revenue:view`   (`super_admin`, `finance`) → lectura de P&L, contratos financieros y OPEX.
//   - `revenue:manage` (`super_admin`, `finance`) → actualización monetaria de contratos, CRUD OPEX y clonación recurrente.
// Confidencialidad: jamás expone montos contractuales a `kam`, `customer_success`, `support` ni `marketing`.

const express = require('express')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const { validate } = require('../../middleware/validate')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { hasStaffPermission } = require('../identity/staffPermissions')
const { supabaseAdmin } = require('../../lib/supabase')
const { estimateCost } = require('../../platform/ai/cost/rates')
const { recordAuditEvent } = require('./audit.service')
const {
  EXPENSE_CATEGORIES,
  CURRENCIES,
  BILLING_FREQUENCIES,
  PAYMENT_STATUSES,
  round2,
  parsePeriodMonth,
  computeFinancialSummary,
} = require('./finopsMath')

const router = express.Router()

async function fetchPeriodSummaryStrict(args, db = supabaseAdmin) {
  if (!db || typeof db.rpc !== 'function') {
    return []
  }
  const r = await Promise.resolve(db.rpc('ai_usage_period_summary', args))
  if (r?.error) {
    console.error(
      '[admin.revenue] ai_usage_period_summary error:',
      r.error.code || r.error.name || 'RPC_ERR'
    )
    throw r.error
  }
  return r?.data || []
}

function isValidIsoCalendarDate(str) {
  if (typeof str !== 'string') return false
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim())
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return false
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
}

const optionalIsoDateSchema = z.preprocess(
  (v) => {
    if (v === undefined) return undefined
    if (v === null) return null
    if (typeof v === 'string' && v.trim() === '') return null
    return typeof v === 'string' ? v.trim() : v
  },
  z
    .string()
    .refine(isValidIsoCalendarDate, { message: 'Fecha inválida (esperado YYYY-MM-DD).' })
    .nullable()
    .optional()
)

const periodMonthSchema = z
  .string()
  .transform((val, ctx) => {
    const parsed = parsePeriodMonth(val)
    if (!parsed) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Periodo mensual inválido (esperado YYYY-MM).' })
      return z.NEVER
    }
    return parsed.periodMonthDate
  })

const companyIdParamSchema = z.object({ companyId: z.string().uuid() })
const expenseIdParamSchema = z.object({ id: z.string().uuid() })

const contractFinancialPatchSchema = z
  .object({
    billing_currency: z.enum(CURRENCIES).optional(),
    contract_value_local: z.number().min(0).max(100000000).optional(),
    fx_rate_to_usd: z.number().positive().max(1000000).optional(),
    contract_value_usd: z.number().min(0).max(100000000).optional(),
    billing_frequency: z.enum(BILLING_FREQUENCIES).optional(),
    payment_status: z.enum(PAYMENT_STATUSES).optional(),
    amount_paid_usd: z.number().min(0).max(100000000).optional(),
    invoice_issued_on: optionalIsoDateSchema,
    payment_due_on: optionalIsoDateSchema,
    paid_on: optionalIsoDateSchema,
    finance_notes: z.preprocess(
      (v) => {
        if (v === undefined) return undefined
        if (v === null) return null
        if (typeof v === 'string') {
          const t = v.trim()
          return t === '' ? null : t
        }
        return v
      },
      z.string().max(1000).nullable().optional()
    ),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Debes enviar al menos un campo financiero para actualizar.',
  })

const expenseCreateSchema = z
  .object({
    period_month: periodMonthSchema,
    category: z.enum(EXPENSE_CATEGORIES),
    vendor_or_concept: z.string().trim().min(2).max(160),
    currency: z.enum(CURRENCIES).optional().default('USD'),
    amount_local: z.number().min(0).max(100000000).optional(),
    amount_usd: z.number().min(0).max(100000000),
    is_recurring: z.boolean().optional().default(false),
    notes: z.preprocess(
      (v) => {
        if (v === undefined || v === null) return null
        if (typeof v === 'string') {
          const t = v.trim()
          return t === '' ? null : t
        }
        return v
      },
      z.string().max(500).nullable().optional()
    ),
  })
  .strict()

const expensePatchSchema = z
  .object({
    period_month: periodMonthSchema.optional(),
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    vendor_or_concept: z.string().trim().min(2).max(160).optional(),
    currency: z.enum(CURRENCIES).optional(),
    amount_local: z.number().min(0).max(100000000).optional(),
    amount_usd: z.number().min(0).max(100000000).optional(),
    is_recurring: z.boolean().optional(),
    notes: z.preprocess(
      (v) => {
        if (v === undefined) return undefined
        if (v === null) return null
        if (typeof v === 'string') {
          const t = v.trim()
          return t === '' ? null : t
        }
        return v
      },
      z.string().max(500).nullable().optional()
    ),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar el gasto.',
  })

const cloneRecurringSchema = z
  .object({
    target_month: z.string().min(1),
  })
  .strict()

const CONTRACT_FINOPS_SELECT = [
  'company_id',
  'kam_id',
  'seat_count',
  'bonus_seats',
  'license_days',
  'activation_calendar_days',
  'contract_starts_on',
  'contract_ends_on',
  'billing_currency',
  'contract_value_local',
  'fx_rate_to_usd',
  'contract_value_usd',
  'billing_frequency',
  'payment_status',
  'amount_paid_usd',
  'invoice_issued_on',
  'payment_due_on',
  'paid_on',
  'finance_notes',
  'companies:company_id(id,name,slug,is_active)',
].join(',')

router.get('/revenue/summary', auth, requireStaffPermission('revenue:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Supabase service role no configurado' })
  }

  const rawMonth = req.query.month
  const monthMeta = parsePeriodMonth(rawMonth)
  if (!monthMeta) {
    return res.status(400).json({ error: 'Parámetro month inválido. Usa el formato YYYY-MM.' })
  }

  try {
    const [contractsRes, expensesRes, aiPeriodRows] = await Promise.all([
      supabaseAdmin
        .from('company_contracts')
        .select(CONTRACT_FINOPS_SELECT)
        .range(0, 499),
      supabaseAdmin
        .from('finance_expenses')
        .select('*')
        .eq('period_month', monthMeta.periodMonthDate)
        .order('created_at', { ascending: false })
        .range(0, 499),
      fetchPeriodSummaryStrict(
        { p_from: monthMeta.monthStartIso, p_to: monthMeta.nextMonthStartIso },
        supabaseAdmin
      ),
    ])

    if (contractsRes?.error) throw contractsRes.error
    if (expensesRes?.error) throw expensesRes.error

    const aiCostByCompany = {}
    let globalAiCostMonthUsd = 0
    for (const r of aiPeriodRows) {
      if (!r) continue
      const rowCost = estimateCost({
        model: r.model,
        inputTokens: Number(r.input_tokens || 0),
        outputTokens: Number(r.output_tokens || 0),
        cacheReadTokens: Number(r.cache_read_tokens || 0),
        cacheWriteTokens: Number(r.cache_write_tokens || 0),
      })
      globalAiCostMonthUsd += rowCost
      if (r.company_id) {
        aiCostByCompany[r.company_id] = (aiCostByCompany[r.company_id] || 0) + rowCost
      }
    }

    const expenses = expensesRes?.data || []
    const summary = computeFinancialSummary({
      contracts: contractsRes?.data || [],
      aiCostByCompany,
      globalAiCostMonthUsd,
      expenses,
      monthMeta,
      todayStr: new Date().toISOString().slice(0, 10),
    })

    return res.json({
      month: monthMeta.month,
      canManageRevenue: hasStaffPermission(req.staffRole, 'revenue:manage'),
      kpis: summary.kpis,
      contracts: summary.contracts,
      expenses,
      opexByCategory: summary.opexByCategory,
    })
  } catch (err) {
    console.error('[admin.revenue] GET summary error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudo consultar el estado de resultados (P&L)' })
  }
})

router.patch(
  '/revenue/contracts/:companyId',
  auth,
  requireStaffPermission('revenue:manage'),
  validate(companyIdParamSchema, 'params'),
  validate(contractFinancialPatchSchema),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }

    const { companyId } = req.params
    const body = req.body
    const patch = { ...body }

    if (
      patch.contract_value_usd === undefined &&
      patch.contract_value_local !== undefined &&
      patch.fx_rate_to_usd !== undefined
    ) {
      patch.contract_value_usd = round2(Number(patch.contract_value_local) * Number(patch.fx_rate_to_usd))
    } else if (patch.contract_value_usd !== undefined) {
      patch.contract_value_usd = round2(patch.contract_value_usd)
    }

    if (patch.contract_value_local !== undefined) {
      patch.contract_value_local = round2(patch.contract_value_local)
    }
    if (patch.amount_paid_usd !== undefined) {
      patch.amount_paid_usd = round2(patch.amount_paid_usd)
    }

    try {
      const { data: existing, error: findErr } = await supabaseAdmin
        .from('company_contracts')
        .select('company_id,billing_currency,contract_value_local,fx_rate_to_usd,contract_value_usd,amount_paid_usd')
        .eq('company_id', companyId)
        .maybeSingle()

      if (findErr) throw findErr
      if (!existing) {
        return res.status(404).json({ error: 'Contrato no encontrado para esta empresa.' })
      }

      const effCurrency = patch.billing_currency || existing.billing_currency || 'USD'
      if (effCurrency === 'USD' && patch.fx_rate_to_usd === undefined && patch.billing_currency === 'USD') {
        patch.fx_rate_to_usd = 1
      }

      const hasLocalOrFxInput =
        patch.contract_value_local !== undefined || patch.fx_rate_to_usd !== undefined
      const effLocal = patch.contract_value_local !== undefined
        ? patch.contract_value_local
        : Number(existing.contract_value_local || 0)
      const effFx = patch.fx_rate_to_usd !== undefined
        ? patch.fx_rate_to_usd
        : Number(existing.fx_rate_to_usd || 1)
      const computedUsd = round2(effLocal * effFx)

      if (hasLocalOrFxInput && patch.contract_value_usd === undefined) {
        patch.contract_value_usd = computedUsd
      } else if (patch.contract_value_usd !== undefined && effLocal > 0 && Math.abs(patch.contract_value_usd - computedUsd) > 1) {
        return res.status(400).json({
          error: 'El monto USD no coincide con la conversión del monto local por el tipo de cambio.',
        })
      }

      const effectiveValueUsd = patch.contract_value_usd !== undefined
        ? patch.contract_value_usd
        : round2(Number(existing.contract_value_usd || 0))
      const effectivePaidUsd = patch.amount_paid_usd !== undefined
        ? patch.amount_paid_usd
        : round2(Number(existing.amount_paid_usd || 0))

      if (effectiveValueUsd > 0 && effectivePaidUsd > effectiveValueUsd) {
        return res.status(400).json({
          error: 'El monto pagado en USD no puede superar el valor total del contrato en USD.',
        })
      }

      const { data: contract, error } = await supabaseAdmin
        .from('company_contracts')
        .update(patch)
        .eq('company_id', companyId)
        .select('*')
        .maybeSingle()

      if (error) throw error
      if (!contract) {
        return res.status(404).json({ error: 'Contrato no encontrado para esta empresa.' })
      }

      await recordAuditEvent(
        {
          category: 'finance',
          action: 'finance.contract_updated',
          companyId,
          targetType: 'company_contract',
          targetId: companyId,
          metadata: {
            billing_currency: contract.billing_currency || patch.billing_currency || null,
            contract_value_usd: Number(contract.contract_value_usd ?? patch.contract_value_usd ?? 0),
            billing_frequency: contract.billing_frequency || patch.billing_frequency || null,
            payment_status: contract.payment_status || patch.payment_status || null,
            amount_paid_usd: Number(contract.amount_paid_usd ?? patch.amount_paid_usd ?? 0),
          },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )

      return res.json({ ok: true, contract })
    } catch (err) {
      console.error('[admin.revenue] PATCH contract error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudo actualizar la información financiera del contrato' })
    }
  }
)

router.post(
  '/revenue/expenses',
  auth,
  requireStaffPermission('revenue:manage'),
  validate(expenseCreateSchema),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }

    const body = req.body
    const amountUsd = round2(body.amount_usd)
    const amountLocal = round2(body.amount_local !== undefined ? body.amount_local : amountUsd)

    const payload = {
      period_month: body.period_month,
      category: body.category,
      vendor_or_concept: body.vendor_or_concept,
      currency: body.currency || 'USD',
      amount_local: amountLocal,
      amount_usd: amountUsd,
      is_recurring: Boolean(body.is_recurring),
      notes: body.notes || null,
      created_by: req.user.id,
    }

    try {
      const { data: expense, error } = await supabaseAdmin
        .from('finance_expenses')
        .insert(payload)
        .select('*')
        .single()

      if (error) throw error

      await recordAuditEvent(
        {
          category: 'finance',
          action: 'finance.expense_created',
          targetType: 'finance_expense',
          targetId: expense?.id || null,
          metadata: {
            period_month: payload.period_month,
            category: payload.category,
            amount_usd: payload.amount_usd,
            is_recurring: payload.is_recurring,
          },
          req,
          statusCode: 201,
        },
        { db: supabaseAdmin }
      )

      return res.status(201).json({ ok: true, expense })
    } catch (err) {
      if (err?.code === '23505') {
        return res.status(409).json({
          error: 'Ya existe un gasto recurrente con la misma categoría y concepto en este periodo.',
        })
      }
      console.error('[admin.revenue] POST expense error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudo registrar el gasto operativo' })
    }
  }
)

router.patch(
  '/revenue/expenses/:id',
  auth,
  requireStaffPermission('revenue:manage'),
  validate(expenseIdParamSchema, 'params'),
  validate(expensePatchSchema),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }

    const patch = {
      ...req.body,
      updated_at: new Date().toISOString(),
    }
    if (patch.amount_usd !== undefined) patch.amount_usd = round2(patch.amount_usd)
    if (patch.amount_local !== undefined) patch.amount_local = round2(patch.amount_local)

    try {
      const { data: expense, error } = await supabaseAdmin
        .from('finance_expenses')
        .update(patch)
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle()

      if (error) throw error
      if (!expense) {
        return res.status(404).json({ error: 'Gasto operativo no encontrado.' })
      }

      await recordAuditEvent(
        {
          category: 'finance',
          action: 'finance.expense_updated',
          targetType: 'finance_expense',
          targetId: expense.id,
          metadata: {
            period_month: expense.period_month,
            category: expense.category,
            amount_usd: Number(expense.amount_usd || 0),
            is_recurring: Boolean(expense.is_recurring),
          },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )

      return res.json({ ok: true, expense })
    } catch (err) {
      if (err?.code === '23505') {
        return res.status(409).json({
          error: 'Ya existe un gasto recurrente con la misma categoría y concepto en este periodo.',
        })
      }
      console.error('[admin.revenue] PATCH expense error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudo actualizar el gasto operativo' })
    }
  }
)

router.delete(
  '/revenue/expenses/:id',
  auth,
  requireStaffPermission('revenue:manage'),
  validate(expenseIdParamSchema, 'params'),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }

    try {
      const { data: deleted, error } = await supabaseAdmin
        .from('finance_expenses')
        .delete()
        .eq('id', req.params.id)
        .select('id,period_month,category,amount_usd')
        .maybeSingle()

      if (error) throw error
      if (!deleted) {
        return res.status(404).json({ error: 'Gasto operativo no encontrado.' })
      }

      await recordAuditEvent(
        {
          category: 'finance',
          action: 'finance.expense_deleted',
          targetType: 'finance_expense',
          targetId: deleted.id,
          metadata: {
            period_month: deleted.period_month,
            category: deleted.category,
            amount_usd: Number(deleted.amount_usd || 0),
          },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )

      return res.json({ ok: true })
    } catch (err) {
      console.error('[admin.revenue] DELETE expense error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudo eliminar el gasto operativo' })
    }
  }
)

router.post(
  '/revenue/expenses/clone-recurring',
  auth,
  requireStaffPermission('revenue:manage'),
  validate(cloneRecurringSchema),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }

    const monthMeta = parsePeriodMonth(req.body.target_month)
    if (!monthMeta) {
      return res.status(400).json({ error: 'target_month inválido. Usa el formato YYYY-MM.' })
    }

    try {
      const [prevRes, currentRes] = await Promise.all([
        supabaseAdmin
          .from('finance_expenses')
          .select('*')
          .eq('period_month', monthMeta.prevPeriodMonthDate)
          .eq('is_recurring', true)
          .range(0, 499),
        supabaseAdmin
          .from('finance_expenses')
          .select('category,vendor_or_concept')
          .eq('period_month', monthMeta.periodMonthDate)
          .range(0, 499),
      ])

      if (prevRes?.error) throw prevRes.error
      if (currentRes?.error) throw currentRes.error

      const existingKeys = new Set(
        (currentRes?.data || []).map(
          (r) => `${r.category}::${String(r.vendor_or_concept || '').trim().toLowerCase()}`
        )
      )

      const toInsert = []
      for (const r of prevRes?.data || []) {
        if (!r) continue
        const key = `${r.category}::${String(r.vendor_or_concept || '').trim().toLowerCase()}`
        if (existingKeys.has(key)) continue
        existingKeys.add(key)

        toInsert.push({
          period_month: monthMeta.periodMonthDate,
          category: r.category,
          vendor_or_concept: r.vendor_or_concept,
          currency: r.currency || 'USD',
          amount_local: round2(r.amount_local),
          amount_usd: round2(r.amount_usd),
          is_recurring: true,
          notes: r.notes || null,
          created_by: req.user.id,
        })
      }

      if (toInsert.length > 0) {
        const { error: insErr } = await supabaseAdmin.from('finance_expenses').insert(toInsert)
        if (insErr) throw insErr
      }

      await recordAuditEvent(
        {
          category: 'finance',
          action: 'finance.recurring_cloned',
          metadata: {
            source_month: monthMeta.prevPeriodMonthDate,
            target_month: monthMeta.periodMonthDate,
            clonedCount: toInsert.length,
          },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )

      return res.json({ ok: true, clonedCount: toInsert.length })
    } catch (err) {
      if (err?.code === '23505') {
        return res.status(409).json({
          error: 'Los gastos recurrentes ya fueron clonados para este mes.',
        })
      }
      console.error('[admin.revenue] clone-recurring error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudieron clonar los gastos recurrentes' })
    }
  }
)

module.exports = router
