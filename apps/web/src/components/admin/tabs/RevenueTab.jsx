import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowClockwise,
  Buildings,
  Calculator,
  CheckCircle,
  Coins,
  Copy,
  CurrencyDollar,
  ListChecks,
  PencilSimple,
  Plus,
  Receipt,
  Sparkle,
  Trash,
  TrendUp,
  Wallet,
  Warning,
  X,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import SectionHeading from '../shared/SectionHeading'
import Badge from '../shared/Badge'
import { hasStaffPermission } from '../../../features/staff/permissions'

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const CURRENCIES = ['USD', 'MXN', 'COP', 'CLP', 'PEN', 'ARS', 'EUR']

const BILLING_FREQUENCIES = [
  { value: 'monthly', label: 'Mensual' },
  { value: 'quarterly', label: 'Trimestral' },
  { value: 'semiannual', label: 'Semestral' },
  { value: 'annual', label: 'Anual' },
  { value: 'one_time', label: 'Pago único' },
]

const PAYMENT_STATUS_META = {
  paid: { label: 'Pagado', color: 'green' },
  partial: { label: 'Parcial', color: 'amber' },
  pending: { label: 'Pendiente', color: 'blue' },
  overdue: { label: 'Vencido', color: 'red' },
  draft: { label: 'Borrador', color: 'gray' },
}

const OPEX_CATEGORIES = [
  { value: 'payroll', label: 'Nómina' },
  { value: 'cloud_infra', label: 'Infraestructura Cloud' },
  { value: 'ai_apis', label: 'APIs IA Externas' },
  { value: 'saas_licenses', label: 'Licencias SaaS' },
  { value: 'marketing_sales', label: 'Marketing y Ventas' },
  { value: 'legal_admin', label: 'Legal y Administración' },
  { value: 'taxes_fees', label: 'Impuestos y Comisiones' },
  { value: 'other', label: 'Otros' },
]

const OPEX_CATEGORY_MAP = Object.fromEntries(OPEX_CATEGORIES.map((c) => [c.value, c.label]))
const FREQUENCY_MAP = Object.fromEntries(BILLING_FREQUENCIES.map((f) => [f.value, f.label]))

const KPI_PALETTE = {
  blue: { icon: 'text-indigo-400', box: 'bg-indigo-500/10 border-indigo-500/20', dot: 'bg-indigo-400' },
  green: { icon: 'text-emerald-400', box: 'bg-emerald-500/10 border-emerald-500/20', dot: 'bg-emerald-400' },
  amber: { icon: 'text-amber-400', box: 'bg-amber-500/10 border-amber-500/20', dot: 'bg-amber-400' },
  purple: { icon: 'text-violet-400', box: 'bg-violet-500/10 border-violet-500/20', dot: 'bg-violet-400' },
  red: { icon: 'text-rose-400', box: 'bg-rose-500/10 border-rose-500/20', dot: 'bg-rose-400' },
  cyan: { icon: 'text-cyan-400', box: 'bg-cyan-500/10 border-cyan-500/20', dot: 'bg-cyan-400' },
}

function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7)
}

function fmtMoney(n) {
  const num = Number(n || 0)
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function fmtPct(n) {
  return `${Number(n || 0).toFixed(1)}%`
}

const FinKpiCard = ({ label, value, sub, icon: Icon, color = 'blue', isLight = false }) => {
  const palette = KPI_PALETTE[color] || KPI_PALETTE.blue
  return (
    <div
      className={`rounded-3xl p-6 border shadow-xl transition-all duration-300 group hover:-translate-y-0.5 ${
        isLight
          ? 'bg-white border-slate-200 hover:border-slate-300'
          : 'bg-[#111827] border-slate-800 hover:border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between mb-4 gap-2">
        <p className={`text-[10px] font-black uppercase tracking-[0.25em] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
          {label}
        </p>
        {Icon && (
          <div className={`p-2.5 rounded-2xl border ${palette.box} group-hover:scale-105 transition-transform`}>
            <Icon size={18} weight="duotone" className={palette.icon} />
          </div>
        )}
      </div>
      <p className={`text-2xl sm:text-3xl font-black tracking-tighter italic ${isLight ? 'text-slate-900' : 'text-white'}`}>
        {value}
      </p>
      {sub && (
        <div className="mt-4 flex items-center gap-2">
          <div className={`h-1.5 w-1.5 rounded-full shrink-0 ${palette.dot}`} />
          <p className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            {sub}
          </p>
        </div>
      )}
    </div>
  )
}

const INITIAL_CONTRACT_FORM = {
  billing_currency: 'USD',
  contract_value_local: '0',
  fx_rate_to_usd: '1',
  contract_value_usd: '0',
  billing_frequency: 'annual',
  payment_status: 'pending',
  amount_paid_usd: '0',
  invoice_issued_on: '',
  payment_due_on: '',
  paid_on: '',
  finance_notes: '',
}

const INITIAL_EXPENSE_FORM = {
  category: 'cloud_infra',
  vendor_or_concept: '',
  currency: 'USD',
  amount_local: '',
  amount_usd: '',
  is_recurring: false,
  notes: '',
}

const RevenueTab = ({
  db,
  API_URL = DEFAULT_API_URL,
  theme = 'dark',
  role = 'super_admin',
  refreshSignal = 0,
  onRefreshingChange,
}) => {
  const isLight = theme === 'light'
  const [month, setMonth] = useState(getCurrentMonth)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [subTab, setSubTab] = useState('contracts')

  // Contract modal state
  const [editingContract, setEditingContract] = useState(null)
  const [contractForm, setContractForm] = useState(INITIAL_CONTRACT_FORM)
  const [savingContract, setSavingContract] = useState(false)

  // OPEX form state
  const [showExpenseForm, setShowExpenseForm] = useState(false)
  const [editingExpenseId, setEditingExpenseId] = useState(null)
  const [expenseForm, setExpenseForm] = useState(INITIAL_EXPENSE_FORM)
  const [savingExpense, setSavingExpense] = useState(false)
  const [cloningRecurring, setCloningRecurring] = useState(false)
  const [deletingExpenseId, setDeletingExpenseId] = useState(null)

  const canManageRevenue = hasStaffPermission(role, 'revenue:manage') && data?.canManageRevenue !== false

  const getToken = useCallback(async () => {
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const fetchSummary = useCallback(async (targetMonth = month) => {
    setLoading(true)
    onRefreshingChange?.(true)
    setError('')
    try {
      const token = await getToken()
      if (!token) throw new Error('Sesión no disponible')
      const res = await fetch(`${API_URL}/api/admin/revenue/summary?month=${encodeURIComponent(targetMonth)}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || `No se pudo cargar el resumen financiero (HTTP ${res.status})`)
      }
      setData(json)
    } catch (err) {
      setError(err?.message || 'No se pudo cargar el resumen de Revenue y P&L.')
    } finally {
      setLoading(false)
      onRefreshingChange?.(false)
    }
  }, [API_URL, getToken, month, onRefreshingChange])

  useEffect(() => {
    fetchSummary(month)
  }, [fetchSummary, month, refreshSignal])

  const kpis = data?.kpis || {
    mrrUsd: 0,
    arrUsd: 0,
    activeContractsCount: 0,
    recognizedRevenueUsd: 0,
    cashCollectedUsd: 0,
    accountsReceivableUsd: 0,
    overdueReceivableUsd: 0,
    cogsAiUsd: 0,
    grossProfitUsd: 0,
    grossMarginPct: 0,
    totalOpexUsd: 0,
    ebitdaUsd: 0,
    ebitdaMarginPct: 0,
  }

  const contracts = Array.isArray(data?.contracts) ? data.contracts : []
  const expenses = Array.isArray(data?.expenses) ? data.expenses : []

  const opexBreakdown = useMemo(() => {
    const raw = data?.opexByCategory
    if (!raw) return []
    if (Array.isArray(raw)) {
      return raw.map((item) => ({
        category: item.category,
        label: OPEX_CATEGORY_MAP[item.category] || item.category,
        amountUsd: Number(item.amountUsd ?? item.amount_usd ?? 0),
      }))
    }
    return Object.entries(raw).map(([category, amount]) => ({
      category,
      label: OPEX_CATEGORY_MAP[category] || category,
      amountUsd: Number(amount || 0),
    }))
  }, [data])

  const openContractModal = (contract) => {
    setEditingContract(contract)
    setContractForm({
      billing_currency: contract.billing_currency || 'USD',
      contract_value_local: String(contract.contract_value_local ?? 0),
      fx_rate_to_usd: String(contract.fx_rate_to_usd ?? 1),
      contract_value_usd: String(contract.contract_value_usd ?? 0),
      billing_frequency: contract.billing_frequency || 'annual',
      payment_status: contract.payment_status || 'pending',
      amount_paid_usd: String(contract.amount_paid_usd ?? 0),
      invoice_issued_on: contract.invoice_issued_on ? String(contract.invoice_issued_on).slice(0, 10) : '',
      payment_due_on: contract.payment_due_on ? String(contract.payment_due_on).slice(0, 10) : '',
      paid_on: contract.paid_on ? String(contract.paid_on).slice(0, 10) : '',
      finance_notes: contract.finance_notes || '',
    })
  }

  const handleContractFieldChange = (field, value) => {
    setContractForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'billing_currency' && value === 'USD') {
        next.fx_rate_to_usd = '1'
        const local = Number(next.contract_value_local || 0)
        if (!Number.isNaN(local)) {
          next.contract_value_usd = local.toFixed(2)
        }
      } else if (field === 'contract_value_local' || field === 'fx_rate_to_usd') {
        const local = Number(field === 'contract_value_local' ? value : prev.contract_value_local)
        const fx = Number(field === 'fx_rate_to_usd' ? value : prev.fx_rate_to_usd)
        if (!Number.isNaN(local) && !Number.isNaN(fx) && fx > 0) {
          next.contract_value_usd = (local * fx).toFixed(2)
        }
      }
      return next
    })
  }

  const handleSaveContract = async (e) => {
    e.preventDefault()
    if (!editingContract) return
    setSavingContract(true)
    try {
      const token = await getToken()
      const payload = {
        billing_currency: contractForm.billing_currency,
        contract_value_local: Number(contractForm.contract_value_local || 0),
        fx_rate_to_usd: Number(contractForm.fx_rate_to_usd || 1),
        contract_value_usd: Number(contractForm.contract_value_usd || 0),
        billing_frequency: contractForm.billing_frequency,
        payment_status: contractForm.payment_status,
        amount_paid_usd: Number(contractForm.amount_paid_usd || 0),
        invoice_issued_on: contractForm.invoice_issued_on || null,
        payment_due_on: contractForm.payment_due_on || null,
        paid_on: contractForm.paid_on || null,
        finance_notes: contractForm.finance_notes.trim() || null,
      }
      const res = await fetch(`${API_URL}/api/admin/revenue/contracts/${editingContract.company_id}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudo actualizar la configuración financiera del contrato.')
      }
      toast.success('Configuración financiera guardada')
      setEditingContract(null)
      await fetchSummary(month)
    } catch (err) {
      toast.error(err?.message || 'Error guardando finanzas del contrato')
    } finally {
      setSavingContract(false)
    }
  }

  const openCreateExpense = () => {
    setEditingExpenseId(null)
    setExpenseForm(INITIAL_EXPENSE_FORM)
    setShowExpenseForm(true)
  }

  const openEditExpense = (exp) => {
    setEditingExpenseId(exp.id)
    setExpenseForm({
      category: exp.category || 'cloud_infra',
      vendor_or_concept: exp.vendor_or_concept || '',
      currency: exp.currency || 'USD',
      amount_local: String(exp.amount_local ?? ''),
      amount_usd: String(exp.amount_usd ?? ''),
      is_recurring: Boolean(exp.is_recurring),
      notes: exp.notes || '',
    })
    setShowExpenseForm(true)
  }

  const handleExpenseFieldChange = (field, value) => {
    setExpenseForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'currency' && value === 'USD' && prev.amount_local !== '') {
        next.amount_usd = prev.amount_local
      } else if (field === 'amount_local' && next.currency === 'USD') {
        next.amount_usd = value
      }
      return next
    })
  }

  const handleSaveExpense = async (e) => {
    e.preventDefault()
    setSavingExpense(true)
    try {
      const token = await getToken()
      const isEditing = Boolean(editingExpenseId)
      const url = isEditing
        ? `${API_URL}/api/admin/revenue/expenses/${editingExpenseId}`
        : `${API_URL}/api/admin/revenue/expenses`
      const payload = {
        period_month: `${month}-01`,
        category: expenseForm.category,
        vendor_or_concept: expenseForm.vendor_or_concept.trim(),
        currency: expenseForm.currency,
        amount_local: Number(expenseForm.amount_local || 0),
        amount_usd: Number(expenseForm.amount_usd || 0),
        is_recurring: Boolean(expenseForm.is_recurring),
        notes: expenseForm.notes.trim() || null,
      }
      const res = await fetch(url, {
        method: isEditing ? 'PATCH' : 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudo guardar el gasto operativo.')
      }
      toast.success(isEditing ? 'Gasto OPEX actualizado' : 'Gasto OPEX registrado')
      setShowExpenseForm(false)
      setEditingExpenseId(null)
      setExpenseForm(INITIAL_EXPENSE_FORM)
      await fetchSummary(month)
    } catch (err) {
      toast.error(err?.message || 'Error guardando gasto OPEX')
    } finally {
      setSavingExpense(false)
    }
  }

  const handleDeleteExpense = async (expenseId) => {
    setDeletingExpenseId(expenseId)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/revenue/expenses/${expenseId}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudo eliminar el gasto operativo.')
      }
      toast.success('Gasto eliminado')
      await fetchSummary(month)
    } catch (err) {
      toast.error(err?.message || 'Error eliminando gasto OPEX')
    } finally {
      setDeletingExpenseId(null)
    }
  }

  const handleCloneRecurring = async () => {
    setCloningRecurring(true)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/revenue/expenses/clone-recurring`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ target_month: month }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudieron clonar los gastos recurrentes.')
      }
      const clonedCount = Number(json?.clonedCount ?? json?.cloned ?? 0)
      toast.success(
        clonedCount > 0
          ? `${clonedCount} gasto(s) recurrente(s) clonado(s) para ${month}`
          : 'No se encontraron nuevos gastos recurrentes para clonar'
      )
      await fetchSummary(month)
    } catch (err) {
      toast.error(err?.message || 'Error clonando gastos recurrentes')
    } finally {
      setCloningRecurring(false)
    }
  }

  // Styles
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

  // P&L waterfall scale
  const pnlBase = Math.max(
    1,
    Math.abs(Number(kpis.recognizedRevenueUsd || 0)),
    Math.abs(Number(kpis.totalOpexUsd || 0)),
    Math.abs(Number(kpis.ebitdaUsd || 0))
  )

  const pnlRows = [
    {
      label: 'Ingresos Reconocidos',
      amount: Number(kpis.recognizedRevenueUsd || 0),
      sign: '+',
      barCls: 'bg-indigo-500',
      textCls: isLight ? 'text-indigo-600' : 'text-indigo-400',
    },
    {
      label: '- Costo Directo IA (LLM + TTS)',
      amount: Number(kpis.cogsAiUsd || 0),
      sign: '-',
      barCls: 'bg-amber-500',
      textCls: isLight ? 'text-amber-600' : 'text-amber-400',
    },
    {
      label: '= Utilidad Bruta',
      amount: Number(kpis.grossProfitUsd || 0),
      sign: '',
      barCls: Number(kpis.grossProfitUsd || 0) >= 0 ? 'bg-emerald-500' : 'bg-rose-500',
      textCls: Number(kpis.grossProfitUsd || 0) >= 0
        ? (isLight ? 'text-emerald-600' : 'text-emerald-400')
        : 'text-rose-400',
      highlight: true,
    },
    {
      label: '- Gastos Operativos (OPEX)',
      amount: Number(kpis.totalOpexUsd || 0),
      sign: '-',
      barCls: 'bg-violet-500',
      textCls: isLight ? 'text-violet-600' : 'text-violet-400',
    },
    {
      label: '= EBITDA',
      amount: Number(kpis.ebitdaUsd || 0),
      sign: '',
      barCls: Number(kpis.ebitdaUsd || 0) >= 0 ? 'bg-emerald-500' : 'bg-rose-500',
      textCls: Number(kpis.ebitdaUsd || 0) >= 0
        ? (isLight ? 'text-emerald-600' : 'text-emerald-400')
        : 'text-rose-400',
      highlight: true,
    },
  ]

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl">
      <SectionHeading
        title="Revenue, Contratos y P&L"
        subtitle="Facturación B2B multimoneda, margen bruto con costo IA y EBITDA mensual"
        icon={CurrencyDollar}
      >
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="month"
            aria-label="Periodo contable"
            value={month}
            onChange={(e) => setMonth(e.target.value || getCurrentMonth())}
            className={`rounded-xl border px-3.5 py-2 text-xs font-black tracking-wider focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
              isLight
                ? 'bg-white border-slate-300 text-slate-900'
                : 'bg-slate-900 border-slate-800 text-white'
            }`}
          />
          <button
            type="button"
            onClick={() => fetchSummary(month)}
            disabled={loading}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-50 ${
              isLight
                ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <ArrowClockwise size={16} weight="bold" className={loading ? 'animate-spin' : ''} />
            <span>Actualizar</span>
          </button>
        </div>
      </SectionHeading>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3 text-rose-400">
          <Warning size={18} weight="bold" className="shrink-0" />
          <p className="text-xs font-semibold">{error}</p>
        </div>
      )}

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <FinKpiCard
          label="MRR / ARR Activo"
          value={loading && !data ? '—' : `$${fmtMoney(kpis.mrrUsd)} USD`}
          sub={`ARR $${fmtMoney(kpis.arrUsd)} · ${kpis.activeContractsCount ?? 0} contratos`}
          icon={TrendUp}
          color="blue"
          isLight={isLight}
        />
        <FinKpiCard
          label="Ingreso Reconocido (Mes)"
          value={loading && !data ? '—' : `$${fmtMoney(kpis.recognizedRevenueUsd)} USD`}
          sub={`Cobrado $${fmtMoney(kpis.cashCollectedUsd)} USD`}
          icon={Coins}
          color="cyan"
          isLight={isLight}
        />
        <FinKpiCard
          label="Cuentas por Cobrar (AR)"
          value={loading && !data ? '—' : `$${fmtMoney(kpis.accountsReceivableUsd)} USD`}
          sub={`Vencido $${fmtMoney(kpis.overdueReceivableUsd)} USD`}
          icon={Wallet}
          color={Number(kpis.overdueReceivableUsd || 0) > 0 ? 'red' : 'amber'}
          isLight={isLight}
        />
        <FinKpiCard
          label="Margen Bruto (vs IA)"
          value={loading && !data ? '—' : fmtPct(kpis.grossMarginPct)}
          sub={`Utilidad $${fmtMoney(kpis.grossProfitUsd)} · COGS IA $${fmtMoney(kpis.cogsAiUsd)}`}
          icon={Sparkle}
          color="green"
          isLight={isLight}
        />
        <FinKpiCard
          label="OPEX Operativo"
          value={loading && !data ? '—' : `$${fmtMoney(kpis.totalOpexUsd)} USD`}
          sub={`${expenses.length} registro(s) en ${month}`}
          icon={Receipt}
          color="purple"
          isLight={isLight}
        />
        <FinKpiCard
          label="EBITDA Mensual"
          value={loading && !data ? '—' : `$${fmtMoney(kpis.ebitdaUsd)} USD`}
          sub={`Margen EBITDA ${fmtPct(kpis.ebitdaMarginPct)}`}
          icon={Calculator}
          color={Number(kpis.ebitdaUsd || 0) >= 0 ? 'green' : 'red'}
          isLight={isLight}
        />
      </div>

      {/* Estado de Resultados Ejecutivo (Cascada P&L) */}
      <div className={`rounded-3xl p-6 md:p-8 border space-y-5 ${cardSurface}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black uppercase tracking-tight">
              Estado de Resultados Ejecutivo (Cascada P&L)
            </h3>
            <p className={`text-xs ${mutedText}`}>
              Periodo {month} · Cifras consolidadas en USD
            </p>
          </div>
          <Badge color={Number(kpis.ebitdaUsd || 0) >= 0 ? 'green' : 'red'}>
            Margen EBITDA {fmtPct(kpis.ebitdaMarginPct)}
          </Badge>
        </div>

        <div className="space-y-3">
          {pnlRows.map((row) => {
            const widthPct = Math.min(100, Math.max(2, (Math.abs(row.amount) / pnlBase) * 100))
            const formattedAmt =
              row.sign === '-'
                ? `-$${fmtMoney(Math.abs(row.amount))}`
                : row.sign === '+'
                  ? `$${fmtMoney(row.amount)}`
                  : `${row.amount < 0 ? '-' : ''}$${fmtMoney(Math.abs(row.amount))}`
            return (
              <div
                key={row.label}
                className={`p-3.5 rounded-2xl border ${
                  row.highlight
                    ? isLight
                      ? 'bg-slate-50 border-slate-300'
                      : 'bg-slate-900/80 border-slate-700'
                    : isLight
                      ? 'bg-white border-slate-200/80'
                      : 'bg-slate-950/40 border-slate-800/70'
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-2">
                  <span className={`text-xs ${row.highlight ? 'font-black uppercase tracking-wide' : 'font-bold'}`}>
                    {row.label}
                  </span>
                  <span className={`text-sm font-black tabular-nums ${row.textCls}`}>
                    {formattedAmt} USD
                  </span>
                </div>
                <div className={`h-2 w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${row.barCls}`}
                    style={{ width: `${row.amount === 0 ? 0 : widthPct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        {opexBreakdown.length > 0 && (
          <div className="pt-2 flex flex-wrap gap-2">
            {opexBreakdown.map((item) => (
              <span
                key={item.category}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-bold ${subSurface}`}
              >
                <span className={mutedText}>{item.label}:</span>
                <span className="tabular-nums font-black">${fmtMoney(item.amountUsd)}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Segmented Sub-tabs */}
      <div className={`inline-flex flex-wrap gap-2 p-1.5 rounded-2xl border ${subSurface}`}>
        <button
          type="button"
          onClick={() => setSubTab('contracts')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            subTab === 'contracts'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20'
              : isLight
                ? 'text-slate-600 hover:bg-slate-200/70'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <Buildings size={16} weight={subTab === 'contracts' ? 'duotone' : 'bold'} />
          <span>Contratos y Margen por Cliente</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('expenses')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            subTab === 'expenses'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20'
              : isLight
                ? 'text-slate-600 hover:bg-slate-200/70'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <Receipt size={16} weight={subTab === 'expenses' ? 'duotone' : 'bold'} />
          <span>Gastos Operativos (OPEX)</span>
        </button>
      </div>

      {/* Sub-tab 1: Contratos y Margen por Cliente */}
      {subTab === 'contracts' && (
        <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
          <div className="px-6 py-5 border-b border-slate-800/40 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ListChecks size={20} weight="duotone" className="text-indigo-400" />
              <div>
                <h3 className="text-sm font-black uppercase tracking-tight">Contratos y Margen por Cliente</h3>
                <p className={`text-xs ${mutedText}`}>
                  Valor contractual, estado de cobro, saldo AR y rentabilidad cruzada contra consumo IA del mes
                </p>
              </div>
            </div>
            <span className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
              {contracts.length} cuenta(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={tableHeadCls}>
                <tr className="text-[10px] font-black uppercase tracking-widest">
                  <th className="px-5 py-3.5">Cliente</th>
                  <th className="px-5 py-3.5">Cupos</th>
                  <th className="px-5 py-3.5">Valor Contrato</th>
                  <th className="px-5 py-3.5">Estado de Cobro</th>
                  <th className="px-5 py-3.5 text-right">Por Cobrar</th>
                  <th className="px-5 py-3.5 text-right">MRR</th>
                  <th className="px-5 py-3.5 text-right">Costo IA Mes</th>
                  <th className="px-5 py-3.5 text-right">Margen Bruto</th>
                  {canManageRevenue && <th className="px-5 py-3.5 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className={rowDivideCls}>
                {contracts.map((c) => {
                  const statusMeta = PAYMENT_STATUS_META[c.payment_status] || PAYMENT_STATUS_META.pending
                  const aiCost = Number(c.ai_cost_month_usd ?? c.aiCostUsd ?? 0)
                  const marginPct = Number(c.gross_margin_pct ?? c.grossMarginPct ?? 0)
                  const bonusSeats = Number(c.bonus_seats || 0)
                  return (
                    <tr key={c.company_id} className={isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-900/40'}>
                      <td className="px-5 py-4">
                        <p className="font-black text-sm">{c.company_name || c.name || c.company_id}</p>
                        {c.payment_due_on && (
                          <p className={`text-[10px] ${mutedText}`}>Vence: {String(c.payment_due_on).slice(0, 10)}</p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-black tabular-nums">{Number(c.seat_count || 0)}</span>
                          {bonusSeats > 0 && (
                            <Badge color="purple">+{bonusSeats} cortesía</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-black tabular-nums">
                          {fmtMoney(c.contract_value_local)} {c.billing_currency || 'USD'}
                        </p>
                        <p className={`text-[10px] ${mutedText}`}>
                          ${fmtMoney(c.contract_value_usd)} USD · {FREQUENCY_MAP[c.billing_frequency] || c.billing_frequency}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
                      </td>
                      <td className="px-5 py-4 text-right font-black tabular-nums">
                        ${fmtMoney(c.receivable_usd)}
                      </td>
                      <td className="px-5 py-4 text-right font-black tabular-nums text-indigo-400">
                        ${fmtMoney(c.mrr_usd)}
                      </td>
                      <td className="px-5 py-4 text-right font-bold tabular-nums">
                        ${fmtMoney(aiCost)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span
                          className={`font-black tabular-nums ${
                            marginPct >= 70 ? 'text-emerald-400' : marginPct >= 40 ? 'text-amber-400' : 'text-rose-400'
                          }`}
                        >
                          {fmtPct(marginPct)}
                        </span>
                      </td>
                      {canManageRevenue && (
                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => openContractModal(c)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600/15 border border-indigo-500/30 text-indigo-400 hover:bg-indigo-600 hover:text-white text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer"
                          >
                            <PencilSimple size={14} weight="bold" />
                            <span>Configurar finanzas</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  )
                })}
                {!loading && contracts.length === 0 && (
                  <tr>
                    <td colSpan={canManageRevenue ? 9 : 8} className={`px-6 py-12 text-center text-xs ${mutedText}`}>
                      No hay contratos corporativos registrados para el periodo {month}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-tab 2: Gastos Operativos (OPEX) */}
      {subTab === 'expenses' && (
        <div className="space-y-6">
          {canManageRevenue && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCloneRecurring}
                  disabled={cloningRecurring}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-50 ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Copy size={16} weight="bold" />
                  <span>{cloningRecurring ? 'Clonando...' : 'Clonar recurrentes del mes anterior'}</span>
                </button>
                <button
                  type="button"
                  onClick={openCreateExpense}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-900/20 transition-all cursor-pointer"
                >
                  <Plus size={16} weight="bold" />
                  <span>Registrar gasto OPEX</span>
                </button>
              </div>
              <span className={`text-xs font-bold ${mutedText}`}>
                Total OPEX {month}: <strong className={isLight ? 'text-slate-900' : 'text-white'}>${fmtMoney(kpis.totalOpexUsd)} USD</strong>
              </span>
            </div>
          )}

          {showExpenseForm && canManageRevenue && (
            <form onSubmit={handleSaveExpense} className={`rounded-3xl p-6 md:p-8 border space-y-5 ${cardSurface}`}>
              <div className="flex items-center justify-between gap-4">
                <h4 className="text-sm font-black uppercase tracking-wider">
                  {editingExpenseId ? 'Editar gasto OPEX' : `Nuevo gasto OPEX (${month})`}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowExpenseForm(false)
                    setEditingExpenseId(null)
                  }}
                  aria-label="Cerrar formulario OPEX"
                  className={`p-2 rounded-xl border cursor-pointer ${subSurface}`}
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Categoría</span>
                  <select
                    aria-label="Categoría OPEX"
                    value={expenseForm.category}
                    onChange={(e) => handleExpenseFieldChange('category', e.target.value)}
                    className={inputCls}
                  >
                    {OPEX_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs font-bold md:col-span-2">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Proveedor o concepto</span>
                  <input
                    type="text"
                    aria-label="Proveedor o concepto"
                    required
                    value={expenseForm.vendor_or_concept}
                    onChange={(e) => handleExpenseFieldChange('vendor_or_concept', e.target.value)}
                    placeholder="Ej. Railway Pro / Nómina Ingeniería"
                    className={inputCls}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Moneda</span>
                  <select
                    aria-label="Moneda OPEX"
                    value={expenseForm.currency}
                    onChange={(e) => handleExpenseFieldChange('currency', e.target.value)}
                    className={inputCls}
                  >
                    {CURRENCIES.map((cur) => (
                      <option key={cur} value={cur}>{cur}</option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Monto moneda local</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    aria-label="Monto local OPEX"
                    required
                    value={expenseForm.amount_local}
                    onChange={(e) => handleExpenseFieldChange('amount_local', e.target.value)}
                    placeholder="0.00"
                    className={inputCls}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Equivalente USD</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    aria-label="Monto USD OPEX"
                    required
                    value={expenseForm.amount_usd}
                    onChange={(e) => handleExpenseFieldChange('amount_usd', e.target.value)}
                    placeholder="0.00"
                    className={inputCls}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Notas</span>
                  <input
                    type="text"
                    aria-label="Notas OPEX"
                    value={expenseForm.notes}
                    onChange={(e) => handleExpenseFieldChange('notes', e.target.value)}
                    placeholder="Detalle de factura o centro de costo"
                    className={inputCls}
                  />
                </label>

                <label className="inline-flex items-center gap-2.5 text-xs font-bold cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={expenseForm.is_recurring}
                    onChange={(e) => handleExpenseFieldChange('is_recurring', e.target.checked)}
                    className="h-4 w-4 rounded accent-indigo-600"
                  />
                  <span>Gasto mensual recurrente (clonable al mes siguiente)</span>
                </label>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowExpenseForm(false)
                    setEditingExpenseId(null)
                  }}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider cursor-pointer ${subSurface}`}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingExpense}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle size={16} weight="bold" />
                  <span>{savingExpense ? 'Guardando...' : 'Guardar gasto'}</span>
                </button>
              </div>
            </form>
          )}

          <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className={tableHeadCls}>
                  <tr className="text-[10px] font-black uppercase tracking-widest">
                    <th className="px-5 py-3.5">Categoría</th>
                    <th className="px-5 py-3.5">Proveedor / Concepto</th>
                    <th className="px-5 py-3.5">Moneda / Local</th>
                    <th className="px-5 py-3.5 text-right">Monto USD</th>
                    <th className="px-5 py-3.5">Recurrencia</th>
                    {canManageRevenue && <th className="px-5 py-3.5 text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody className={rowDivideCls}>
                  {expenses.map((exp) => (
                    <tr key={exp.id} className={isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-900/40'}>
                      <td className="px-5 py-4">
                        <Badge color="purple">{OPEX_CATEGORY_MAP[exp.category] || exp.category}</Badge>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-black text-sm">{exp.vendor_or_concept}</p>
                        {exp.notes && <p className={`text-[11px] mt-0.5 ${mutedText}`}>{exp.notes}</p>}
                      </td>
                      <td className="px-5 py-4 font-bold tabular-nums">
                        {fmtMoney(exp.amount_local)} {exp.currency || 'USD'}
                      </td>
                      <td className="px-5 py-4 text-right font-black tabular-nums text-indigo-400">
                        ${fmtMoney(exp.amount_usd)} USD
                      </td>
                      <td className="px-5 py-4">
                        {exp.is_recurring ? <Badge color="blue">Recurrente</Badge> : <Badge color="gray">Puntual</Badge>}
                      </td>
                      {canManageRevenue && (
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditExpense(exp)}
                              aria-label={`Editar ${exp.vendor_or_concept}`}
                              className={`p-2 rounded-xl border transition-colors cursor-pointer ${subSurface}`}
                            >
                              <PencilSimple size={14} weight="bold" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteExpense(exp.id)}
                              disabled={deletingExpenseId === exp.id}
                              aria-label={`Eliminar ${exp.vendor_or_concept}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white text-[11px] font-black transition-all cursor-pointer disabled:opacity-50"
                            >
                              <Trash size={14} weight="bold" />
                              <span>Eliminar</span>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                  {!loading && expenses.length === 0 && (
                    <tr>
                      <td colSpan={canManageRevenue ? 6 : 5} className={`px-6 py-12 text-center text-xs ${mutedText}`}>
                        No hay gastos operativos registrados en {month}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Contract Financial Configuration Modal */}
      {editingContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Configurar finanzas del contrato"
            className={`w-full max-w-2xl rounded-3xl border p-6 md:p-8 max-h-[90vh] overflow-y-auto space-y-6 ${cardSurface}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">
                  Configuración Financiera B2B
                </p>
                <h3 className="text-lg font-black uppercase tracking-tight mt-0.5">
                  {editingContract.company_name || editingContract.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingContract(null)}
                aria-label="Cerrar modal"
                className={`p-2 rounded-xl border cursor-pointer ${subSurface}`}
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <form onSubmit={handleSaveContract} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Moneda de facturación</span>
                  <select
                    aria-label="Moneda de facturación"
                    value={contractForm.billing_currency}
                    onChange={(e) => handleContractFieldChange('billing_currency', e.target.value)}
                    className={inputCls}
                  >
                    {CURRENCIES.map((cur) => (
                      <option key={cur} value={cur}>{cur}</option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Periodicidad</span>
                  <select
                    aria-label="Periodicidad"
                    value={contractForm.billing_frequency}
                    onChange={(e) => handleContractFieldChange('billing_frequency', e.target.value)}
                    className={inputCls}
                  >
                    {BILLING_FREQUENCIES.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Valor contrato (local)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    aria-label="Valor contrato local"
                    value={contractForm.contract_value_local}
                    onChange={(e) => handleContractFieldChange('contract_value_local', e.target.value)}
                    className={inputCls}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Tipo de cambio a USD</span>
                  <input
                    type="number"
                    step="0.000001"
                    min="0.000001"
                    aria-label="Tipo de cambio a USD"
                    value={contractForm.fx_rate_to_usd}
                    onChange={(e) => handleContractFieldChange('fx_rate_to_usd', e.target.value)}
                    className={inputCls}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Valor contrato (USD)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    aria-label="Valor contrato USD"
                    value={contractForm.contract_value_usd}
                    onChange={(e) => handleContractFieldChange('contract_value_usd', e.target.value)}
                    className={inputCls}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Estado de cobro</span>
                  <select
                    aria-label="Estado de cobro"
                    value={contractForm.payment_status}
                    onChange={(e) => handleContractFieldChange('payment_status', e.target.value)}
                    className={inputCls}
                  >
                    {Object.entries(PAYMENT_STATUS_META).map(([val, meta]) => (
                      <option key={val} value={val}>{meta.label}</option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Monto pagado (USD)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    aria-label="Monto pagado USD"
                    value={contractForm.amount_paid_usd}
                    onChange={(e) => handleContractFieldChange('amount_paid_usd', e.target.value)}
                    className={inputCls}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Fecha de factura</span>
                  <input
                    type="date"
                    aria-label="Fecha de factura"
                    value={contractForm.invoice_issued_on}
                    onChange={(e) => handleContractFieldChange('invoice_issued_on', e.target.value)}
                    className={inputCls}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Fecha de vencimiento</span>
                  <input
                    type="date"
                    aria-label="Fecha de vencimiento"
                    value={contractForm.payment_due_on}
                    onChange={(e) => handleContractFieldChange('payment_due_on', e.target.value)}
                    className={inputCls}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold">
                  <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Fecha de pago</span>
                  <input
                    type="date"
                    aria-label="Fecha de pago"
                    value={contractForm.paid_on}
                    onChange={(e) => handleContractFieldChange('paid_on', e.target.value)}
                    className={inputCls}
                  />
                </label>
              </div>

              <label className="grid gap-1.5 text-xs font-bold">
                <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>Notas financieras</span>
                <textarea
                  rows={2}
                  aria-label="Notas financieras"
                  value={contractForm.finance_notes}
                  onChange={(e) => handleContractFieldChange('finance_notes', e.target.value)}
                  placeholder="Orden de compra, retenciones fiscales o acuerdo de parcialidades"
                  className={inputCls}
                />
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingContract(null)}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider cursor-pointer ${subSurface}`}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingContract}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle size={16} weight="bold" />
                  <span>{savingContract ? 'Guardando...' : 'Guardar finanzas'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default RevenueTab
