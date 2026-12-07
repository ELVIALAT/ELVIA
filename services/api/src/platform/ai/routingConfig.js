const { supabaseAdmin } = require('../../lib/supabase')
const { resolve, ELIGIBLE_VOLUME_TASKS } = require('./policy')
const { estimateCost } = require('./cost/rates')
const geminiProvider = require('./providers/gemini')

const DEFAULT_ROUTING_CONFIG = {
  id: 1,
  mode: 'claude_only',
  volume_model: 'claude-haiku-4-5-20251001',
  auto_downgrade_enabled: false,
  auto_downgrade_threshold_pct: 80,
  auto_downgrade_target_model: 'gemini-2.5-flash-lite',
}

const CACHE_TTL_MS = 60000
let _cache = null

function invalidateRoutingCache() {
  _cache = null
}

function decideEffectiveRoute({
  task,
  baseRoute,
  config = DEFAULT_ROUTING_CONFIG,
  tenantLock = null,
  globalBudgetPct = null,
  geminiReady = false,
}) {
  if (!ELIGIBLE_VOLUME_TASKS.has(task)) {
    return baseRoute
  }
  if (tenantLock === 'claude' || !geminiReady) {
    return baseRoute
  }

  const mode = config?.mode || 'claude_only'
  const volumeModel = String(config?.volume_model || '')
  const targetModel = String(config?.auto_downgrade_target_model || 'gemini-2.5-flash-lite')
  const threshold = Number(config?.auto_downgrade_threshold_pct || 80)

  if (mode === 'hybrid_finops' && volumeModel.startsWith('gemini-')) {
    return {
      ...baseRoute,
      provider: 'gemini',
      model: volumeModel,
    }
  }

  const autoActive = mode === 'auto_budget' || Boolean(config?.auto_downgrade_enabled)
  if (autoActive && Number.isFinite(Number(globalBudgetPct)) && Number(globalBudgetPct) >= threshold) {
    if (targetModel.startsWith('gemini-')) {
      return {
        ...baseRoute,
        provider: 'gemini',
        model: targetModel,
      }
    }
  }

  return baseRoute
}

async function computeGlobalBudgetPct(db) {
  const { data: globalBudget } = await db
    .from('ai_cost_budgets')
    .select('monthly_budget_usd')
    .eq('scope_type', 'global')
    .eq('is_active', true)
    .maybeSingle()

  const monthlyBudget = Number(globalBudget?.monthly_budget_usd || 0)
  if (!Number.isFinite(monthlyBudget) || monthlyBudget <= 0) return null

  const now = new Date()
  const startIso = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)).toISOString()
  const { data: summaryRows, error } = await db.rpc('ai_usage_period_summary', {
    p_start: startIso,
    p_end: now.toISOString(),
  })
  if (error || !Array.isArray(summaryRows)) return null

  let spendUsd = 0
  for (const r of summaryRows) {
    spendUsd += estimateCost({
      model: r.model,
      inputTokens: Number(r.input_tokens || 0),
      outputTokens: Number(r.output_tokens || 0),
      cacheReadTokens: Number(r.cache_read_tokens || 0),
      cacheWriteTokens: Number(r.cache_write_tokens || 0),
    })
  }
  return Math.round((spendUsd / monthlyBudget) * 1000) / 10
}

async function loadRoutingSnapshot(db = supabaseAdmin) {
  if (_cache && _cache.expiresAt > Date.now()) {
    return _cache.snapshot
  }

  if (!db || typeof db.from !== 'function') {
    return { config: { ...DEFAULT_ROUTING_CONFIG }, locksByCompany: new Map(), globalBudgetPct: null }
  }

  try {
    const [cfgRes, compRes, budgetPct] = await Promise.all([
      db.from('ai_routing_config')
        .select('id,mode,volume_model,auto_downgrade_enabled,auto_downgrade_threshold_pct,auto_downgrade_target_model,updated_at')
        .eq('id', 1)
        .maybeSingle(),
      db.from('companies')
        .select('id,ai_provider_lock')
        .eq('ai_provider_lock', 'claude')
        .range(0, 499),
      computeGlobalBudgetPct(db).catch(() => null),
    ])

    const locksByCompany = new Map()
    for (const c of (compRes?.data || [])) {
      if (c?.id && c?.ai_provider_lock) locksByCompany.set(c.id, c.ai_provider_lock)
    }

    const snapshot = {
      config: cfgRes?.data ? { ...DEFAULT_ROUTING_CONFIG, ...cfgRes.data } : { ...DEFAULT_ROUTING_CONFIG },
      locksByCompany,
      globalBudgetPct: budgetPct,
    }
    _cache = { snapshot, expiresAt: Date.now() + CACHE_TTL_MS }
    return snapshot
  } catch {
    return { config: { ...DEFAULT_ROUTING_CONFIG }, locksByCompany: new Map(), globalBudgetPct: null }
  }
}

async function resolveRuntimeRoute(task, { tenantId = null, db = supabaseAdmin } = {}) {
  const baseRoute = resolve(task)
  if (!ELIGIBLE_VOLUME_TASKS.has(task)) return baseRoute

  try {
    const snapshot = await loadRoutingSnapshot(db)
    const tenantLock = tenantId ? (snapshot.locksByCompany.get(tenantId) || null) : null
    return decideEffectiveRoute({
      task,
      baseRoute,
      config: snapshot.config,
      tenantLock,
      globalBudgetPct: snapshot.globalBudgetPct,
      geminiReady: geminiProvider.isReady(),
    })
  } catch {
    return baseRoute
  }
}

module.exports = {
  DEFAULT_ROUTING_CONFIG,
  decideEffectiveRoute,
  loadRoutingSnapshot,
  resolveRuntimeRoute,
  invalidateRoutingCache,
}
