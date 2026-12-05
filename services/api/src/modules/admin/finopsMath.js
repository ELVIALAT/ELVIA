// finopsMath — Motor matemático puro para Revenue, Cartera, OPEX y Estado de Resultados (P&L) en tiempo real.
// Sin dependencias de red ni BD → 100% determinista y verificable en tests unitarios.

const EXPENSE_CATEGORIES = [
  'payroll',
  'cloud_infra',
  'ai_apis',
  'saas_licenses',
  'marketing_sales',
  'legal_admin',
  'taxes_fees',
  'other',
]

const CURRENCIES = ['USD', 'MXN', 'COP', 'CLP', 'PEN', 'ARS', 'EUR']
const BILLING_FREQUENCIES = ['monthly', 'quarterly', 'semiannual', 'annual', 'one_time']
const PAYMENT_STATUSES = ['draft', 'pending', 'partial', 'paid', 'overdue']

const round2 = (n) => Math.round(Number(n || 0) * 100) / 100
const round4 = (n) => Math.round(Number(n || 0) * 10000) / 10000

/**
 * Valida y normaliza un periodo mensual `YYYY-MM` (o `YYYY-MM-01`).
 * Devuelve `null` si el formato o calendario es inválido.
 */
function parsePeriodMonth(rawMonth, fallbackDate = new Date()) {
  let year
  let monthNum

  if (rawMonth === undefined || rawMonth === null || String(rawMonth).trim() === '') {
    if (!(fallbackDate instanceof Date) || Number.isNaN(fallbackDate.getTime())) {
      return null
    }
    year = fallbackDate.getUTCFullYear()
    monthNum = fallbackDate.getUTCMonth() + 1
  } else {
    if (typeof rawMonth !== 'string') return null
    const m = /^(\d{4})-(\d{2})(?:-01)?$/.exec(rawMonth.trim())
    if (!m) return null
    year = Number(m[1])
    monthNum = Number(m[2])
    if (!Number.isInteger(year) || !Number.isInteger(monthNum) || year < 2000 || year > 2100 || monthNum < 1 || monthNum > 12) {
      return null
    }
  }

  const mm = String(monthNum).padStart(2, '0')
  const month = `${year}-${mm}`
  const periodMonthDate = `${year}-${mm}-01`
  const monthStartDate = new Date(Date.UTC(year, monthNum - 1, 1, 0, 0, 0, 0))
  const nextMonthStartDate = new Date(Date.UTC(year, monthNum, 1, 0, 0, 0, 0))
  const monthEndDate = new Date(Date.UTC(year, monthNum, 0, 0, 0, 0, 0))
  const prevMonthStartDate = new Date(Date.UTC(year, monthNum - 2, 1, 0, 0, 0, 0))

  return {
    month,
    periodMonthDate,
    monthStartIso: monthStartDate.toISOString(),
    nextMonthStartIso: nextMonthStartDate.toISOString(),
    monthEndDateStr: monthEndDate.toISOString().slice(0, 10),
    prevPeriodMonthDate: prevMonthStartDate.toISOString().slice(0, 10),
  }
}

function computeOneTimeDurationMonths(contract) {
  const startRaw = contract?.contract_starts_on ? String(contract.contract_starts_on).slice(0, 10) : null
  const endRaw = contract?.contract_ends_on ? String(contract.contract_ends_on).slice(0, 10) : null

  if (startRaw && endRaw) {
    const startMs = Date.parse(`${startRaw}T00:00:00Z`)
    const endMs = Date.parse(`${endRaw}T00:00:00Z`)
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      const daysInclusive = (endMs - startMs) / 86400000 + 1
      return Math.max(1, Math.round(daysInclusive / 30.4375))
    }
  }

  return Math.max(1, Math.round(Number(contract?.license_days || 90) / 30))
}

/**
 * Convierte el valor contractual USD a MRR recurrente y a ingreso reconocido mensual devengado.
 */
function normalizeContractMonthlyUsd(contract) {
  const val = Math.max(0, Number(contract?.contract_value_usd || 0))
  const freq = contract?.billing_frequency || 'annual'

  switch (freq) {
    case 'monthly':
      return { mrrUsd: val, recognizedMonthlyUsd: val }
    case 'quarterly':
      return { mrrUsd: val / 3, recognizedMonthlyUsd: val / 3 }
    case 'semiannual':
      return { mrrUsd: val / 6, recognizedMonthlyUsd: val / 6 }
    case 'one_time': {
      const hasStart = Boolean(contract?.contract_starts_on)
      const hasInvoiceOnly = !hasStart && Boolean(contract?.invoice_issued_on)
      const durationMonths = hasInvoiceOnly ? 1 : computeOneTimeDurationMonths(contract)
      return { mrrUsd: 0, recognizedMonthlyUsd: val / durationMonths }
    }
    case 'annual':
    default:
      return { mrrUsd: val / 12, recognizedMonthlyUsd: val / 12 }
  }
}

/**
 * Determina si un contrato participa como activo en el mes contable `[monthStartStr, monthEndStr]`.
 */
function isContractActiveInMonth(contract, monthStartStr, monthEndStr) {
  if (!contract) return false
  if (contract.is_active === false || contract.companies?.is_active === false) return false
  if (contract.payment_status === 'draft') return false

  const startStr = contract.contract_starts_on ? String(contract.contract_starts_on).slice(0, 10) : null
  const endStr = contract.contract_ends_on ? String(contract.contract_ends_on).slice(0, 10) : null

  if (startStr && monthEndStr && startStr > monthEndStr) return false
  if (endStr && monthStartStr && endStr < monthStartStr) return false

  // A1: Contratos `one_time` solo devengan dentro de su ventana finita de amortización
  // `[contract_starts_on, start + durationMonths)` (o en el mes único de `invoice_issued_on`
  // si aún no tienen `contract_starts_on`). Sin ambas fechas no reconocen ingreso.
  if (contract.billing_frequency === 'one_time' && monthStartStr) {
    const targetYear = Number(monthStartStr.slice(0, 4))
    const targetMonth = Number(monthStartStr.slice(5, 7))
    if (!Number.isInteger(targetYear) || !Number.isInteger(targetMonth)) return false

    if (startStr) {
      const startYear = Number(startStr.slice(0, 4))
      const startMonth = Number(startStr.slice(5, 7))
      if (!Number.isInteger(startYear) || !Number.isInteger(startMonth)) return false
      const durationMonths = computeOneTimeDurationMonths(contract)
      const monthsElapsed = (targetYear - startYear) * 12 + (targetMonth - startMonth)
      if (monthsElapsed < 0 || monthsElapsed >= durationMonths) return false
      return true
    }

    const invoiceStr = contract.invoice_issued_on ? String(contract.invoice_issued_on).slice(0, 10) : null
    if (invoiceStr) {
      return invoiceStr.slice(0, 7) === monthStartStr.slice(0, 7)
    }

    return false
  }

  return true
}

/**
 * Calcula KPIs financieros consolidados, P&L mensual, desglose OPEX por categoría
 * y rentabilidad unitaria por cliente B2B cruzada con costo IA real del mes.
 */
function computeFinancialSummary({
  contracts = [],
  aiCostByCompany = {},
  globalAiCostMonthUsd,
  expenses = [],
  monthMeta,
  todayStr,
} = {}) {
  const effectiveToday = todayStr || new Date().toISOString().slice(0, 10)
  const monthStartStr = monthMeta?.periodMonthDate || (monthMeta?.month ? `${monthMeta.month}-01` : null)
  const monthEndStr = monthMeta?.monthEndDateStr || null

  let activeContractsCount = 0
  let totalMrrRaw = 0
  let totalRecognizedRaw = 0
  let cashCollectedRaw = 0
  let accountsReceivableRaw = 0
  let overdueReceivableRaw = 0

  const enrichedContracts = (contracts || []).map((c) => {
    const companyIsActive = c.is_active !== false && c.companies?.is_active !== false
    const companyName = c.company_name || c.companies?.name || null
    const companySlug = c.company_slug || c.companies?.slug || null
    const paymentStatus = c.payment_status || 'pending'
    const isDraft = paymentStatus === 'draft'

    const contractValueUsd = round2(Math.max(0, Number(c.contract_value_usd || 0)))
    const amountPaidUsd = round2(Math.max(0, Number(c.amount_paid_usd || 0)))
    const receivableUsd = !companyIsActive || isDraft || paymentStatus === 'paid'
      ? 0
      : round2(Math.max(0, contractValueUsd - amountPaidUsd))

    const dueOn = c.payment_due_on ? String(c.payment_due_on).slice(0, 10) : null
    const isOverdue = Boolean(
      companyIsActive &&
      !isDraft &&
      receivableUsd > 0 &&
      (paymentStatus === 'overdue' || (dueOn && dueOn < effectiveToday))
    )

    const activeInMonth = isContractActiveInMonth(c, monthStartStr, monthEndStr)
    const norm = activeInMonth
      ? normalizeContractMonthlyUsd(c)
      : { mrrUsd: 0, recognizedMonthlyUsd: 0 }

    const aiCostRaw = Math.max(0, Number(aiCostByCompany?.[c.company_id] || 0))
    const grossProfitContract = activeInMonth
      ? round2(norm.recognizedMonthlyUsd - aiCostRaw)
      : round2(-aiCostRaw)
    const grossMarginContractPct = norm.recognizedMonthlyUsd > 0
      ? round2(((norm.recognizedMonthlyUsd - aiCostRaw) / norm.recognizedMonthlyUsd) * 100)
      : 0

    if (activeInMonth) {
      activeContractsCount += 1
      totalMrrRaw += norm.mrrUsd
      totalRecognizedRaw += norm.recognizedMonthlyUsd
    }

    const paidOn = c.paid_on ? String(c.paid_on).slice(0, 10) : null
    if (
      companyIsActive &&
      !isDraft &&
      amountPaidUsd > 0 &&
      paidOn &&
      monthStartStr &&
      monthEndStr &&
      paidOn >= monthStartStr &&
      paidOn <= monthEndStr
    ) {
      cashCollectedRaw += amountPaidUsd
    }

    if (companyIsActive && !isDraft) {
      accountsReceivableRaw += receivableUsd
      if (isOverdue) {
        overdueReceivableRaw += receivableUsd
      }
    }

    return {
      ...c,
      company_name: companyName,
      company_slug: companySlug,
      is_active: companyIsActive,
      contract_value_usd: contractValueUsd,
      amount_paid_usd: amountPaidUsd,
      active_in_month: activeInMonth,
      receivable_usd: receivableUsd,
      is_overdue: isOverdue,
      mrr_usd: round2(norm.mrrUsd),
      recognized_monthly_usd: round2(norm.recognizedMonthlyUsd),
      ai_cost_month_usd: round4(aiCostRaw),
      gross_profit_usd: grossProfitContract,
      gross_margin_pct: grossMarginContractPct,
    }
  })

  enrichedContracts.sort(
    (a, b) =>
      b.recognized_monthly_usd - a.recognized_monthly_usd ||
      b.contract_value_usd - a.contract_value_usd ||
      String(a.company_name || '').localeCompare(String(b.company_name || ''))
  )

  const sumTenantAi = Object.values(aiCostByCompany || {}).reduce(
    (acc, val) => acc + Math.max(0, Number(val || 0)),
    0
  )
  const effectiveCogsRaw =
    globalAiCostMonthUsd !== undefined && globalAiCostMonthUsd !== null
      ? Math.max(Number(globalAiCostMonthUsd || 0), sumTenantAi)
      : sumTenantAi

  const opexByCategory = {}
  for (const cat of EXPENSE_CATEGORIES) {
    opexByCategory[cat] = 0
  }

  let totalOpexRaw = 0
  for (const exp of expenses || []) {
    if (!exp) continue
    const amt = Math.max(0, Number(exp.amount_usd || 0))
    const cat = EXPENSE_CATEGORIES.includes(exp.category) ? exp.category : 'other'
    opexByCategory[cat] = round2((opexByCategory[cat] || 0) + amt)
    totalOpexRaw += amt
  }

  const mrrUsd = round2(totalMrrRaw)
  const arrUsd = round2(totalMrrRaw * 12)
  const recognizedRevenueUsd = round2(totalRecognizedRaw)
  const cashCollectedUsd = round2(cashCollectedRaw)
  const accountsReceivableUsd = round2(accountsReceivableRaw)
  const overdueReceivableUsd = round2(overdueReceivableRaw)
  const cogsAiUsd = round2(effectiveCogsRaw)
  const grossProfitUsd = round2(recognizedRevenueUsd - cogsAiUsd)
  const grossMarginPct = recognizedRevenueUsd > 0
    ? round2((grossProfitUsd / recognizedRevenueUsd) * 100)
    : 0
  const totalOpexUsd = round2(totalOpexRaw)
  const ebitdaUsd = round2(grossProfitUsd - totalOpexUsd)
  const ebitdaMarginPct = recognizedRevenueUsd > 0
    ? round2((ebitdaUsd / recognizedRevenueUsd) * 100)
    : 0

  return {
    kpis: {
      activeContractsCount,
      mrrUsd,
      arrUsd,
      recognizedRevenueUsd,
      cashCollectedUsd,
      accountsReceivableUsd,
      overdueReceivableUsd,
      cogsAiUsd,
      grossProfitUsd,
      grossMarginPct,
      totalOpexUsd,
      ebitdaUsd,
      ebitdaMarginPct,
    },
    contracts: enrichedContracts,
    opexByCategory,
  }
}

module.exports = {
  EXPENSE_CATEGORIES,
  CURRENCIES,
  BILLING_FREQUENCIES,
  PAYMENT_STATUSES,
  round2,
  round4,
  parsePeriodMonth,
  normalizeContractMonthlyUsd,
  isContractActiveInMonth,
  computeFinancialSummary,
}
