import React, { useCallback, useEffect, useState } from 'react'
import {
  ArrowClockwise,
  BellRinging,
  Buildings,
  ChartLineUp,
  CheckCircle,
  CurrencyDollar,
  Lightning,
  ListChecks,
  PencilSimple,
  Plus,
  Robot,
  ShieldCheck,
  SpeakerHigh,
  Trash,
  UsersThree,
  Warning,
  X,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import SectionHeading from '../shared/SectionHeading'
import Badge from '../shared/Badge'
import { hasStaffPermission } from '../../../features/staff/permissions'

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
const RANGES = [7, 30, 90]

const fmtUsd = (n) => {
  const v = Number(n || 0)
  if (v > 0 && v < 0.01) return `$${v.toFixed(6)}`
  return `$${v.toFixed(4)}`
}

const fmtBudgetUsd = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const fmtNum = (n) => Number(n || 0).toLocaleString('es-MX')

const PROVIDER_LABELS = {
  claude: 'Anthropic Claude',
  gemini: 'Google Gemini (Pago)',
  deepseek: 'DeepSeek',
  google_tts: 'Google Cloud TTS',
  openai_tts: 'OpenAI TTS',
}

const SUB_TABS = [
  { id: 'tenants', label: 'Por Tenant', icon: Buildings },
  { id: 'models', label: 'Por Modelo y Voz TTS', icon: Robot },
  { id: 'tasks', label: 'Por Tarea', icon: ListChecks },
  { id: 'users', label: 'Top Usuarios', icon: UsersThree },
  { id: 'budgets', label: 'Presupuestos y Alertas', icon: BellRinging },
  { id: 'routing', label: 'Motor IA y Reglas FinOps', icon: Lightning },
]

const INITIAL_BUDGET_FORM = {
  scope_type: 'global',
  company_id: '',
  monthly_budget_usd: '',
  alert_email: '',
  notify_70: true,
  notify_90: true,
  notify_100: true,
}

const AiCostTab = ({
  db,
  API_URL = DEFAULT_API_URL,
  theme = 'dark',
  role = 'super_admin',
  refreshSignal = 0,
}) => {
  const isLight = theme === 'light'
  const canManageBudgets = hasStaffPermission(role, 'ai_cost:manage')

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [days, setDays] = useState(30)
  const [subTab, setSubTab] = useState('tenants')

  // Budget management state (super_admin only)
  const [companies, setCompanies] = useState([])
  const [showBudgetModal, setShowBudgetModal] = useState(false)
  const [budgetForm, setBudgetForm] = useState(INITIAL_BUDGET_FORM)
  const [savingBudget, setSavingBudget] = useState(false)
  const [checkingAlerts, setCheckingAlerts] = useState(false)
  const [deletingBudgetId, setDeletingBudgetId] = useState(null)

  // AI Routing FinOps state
  const [routingData, setRoutingData] = useState(null)
  const [routingForm, setRoutingForm] = useState({
    mode: 'claude_only',
    volume_model: 'claude-haiku-4-5-20251001',
    auto_downgrade_enabled: false,
    auto_downgrade_threshold_pct: 80,
    auto_downgrade_target_model: 'gemini-2.5-flash-lite',
  })
  const [loadingRouting, setLoadingRouting] = useState(false)
  const [savingRouting, setSavingRouting] = useState(false)
  const [lockingCompanyId, setLockingCompanyId] = useState(null)

  const getToken = useCallback(async () => {
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const fetchCost = useCallback(async (d = days) => {
    setLoading(true)
    setError('')
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/ai-cost?days=${d}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`)
      setData(json)
    } catch (err) {
      console.error('Error fetching ai-cost:', err)
      setError(err?.message || 'No se pudo cargar el costo de IA')
      toast.error('No se pudo cargar el costo de IA')
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [API_URL, days, getToken])

  useEffect(() => {
    fetchCost(days)
  }, [days, fetchCost, refreshSignal])

  const fetchRouting = useCallback(async () => {
    setLoadingRouting(true)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/ai-cost/routing`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`)
      setRoutingData(json)
      if (json?.config) {
        setRoutingForm({
          mode: json.config.mode || 'claude_only',
          volume_model: json.config.volume_model || 'claude-haiku-4-5-20251001',
          auto_downgrade_enabled: Boolean(json.config.auto_downgrade_enabled),
          auto_downgrade_threshold_pct: Number(json.config.auto_downgrade_threshold_pct || 80),
          auto_downgrade_target_model: json.config.auto_downgrade_target_model || 'gemini-2.5-flash-lite',
        })
      }
    } catch (err) {
      toast.error(err?.message || 'No se pudo cargar Motor IA')
    } finally {
      setLoadingRouting(false)
    }
  }, [API_URL, getToken])

  useEffect(() => {
    if (subTab === 'routing') {
      fetchRouting()
    }
  }, [subTab, fetchRouting, refreshSignal])

  const handleSaveRouting = async (e) => {
    e.preventDefault()
    if (!canManageBudgets || savingRouting) return
    setSavingRouting(true)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/ai-cost/routing`, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...routingForm,
          auto_downgrade_threshold_pct: Number(routingForm.auto_downgrade_threshold_pct),
        }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'No se pudo guardar el router IA')
      toast.success('Reglas de Motor IA actualizadas')
      await fetchRouting()
    } catch (err) {
      toast.error(err?.message || 'Error guardando reglas del Motor IA')
    } finally {
      setSavingRouting(false)
    }
  }

  const handleToggleCompanyLock = async (company) => {
    if (!canManageBudgets || lockingCompanyId) return
    const nextLock = company.ai_provider_lock === 'claude' ? null : 'claude'
    setLockingCompanyId(company.id)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/ai-cost/routing/company-lock/${company.id}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ai_provider_lock: nextLock }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'No se pudo actualizar candado')
      setRoutingData((prev) => ({
        ...(prev || {}),
        companies: (prev?.companies || []).map((c) =>
          c.id === company.id ? { ...c, ai_provider_lock: nextLock } : c
        ),
      }))
      toast.success(nextLock ? `${company.name} fijado a 100% Claude` : `${company.name} liberado a reglas globales`)
    } catch (err) {
      toast.error(err?.message || 'Error actualizando candado del cliente')
    } finally {
      setLockingCompanyId(null)
    }
  }

  const loadCompaniesForBudget = useCallback(async () => {
    if (!canManageBudgets) return
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/companies`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const json = await res.json().catch(() => null)
      const list = Array.isArray(json) ? json : (json?.companies || [])
      setCompanies(list)
    } catch {
      // Silencioso: el usuario puede reintentar si falla
    }
  }, [API_URL, canManageBudgets, getToken])

  const openBudgetForm = (existingBudget = null) => {
    if (!canManageBudgets) return
    if (existingBudget) {
      setBudgetForm({
        scope_type: existingBudget.scope_type || 'global',
        company_id: existingBudget.company_id || '',
        monthly_budget_usd: String(existingBudget.monthly_budget_usd ?? ''),
        alert_email: existingBudget.alert_email || '',
        notify_70: existingBudget.notify_70 !== false,
        notify_90: existingBudget.notify_90 !== false,
        notify_100: existingBudget.notify_100 !== false,
      })
    } else {
      setBudgetForm(INITIAL_BUDGET_FORM)
    }
    setShowBudgetModal(true)
    loadCompaniesForBudget()
  }

  const handleSaveBudget = async (e) => {
    e.preventDefault()
    if (!canManageBudgets) return
    if (budgetForm.scope_type === 'company' && !budgetForm.company_id) {
      toast.error('Selecciona una empresa para el presupuesto por tenant')
      return
    }
    setSavingBudget(true)
    try {
      const token = await getToken()
      const payload = {
        scope_type: budgetForm.scope_type,
        company_id: budgetForm.scope_type === 'company' ? budgetForm.company_id : null,
        monthly_budget_usd: Number(budgetForm.monthly_budget_usd),
        alert_email: budgetForm.alert_email.trim() || null,
        notify_70: Boolean(budgetForm.notify_70),
        notify_90: Boolean(budgetForm.notify_90),
        notify_100: Boolean(budgetForm.notify_100),
      }
      const res = await fetch(`${API_URL}/api/admin/ai-cost/budgets`, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'No se pudo guardar el presupuesto')
      toast.success('Presupuesto guardado')
      setShowBudgetModal(false)
      await fetchCost(days)
    } catch (err) {
      toast.error(err?.message || 'Error guardando presupuesto')
    } finally {
      setSavingBudget(false)
    }
  }

  const handleDeleteBudget = async (budgetId) => {
    if (!canManageBudgets) return
    setDeletingBudgetId(budgetId)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/ai-cost/budgets/${budgetId}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'No se pudo eliminar el presupuesto')
      toast.success('Presupuesto eliminado')
      await fetchCost(days)
    } catch (err) {
      toast.error(err?.message || 'Error eliminando presupuesto')
    } finally {
      setDeletingBudgetId(null)
    }
  }

  const handleCheckAlertsNow = async () => {
    if (!canManageBudgets) return
    setCheckingAlerts(true)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/ai-cost/budgets/check`, {
        method: 'POST',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'No se pudieron evaluar las alertas')
      const rawAlerts = json?.alertsTriggered ?? json?.notified ?? json?.alertsSent ?? 0
      const notified = Array.isArray(rawAlerts) ? rawAlerts.length : Number(rawAlerts || 0)
      toast.success(
        notified > 0
          ? `Evaluación completada: ${notified} alerta(s) enviada(s)`
          : 'Presupuestos evaluados sin nuevos umbrales superados'
      )
      await fetchCost(days)
    } catch (err) {
      toast.error(err?.message || 'Error evaluando alertas')
    } finally {
      setCheckingAlerts(false)
    }
  }

  const tenants = Array.isArray(data?.tenants) ? data.tenants : []
  const byModel = Array.isArray(data?.byModel) ? data.byModel : []
  const byTask = Array.isArray(data?.byTask) ? data.byTask : []
  const topUsers = Array.isArray(data?.topUsers) ? data.topUsers : []
  const budgetsStatus = Array.isArray(data?.budgetsStatus) ? data.budgetsStatus : []
  const totals = data?.totals || { calls: 0, costUsd: 0 }

  const globalBudget = budgetsStatus.find((b) => b.scope_type === 'global')

  // Theme tokens
  const cardSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900 shadow-sm'
    : 'bg-[#111827] border-slate-800 text-slate-100 shadow-2xl'
  const subSurface = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-800'
    : 'bg-slate-950/60 border-slate-800 text-slate-100'
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400'
  const inputCls = isLight
    ? 'w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/40'
    : 'w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-sm text-white font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/40'
  const tableHeadCls = isLight
    ? 'bg-slate-50 border-b border-slate-200 text-slate-500'
    : 'bg-slate-900/60 border-b border-slate-800 text-slate-400'
  const rowDivideCls = isLight ? 'divide-y divide-slate-200' : 'divide-y divide-slate-800/70'

  const kpiCards = [
    {
      key: 'cost',
      label: 'Costo Total Estimado',
      value: fmtUsd(totals.costUsd),
      sub: `LLM ${fmtUsd(totals.llmCostUsd ?? totals.costUsd)} · Voz TTS ${fmtUsd(totals.ttsCostUsd ?? 0)}`,
      icon: CurrencyDollar,
      color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      key: 'llm',
      label: 'Llamadas LLM',
      value: fmtNum(totals.llmCalls ?? totals.calls),
      sub: `Últimos ${days}d`,
      icon: Lightning,
      color: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
    },
    {
      key: 'tts',
      label: 'Voz Chirp 3 HD / TTS',
      value: `${fmtNum(totals.ttsCharacters ?? 0)} chars`,
      sub: `${fmtNum(totals.ttsCalls ?? 0)} síntesis de voz`,
      icon: SpeakerHigh,
      color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      key: 'budget',
      label: 'Presupuesto Global MTD',
      value: globalBudget ? `${Number(globalBudget.utilization_pct ?? 0).toFixed(1)}%` : 'Sin definir',
      sub: globalBudget
        ? `$${fmtBudgetUsd(globalBudget.mtd_spend_usd)} / $${fmtBudgetUsd(globalBudget.monthly_budget_usd)} USD`
        : 'Sin presupuesto global activo',
      icon: BellRinging,
      color:
        globalBudget && Number(globalBudget.utilization_pct || 0) >= 90
          ? 'text-rose-400 bg-rose-500/10 border-rose-500/20'
          : globalBudget && Number(globalBudget.utilization_pct || 0) >= 70
            ? 'text-amber-400 bg-amber-500/10 border-amber-500/20'
            : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
  ]

  const getProgressColor = (pct) => {
    const val = Number(pct || 0)
    if (val >= 90) return 'bg-rose-500'
    if (val >= 70) return 'bg-amber-500'
    return 'bg-emerald-500'
  }

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl">
      <SectionHeading
        title="Costo de IA 2.0"
        subtitle="FinOps LLM + Voz Chirp 3 HD, desglose por tarea, privacidad de usuarios y presupuestos"
        icon={ChartLineUp}
      >
        <div className="flex items-center gap-2">
          <div
            className={`flex items-center gap-1 border rounded-2xl p-1 ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'
            }`}
          >
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setDays(r)}
                className={`text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl transition-all cursor-pointer ${
                  days === r
                    ? 'bg-indigo-600 text-white shadow-lg'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                }`}
              >
                {r}d
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => fetchCost(days)}
            disabled={loading}
            aria-label="Actualizar costos IA"
            className={`p-3 rounded-2xl border transition-all shadow-xl disabled:opacity-50 cursor-pointer ${
              isLight
                ? 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <ArrowClockwise size={20} weight="bold" className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </SectionHeading>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3 text-rose-400">
          <Warning size={18} weight="bold" className="shrink-0" />
          <p className="text-xs font-semibold">{error}</p>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpiCards.map(({ key, label, value, sub, icon: Icon, color }) => (
          <div key={key} className={`rounded-3xl p-5 border transition-all min-w-0 ${cardSurface}`}>
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className={`p-2.5 rounded-2xl border shrink-0 ${color}`}>
                <Icon size={20} weight="duotone" />
              </div>
              <span className={`text-[9px] font-black uppercase tracking-wider text-right leading-tight ${mutedText}`}>
                {key === 'budget' ? 'Mes actual' : `Últimos ${days}d`}
              </span>
            </div>
            <p className={`text-2xl font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              {value}
            </p>
            <p className={`text-[10px] font-black uppercase tracking-widest mt-1 ${mutedText}`}>{label}</p>
            {sub && <p className={`text-[11px] font-bold mt-3 ${mutedText}`}>{sub}</p>}
          </div>
        ))}
      </div>

      {/* Segmented Sub-tabs */}
      <div className={`inline-flex flex-wrap gap-2 p-1.5 rounded-2xl border ${subSurface}`}>
        {SUB_TABS.map((t) => {
          const Icon = t.icon
          const isActive = subTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20'
                  : isLight
                    ? 'text-slate-600 hover:bg-slate-200/70'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Icon size={16} weight={isActive ? 'duotone' : 'bold'} />
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* Sub-tab 1: Por Tenant */}
      {subTab === 'tenants' && (
        <div className="space-y-5">
          {loading && !data ? (
            [...Array(3)].map((_, i) => (
              <div key={i} className={`h-28 rounded-3xl border animate-pulse ${cardSurface}`} />
            ))
          ) : tenants.length === 0 ? (
            <div className={`rounded-3xl p-12 border text-center ${cardSurface}`}>
              <Robot size={40} weight="duotone" className="text-slate-600 mx-auto mb-4" />
              <p className={`text-sm font-black uppercase tracking-widest ${mutedText}`}>
                Sin datos de costo en el período
              </p>
              <p className={`text-[10px] font-bold uppercase tracking-widest mt-2 ${mutedText}`}>
                El ledger registra automáticamente cada llamada LLM y síntesis TTS en ai_usage.
              </p>
            </div>
          ) : (
            tenants.map((t) => (
              <div key={t.company_id || 'sin-tenant'} className={`rounded-3xl p-6 md:p-8 border ${cardSurface}`}>
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div className="min-w-0">
                    <h4 className="text-base font-black italic uppercase tracking-tight truncate">
                      {t.name || t.company_id || 'Sin tenant'}
                    </h4>
                    <p className={`text-[10px] font-black uppercase tracking-widest mt-1 ${mutedText}`}>
                      {fmtNum(t.calls)} llamadas · {fmtNum(t.inputTokens)} in · {fmtNum(t.outputTokens)} out
                      {t.cacheReadTokens ? ` · ${fmtNum(t.cacheReadTokens)} cache` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-2xl font-black text-indigo-400 tracking-tight">{fmtUsd(t.costUsd)}</p>
                    <p className={`text-[9px] font-black uppercase tracking-widest ${mutedText}`}>estimado</p>
                  </div>
                </div>
                <div className={`space-y-2 pt-4 border-t ${isLight ? 'border-slate-200' : 'border-slate-800/70'}`}>
                  {(t.byModel || []).map((m, i) => (
                    <div key={i} className="flex items-center justify-between text-[11px]">
                      <span className={`font-bold truncate ${mutedText}`}>
                        <span
                          className={`inline-block w-2 h-2 rounded-full mr-2 ${
                            m.provider === 'claude'
                              ? 'bg-indigo-400'
                              : m.provider === 'google_tts' || m.provider === 'openai_tts'
                                ? 'bg-cyan-400'
                                : 'bg-teal-400'
                          }`}
                        />
                        {m.model}
                      </span>
                      <span className={`font-black tabular-nums shrink-0 ml-4 ${mutedText}`}>
                        {fmtNum(m.calls)}× · {fmtUsd(m.costUsd)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sub-tab 2: Por Modelo y Voz TTS */}
      {subTab === 'models' && (
        <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={tableHeadCls}>
                <tr className="text-[10px] font-black uppercase tracking-widest">
                  <th className="px-5 py-3.5">Proveedor</th>
                  <th className="px-5 py-3.5">Modelo</th>
                  <th className="px-5 py-3.5">Unidad</th>
                  <th className="px-5 py-3.5 text-right">Llamadas</th>
                  <th className="px-5 py-3.5 text-right">Entrada</th>
                  <th className="px-5 py-3.5 text-right">Salida</th>
                  <th className="px-5 py-3.5 text-right">Caché</th>
                  <th className="px-5 py-3.5 text-right">Costo USD</th>
                </tr>
              </thead>
              <tbody className={rowDivideCls}>
                {byModel.map((m, idx) => {
                  const unit = m.unit || (m.provider === 'google_tts' || m.provider === 'openai_tts' ? 'chars' : 'tokens')
                  const inputVal = m.inputUnits ?? m.inputTokens ?? m.input_tokens ?? m.characters ?? 0
                  const outputVal = m.outputUnits ?? m.outputTokens ?? m.output_tokens ?? 0
                  const cacheVal = m.cacheReadUnits ?? m.cacheReadTokens ?? m.cache_read_tokens ?? 0
                  return (
                    <tr key={`${m.provider}-${m.model}-${idx}`} className={isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-900/40'}>
                      <td className="px-5 py-4 font-bold">
                        {PROVIDER_LABELS[m.provider] || m.provider}
                      </td>
                      <td className="px-5 py-4 font-black">{m.model}</td>
                      <td className="px-5 py-4">
                        <Badge color={unit === 'chars' ? 'cyan' : 'blue'}>{unit}</Badge>
                      </td>
                      <td className="px-5 py-4 text-right font-bold tabular-nums">{fmtNum(m.calls)}</td>
                      <td className="px-5 py-4 text-right font-bold tabular-nums">{fmtNum(inputVal)}</td>
                      <td className="px-5 py-4 text-right font-bold tabular-nums">
                        {unit === 'chars' ? '—' : fmtNum(outputVal)}
                      </td>
                      <td className="px-5 py-4 text-right font-bold tabular-nums">
                        {unit === 'chars' ? '—' : fmtNum(cacheVal)}
                      </td>
                      <td className="px-5 py-4 text-right font-black tabular-nums text-indigo-400">
                        {fmtUsd(m.costUsd)}
                      </td>
                    </tr>
                  )
                })}
                {!loading && byModel.length === 0 && (
                  <tr>
                    <td colSpan={8} className={`px-6 py-12 text-center text-xs ${mutedText}`}>
                      Sin consumo registrado por modelo o voz TTS en los últimos {days} días.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-tab 3: Por Tarea */}
      {subTab === 'tasks' && (
        <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={tableHeadCls}>
                <tr className="text-[10px] font-black uppercase tracking-widest">
                  <th className="px-5 py-3.5">Tarea</th>
                  <th className="px-5 py-3.5 text-right">Llamadas</th>
                  <th className="px-5 py-3.5 text-right">Unidades Entrada / Salida</th>
                  <th className="px-5 py-3.5 text-right">Costo USD</th>
                </tr>
              </thead>
              <tbody className={rowDivideCls}>
                {byTask.map((item, idx) => {
                  const inputUnits = item.inputUnits ?? item.inputTokens ?? item.input_tokens ?? item.characters ?? 0
                  const outputUnits = item.outputUnits ?? item.outputTokens ?? item.output_tokens ?? 0
                  return (
                    <tr key={`${item.task}-${idx}`} className={isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-900/40'}>
                      <td className="px-5 py-4 font-black">{item.task}</td>
                      <td className="px-5 py-4 text-right font-bold tabular-nums">{fmtNum(item.calls)}</td>
                      <td className="px-5 py-4 text-right font-bold tabular-nums">
                        {fmtNum(inputUnits)} / {fmtNum(outputUnits)}
                      </td>
                      <td className="px-5 py-4 text-right font-black tabular-nums text-indigo-400">
                        {fmtUsd(item.costUsd)}
                      </td>
                    </tr>
                  )
                })}
                {!loading && byTask.length === 0 && (
                  <tr>
                    <td colSpan={4} className={`px-6 py-12 text-center text-xs ${mutedText}`}>
                      Sin consumo por tarea en los últimos {days} días.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-tab 4: Top Usuarios */}
      {subTab === 'users' && (
        <div className="space-y-4">
          <div className={`p-4 rounded-2xl border flex items-center gap-3 ${subSurface}`}>
            <ShieldCheck size={18} weight="duotone" className="text-indigo-400 shrink-0" />
            <p className={`text-xs font-semibold ${mutedText}`}>
              Protección de privacidad: para preservar la confidencialidad de candidatos y cumplimiento LFPDPPP/GDPR, los roles financieros visualizan identificadores anonimizados (<span className="font-black">Participante #...</span>).
            </p>
          </div>

          <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className={tableHeadCls}>
                  <tr className="text-[10px] font-black uppercase tracking-widest">
                    <th className="px-5 py-3.5">Participante</th>
                    <th className="px-5 py-3.5">Empresa</th>
                    <th className="px-5 py-3.5 text-right">Llamadas</th>
                    <th className="px-5 py-3.5 text-right">Costo USD</th>
                  </tr>
                </thead>
                <tbody className={rowDivideCls}>
                  {topUsers.map((u, idx) => (
                    <tr key={`${u.user_id || u.display_label}-${idx}`} className={isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-900/40'}>
                      <td className="px-5 py-4 font-black">{u.display_label || 'Participante Anónimo'}</td>
                      <td className="px-5 py-4 font-bold">{u.company_name || 'B2C / Sin empresa'}</td>
                      <td className="px-5 py-4 text-right font-bold tabular-nums">{fmtNum(u.calls)}</td>
                      <td className="px-5 py-4 text-right font-black tabular-nums text-indigo-400">
                        {fmtUsd(u.costUsd)}
                      </td>
                    </tr>
                  ))}
                  {!loading && topUsers.length === 0 && (
                    <tr>
                      <td colSpan={4} className={`px-6 py-12 text-center text-xs ${mutedText}`}>
                        Sin actividad por participante en los últimos {days} días.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sub-tab 5: Presupuestos y Alertas */}
      {subTab === 'budgets' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black uppercase tracking-tight">
                Presupuestos Mensuales y Alertas Automáticas (70% / 90% / 100%)
              </h3>
              <p className={`text-xs ${mutedText}`}>
                Monitoreo de gasto acumulado del mes en curso (MTD) contra topes configurados.
              </p>
            </div>
            {canManageBudgets && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCheckAlertsNow}
                  disabled={checkingAlerts}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-50 ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <BellRinging size={16} weight="bold" />
                  <span>{checkingAlerts ? 'Evaluando...' : 'Evaluar alertas ahora'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openBudgetForm(null)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-900/20 transition-all cursor-pointer"
                >
                  <Plus size={16} weight="bold" />
                  <span>Configurar presupuesto</span>
                </button>
              </div>
            )}
          </div>

          {data?.budgetsUnavailable && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-amber-300">
              <Warning size={18} weight="bold" className="shrink-0" />
              <p className="text-xs font-semibold">
                El cálculo de gasto acumulado del mes (MTD) no está disponible temporalmente; verifica que las RPCs de Fase 3 estén activas en la base de datos.
              </p>
            </div>
          )}

          {budgetsStatus.length === 0 ? (
            <div className={`rounded-3xl p-10 border text-center ${cardSurface}`}>
              <BellRinging size={36} weight="duotone" className="text-slate-600 mx-auto mb-3" />
              <p className={`text-sm font-black uppercase tracking-wider ${mutedText}`}>
                No hay presupuestos configurados
              </p>
              <p className={`text-xs mt-1 ${mutedText}`}>
                {canManageBudgets
                  ? 'Crea un presupuesto global o por tenant para activar alertas al 70%, 90% y 100%.'
                  : 'Solicita a Super Admin configurar los topes presupuestales de IA.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {budgetsStatus.map((b) => {
                const pct = Math.min(100, Math.max(0, Number(b.utilization_pct || 0)))
                const rawPct = Number(b.utilization_pct || 0)
                const thresholds = [
                  b.notify_70 !== false ? '70%' : null,
                  b.notify_90 !== false ? '90%' : null,
                  b.notify_100 !== false ? '100%' : null,
                ].filter(Boolean)
                return (
                  <div key={b.id || `${b.scope_type}-${b.company_id || 'global'}`} className={`rounded-3xl p-6 border space-y-4 ${cardSurface}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge color={b.scope_type === 'global' ? 'purple' : 'blue'}>
                            {b.scope_type === 'global' ? 'Global' : 'Tenant'}
                          </Badge>
                          <h4 className="text-sm font-black uppercase tracking-tight">
                            {b.scope_type === 'global'
                              ? 'Plataforma ELVIA (Global)'
                              : b.company_name || b.company_id}
                          </h4>
                        </div>
                        <p className={`text-xs mt-1.5 ${mutedText}`}>
                          Umbrales: <span className="font-bold">{thresholds.join(' / ') || 'Desactivados'}</span>
                          {b.alert_email ? ` · Alerta a ${b.alert_email}` : ''}
                        </p>
                      </div>

                      <span
                        className={`text-lg font-black tabular-nums ${
                          rawPct >= 90 ? 'text-rose-400' : rawPct >= 70 ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {rawPct.toFixed(1)}%
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs font-bold mb-2">
                        <span className={mutedText}>Consumo MTD</span>
                        <span className="tabular-nums font-black">
                          ${fmtBudgetUsd(b.mtd_spend_usd)} / ${fmtBudgetUsd(b.monthly_budget_usd)} USD
                        </span>
                      </div>
                      <div className={`h-2.5 w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}>
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${getProgressColor(rawPct)}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {canManageBudgets && (
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/40">
                        <button
                          type="button"
                          onClick={() => openBudgetForm(b)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-black uppercase tracking-wider cursor-pointer ${subSurface}`}
                        >
                          <PencilSimple size={14} weight="bold" />
                          <span>Editar</span>
                        </button>
                        {b.id && (
                          <button
                            type="button"
                            onClick={() => handleDeleteBudget(b.id)}
                            disabled={deletingBudgetId === b.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                          >
                            <Trash size={14} weight="bold" />
                            <span>Eliminar</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB: Motor IA y Reglas FinOps (Claude <-> Gemini) */}
      {subTab === 'routing' && (
        <div className="space-y-6">
          {/* Estado de proveedores */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`rounded-3xl border p-5 flex items-center justify-between ${cardSurface}`}>
              <div>
                <p className="text-xs font-black uppercase tracking-wider">Anthropic Claude (Sonnet &amp; Haiku)</p>
                <p className={`text-xs mt-1 ${mutedText}`}>Motor principal B2B · Obligatorio para CVs y entrevistas</p>
              </div>
              <Badge color={routingData?.providers?.claudeReady ? 'green' : 'amber'}>
                {routingData?.providers?.claudeReady ? 'Conectado' : 'Sin ANTHROPIC_API_KEY'}
              </Badge>
            </div>

            <div className={`rounded-3xl border p-5 flex items-center justify-between ${cardSurface}`}>
              <div>
                <p className="text-xs font-black uppercase tracking-wider">Google Gemini 2.5 Flash / Flash-Lite</p>
                <p className={`text-xs mt-1 ${mutedText}`}>Tier pago sin entrenamiento · Alto ahorro en tareas de volumen</p>
              </div>
              <Badge color={routingData?.providers?.geminiReady ? 'green' : 'amber'}>
                {routingData?.providers?.geminiReady ? 'Conectado (Pago)' : 'Pendiente GEMINI_API_KEY'}
              </Badge>
            </div>
          </div>

          {/* Configuración global de routing */}
          <form onSubmit={handleSaveRouting} className={`rounded-3xl border p-6 space-y-5 ${cardSurface}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black uppercase tracking-tight">Estrategia de Enrutamiento FinOps</h3>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Aplica únicamente a tareas elegibles de volumen (Indicador ELVIA, Mentor Chat, Soporte L1, Asistente HR y Vacantes). Con respaldo automático a Claude ante error.
                </p>
              </div>
              {routingData?.globalBudgetPct !== null && routingData?.globalBudgetPct !== undefined && (
                <Badge color={routingData.globalBudgetPct >= 80 ? 'amber' : 'blue'}>
                  Uso MTD presupuesto global: {routingData.globalBudgetPct}%
                </Badge>
              )}
            </div>

            {loadingRouting ? (
              <p className={`text-xs ${mutedText}`}>Cargando configuración del Motor IA...</p>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <label className="grid gap-1.5 text-xs font-bold">
                    <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Modo de operación</span>
                    <select
                      aria-label="Modo del Router IA"
                      disabled={!canManageBudgets}
                      value={routingForm.mode}
                      onChange={(e) => setRoutingForm((f) => ({ ...f, mode: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="claude_only">100% Anthropic Claude</option>
                      <option value="hybrid_finops">Híbrido FinOps (seleccionar modelo volumen)</option>
                      <option value="auto_budget">Auto-Ahorro por Presupuesto MTD</option>
                    </select>
                  </label>

                  <label className="grid gap-1.5 text-xs font-bold">
                    <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Modelo para tareas de volumen</span>
                    <select
                      aria-label="Modelo para tareas de volumen"
                      disabled={!canManageBudgets}
                      value={routingForm.volume_model}
                      onChange={(e) => setRoutingForm((f) => ({ ...f, volume_model: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="claude-haiku-4-5-20251001">Claude Haiku 4.5 ($1.00 / $5.00 1M)</option>
                      <option value="gemini-2.5-flash-lite">Gemini 2.5 Flash-Lite ($0.10 / $0.40 1M)</option>
                      <option value="gemini-2.5-flash">Gemini 2.5 Flash ($0.30 / $2.50 1M)</option>
                    </select>
                  </label>

                  <label className="grid gap-1.5 text-xs font-bold">
                    <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Umbral Auto-Ahorro (%)</span>
                    <input
                      type="number"
                      min={50}
                      max={100}
                      aria-label="Umbral Auto-Ahorro porcentaje"
                      disabled={!canManageBudgets}
                      value={routingForm.auto_downgrade_threshold_pct}
                      onChange={(e) => setRoutingForm((f) => ({ ...f, auto_downgrade_threshold_pct: e.target.value }))}
                      className={inputCls}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <label className="inline-flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!canManageBudgets}
                      checked={routingForm.auto_downgrade_enabled}
                      onChange={(e) => setRoutingForm((f) => ({ ...f, auto_downgrade_enabled: e.target.checked }))}
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    <span>Activar cambio automático al superar umbral del presupuesto global</span>
                  </label>

                  <label className="grid gap-1.5 text-xs font-bold">
                    <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Modelo destino en Auto-Ahorro</span>
                    <select
                      aria-label="Modelo destino Auto-Ahorro"
                      disabled={!canManageBudgets}
                      value={routingForm.auto_downgrade_target_model}
                      onChange={(e) => setRoutingForm((f) => ({ ...f, auto_downgrade_target_model: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="gemini-2.5-flash-lite">Gemini 2.5 Flash-Lite ($0.10 / $0.40)</option>
                      <option value="gemini-2.5-flash">Gemini 2.5 Flash ($0.30 / $2.50)</option>
                    </select>
                  </label>
                </div>

                {canManageBudgets && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingRouting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle size={16} weight="bold" />
                      <span>{savingRouting ? 'Guardando...' : 'Guardar reglas Motor IA'}</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </form>

          {/* Candados por cliente Enterprise */}
          <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
            <div className="p-5 border-b border-slate-800/40 flex items-center gap-2.5">
              <ShieldCheck size={18} weight="duotone" className="text-emerald-400" />
              <div>
                <h3 className="text-sm font-black uppercase tracking-tight">Candado B2B por Cliente (100% Claude)</h3>
                <p className={`text-xs ${mutedText}`}>
                  Los clientes con candado activo jamás salen de Anthropic Claude aunque se active el ahorro automático global.
                </p>
              </div>
            </div>
            <div className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800/70'}`}>
              {(routingData?.companies || []).length === 0 ? (
                <p className={`p-5 text-xs ${mutedText}`}>No hay compañías activas configuradas.</p>
              ) : (routingData?.companies || []).map((c) => {
                const locked = c.ai_provider_lock === 'claude'
                return (
                  <div key={c.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold">{c.name}</p>
                      <p className={`text-[11px] ${mutedText}`}>{locked ? 'Bloqueado exclusivamente a Anthropic Claude' : 'Sigue reglas globales FinOps'}</p>
                    </div>
                    {canManageBudgets && (
                      <button
                        type="button"
                        disabled={lockingCompanyId === c.id}
                        onClick={() => handleToggleCompanyLock(c)}
                        className={`px-3.5 py-1.5 rounded-xl border text-[11px] font-black uppercase tracking-wider cursor-pointer transition-colors ${
                          locked
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25'
                            : `${subSurface} hover:border-indigo-500/50`
                        }`}
                      >
                        {locked ? 'Candado Claude Activo' : 'Activar Candado Claude'}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Budget Modal (super_admin only) */}
      {showBudgetModal && canManageBudgets && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Configurar presupuesto de IA"
            className={`w-full max-w-lg rounded-3xl border p-6 md:p-8 space-y-5 ${cardSurface}`}
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-base font-black uppercase tracking-tight">Configurar presupuesto de IA</h3>
              <button
                type="button"
                onClick={() => setShowBudgetModal(false)}
                aria-label="Cerrar modal de presupuesto"
                className={`p-2 rounded-xl border cursor-pointer ${subSurface}`}
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <form onSubmit={handleSaveBudget} className="space-y-4">
              <label className="grid gap-1.5 text-xs font-bold">
                <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Alcance</span>
                <select
                  aria-label="Alcance del presupuesto"
                  value={budgetForm.scope_type}
                  onChange={(e) =>
                    setBudgetForm((prev) => ({
                      ...prev,
                      scope_type: e.target.value,
                      company_id: e.target.value === 'global' ? '' : prev.company_id,
                    }))
                  }
                  className={inputCls}
                >
                  <option value="global">Global (toda la plataforma)</option>
                  <option value="company">Por Empresa (Tenant B2B)</option>
                </select>
              </label>

              {budgetForm.scope_type === 'company' && (
                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Empresa</span>
                  <select
                    aria-label="Empresa del presupuesto"
                    required
                    value={budgetForm.company_id}
                    onChange={(e) => setBudgetForm((prev) => ({ ...prev, company_id: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="">Selecciona una empresa...</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name || c.slug || c.id}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="grid gap-1.5 text-xs font-bold">
                <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Presupuesto mensual (USD)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  aria-label="Presupuesto mensual USD"
                  required
                  value={budgetForm.monthly_budget_usd}
                  onChange={(e) => setBudgetForm((prev) => ({ ...prev, monthly_budget_usd: e.target.value }))}
                  placeholder="250.00"
                  className={inputCls}
                />
              </label>

              <label className="grid gap-1.5 text-xs font-bold">
                <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Correo de alertas</span>
                <input
                  type="email"
                  aria-label="Correo de alertas"
                  value={budgetForm.alert_email}
                  onChange={(e) => setBudgetForm((prev) => ({ ...prev, alert_email: e.target.value }))}
                  placeholder="finops@elvia.lat"
                  className={inputCls}
                />
              </label>

              <div className="space-y-2 pt-1">
                <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                  Umbrales de notificación automática
                </span>
                <div className="flex flex-wrap gap-4 text-xs font-bold">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={budgetForm.notify_70}
                      onChange={(e) => setBudgetForm((prev) => ({ ...prev, notify_70: e.target.checked }))}
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    <span>Alerta 70%</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={budgetForm.notify_90}
                      onChange={(e) => setBudgetForm((prev) => ({ ...prev, notify_90: e.target.checked }))}
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    <span>Alerta 90%</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={budgetForm.notify_100}
                      onChange={(e) => setBudgetForm((prev) => ({ ...prev, notify_100: e.target.checked }))}
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    <span>Alerta 100%</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBudgetModal(false)}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider cursor-pointer ${subSurface}`}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingBudget}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle size={16} weight="bold" />
                  <span>{savingBudget ? 'Guardando...' : 'Guardar presupuesto'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <p className={`text-[10px] font-bold uppercase tracking-widest text-center pt-2 ${mutedText}`}>
        Costo estimado con tarifas configuradas (platform/ai/cost/rates.js) — incluye modelos LLM y síntesis de voz TTS.
      </p>
    </div>
  )
}

export default AiCostTab
