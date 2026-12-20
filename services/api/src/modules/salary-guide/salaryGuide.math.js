// salaryGuide.math.js — Motor determinístico de normalización, percentiles y validación CSV.
// Sin dependencias de red ni de IA: $0 de costo por cálculo y cero alucinación en cifras.

const SENIORITY_LEVELS = ['analyst', 'specialist', 'manager', 'senior_manager', 'director', 'vp_c_level']
const COMPANY_SIZES = ['all', 'pyme', 'mid', 'enterprise']
const PERIOD_BASES = ['monthly', 'annual']

const DEFAULT_FX_RATES = {
  USD: 1,
  MXN: 18.5,
  COP: 4100,
  CLP: 950,
  PEN: 3.75,
  GTQ: 7.75,
  CRC: 515,
  PAB: 1,
  DOP: 60,
  ARS: 1050,
  EUR: 0.92,
}

const CSV_HEADERS = [
  'country_code',
  'region_city',
  'currency',
  'functional_area',
  'role_title_es',
  'role_title_en',
  'role_aliases',
  'seniority',
  'company_size',
  'period_basis',
  'payments_per_year',
  'p25',
  'p50',
  'p75',
  'variable_bonus_pct_min',
  'variable_bonus_pct_max',
  'notes_es',
  'notes_en',
]

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100
}

function roundInt(n) {
  return Math.round(Number(n))
}

function stripAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function getFxRate(currency, fxRates = {}) {
  const code = String(currency || 'USD').toUpperCase()
  const raw = fxRates?.[code] ?? DEFAULT_FX_RATES[code]
  const num = Number(raw)
  return Number.isFinite(num) && num > 0 ? num : null
}

function toUsd(amount, currency, fxRates = {}) {
  const num = Number(amount)
  if (!Number.isFinite(num)) return null
  const rate = getFxRate(currency, fxRates)
  if (!rate) return null
  return roundInt(num / rate)
}

function convertCurrency(amount, fromCurrency, toCurrency, fxRates = {}) {
  const num = Number(amount)
  if (!Number.isFinite(num)) return null
  const from = String(fromCurrency || '').toUpperCase()
  const to = String(toCurrency || '').toUpperCase()
  if (from === to) return round2(num)
  const fromRate = getFxRate(from, fxRates)
  const toRate = getFxRate(to, fxRates)
  if (!fromRate || !toRate) return null
  return round2((num / fromRate) * toRate)
}

/**
 * Normaliza la compensación del participante a base mensual y anual bruta.
 */
function normalizeCompensation({
  baseAmount,
  periodBasis = 'monthly',
  paymentsPerYear = 12,
  annualBonusAmount = 0,
  variableBonusPct = 0,
} = {}) {
  const base = Number(baseAmount)
  const payments = Math.min(16, Math.max(12, Number(paymentsPerYear) || 12))
  if (!Number.isFinite(base) || base <= 0) {
    return null
  }
  const annualBase = periodBasis === 'annual' ? base : base * payments
  const monthlyBase = annualBase / 12
  const bonusFixed = Number.isFinite(Number(annualBonusAmount)) && Number(annualBonusAmount) > 0
    ? Number(annualBonusAmount)
    : 0
  const bonusFromPct = Number.isFinite(Number(variableBonusPct)) && Number(variableBonusPct) > 0
    ? annualBase * (Number(variableBonusPct) / 100)
    : 0
  const annualBonus = bonusFixed > 0 ? bonusFixed : bonusFromPct
  const annualTotal = annualBase + annualBonus
  const monthlyEquivalentTotal = annualTotal / 12

  return {
    monthlyBase: roundInt(monthlyBase),
    annualBase: roundInt(annualBase),
    annualBonus: roundInt(annualBonus),
    annualTotal: roundInt(annualTotal),
    monthlyEquivalentTotal: roundInt(monthlyEquivalentTotal),
    paymentsPerYear: payments,
  }
}

/**
 * Normaliza una banda de mercado (salary_benchmarks) a mensual y anual bruto + equivalencia USD.
 */
function normalizeBenchmark(row, fxRates = {}) {
  const payments = Math.min(16, Math.max(12, Number(row.payments_per_year) || 12))
  const toMonthly = (v) => {
    const n = Number(v)
    return row.period_basis === 'annual' ? n / 12 : (n * payments) / 12
  }
  const toAnnual = (v) => {
    const n = Number(v)
    return row.period_basis === 'annual' ? n : n * payments
  }

  const monthlyLocal = {
    p25: roundInt(toMonthly(row.p25)),
    p50: roundInt(toMonthly(row.p50)),
    p75: roundInt(toMonthly(row.p75)),
  }
  const annualLocal = {
    p25: roundInt(toAnnual(row.p25)),
    p50: roundInt(toAnnual(row.p50)),
    p75: roundInt(toAnnual(row.p75)),
  }
  const monthlyUsd = {
    p25: toUsd(monthlyLocal.p25, row.currency, fxRates),
    p50: toUsd(monthlyLocal.p50, row.currency, fxRates),
    p75: toUsd(monthlyLocal.p75, row.currency, fxRates),
  }
  const annualUsd = {
    p25: toUsd(annualLocal.p25, row.currency, fxRates),
    p50: toUsd(annualLocal.p50, row.currency, fxRates),
    p75: toUsd(annualLocal.p75, row.currency, fxRates),
  }

  return {
    currency: row.currency,
    paymentsPerYear: payments,
    fxRateToUsd: getFxRate(row.currency, fxRates),
    monthlyLocal,
    annualLocal,
    monthlyUsd,
    annualUsd,
  }
}

/**
 * Estima el percentil (1..99) por interpolación lineal por tramos contra P25 / P50 / P75.
 */
function estimatePercentile(value, { p25, p50, p75 }) {
  const v = Number(value)
  const a = Number(p25)
  const b = Number(p50)
  const c = Number(p75)
  if (![v, a, b, c].every(Number.isFinite) || a <= 0 || b < a || c < b) {
    return null
  }
  let pct
  if (v < a) {
    // Extrapolación proporcional suave debajo de P25
    const ratio = v / a
    pct = 25 * Math.max(0.04, ratio)
  } else if (v <= b) {
    pct = b === a ? 37 : 25 + ((v - a) / (b - a)) * 25
  } else if (v <= c) {
    pct = c === b ? 62 : 50 + ((v - b) / (c - b)) * 25
  } else {
    // Extrapolación acotada por encima de P75
    const spread = Math.max(c - b, c * 0.25)
    pct = 75 + ((v - c) / spread) * 24
  }
  return Math.min(99, Math.max(1, Math.round(pct)))
}

function classifyPosition(percentile) {
  if (percentile == null) return null
  if (percentile < 25) return 'below_market'
  if (percentile < 50) return 'competitive'
  if (percentile < 75) return 'above_median'
  return 'top_quartile'
}

function buildGap(value, reference, currency, fxRates) {
  const diff = roundInt(value - reference)
  const pct = reference > 0 ? round2(((value - reference) / reference) * 100) : null
  return {
    amountLocal: diff,
    amountUsd: toUsd(diff, currency, fxRates),
    pct,
  }
}

/**
 * Compara la compensación actual (y esperada opcional) del participante frente a una banda.
 */
function computeComparison({ benchmark, fxRates = {}, userInput = {} }) {
  const normBench = normalizeBenchmark(benchmark, fxRates)
  const targetCurrency = String(benchmark.currency || 'MXN').toUpperCase()
  const inputCurrency = String(userInput.currency || targetCurrency).toUpperCase()

  const convertToBench = (amount) => {
    const num = Number(amount)
    if (!Number.isFinite(num) || num <= 0) return null
    return convertCurrency(num, inputCurrency, targetCurrency, fxRates)
  }

  const currentBaseConverted = convertToBench(userInput.currentSalary)
  const currentBonusConverted = convertToBench(userInput.annualBonusAmount) || 0
  const currentNorm = currentBaseConverted
    ? normalizeCompensation({
        baseAmount: currentBaseConverted,
        periodBasis: userInput.periodBasis || 'monthly',
        paymentsPerYear: userInput.paymentsPerYear || 12,
        annualBonusAmount: currentBonusConverted,
        variableBonusPct: userInput.variableBonusPct || 0,
      })
    : null

  const expectedBaseConverted = convertToBench(userInput.expectedSalary)
  const expectedNorm = expectedBaseConverted
    ? normalizeCompensation({
        baseAmount: expectedBaseConverted,
        periodBasis: userInput.periodBasis || 'monthly',
        paymentsPerYear: userInput.paymentsPerYear || 12,
        annualBonusAmount: 0,
        variableBonusPct: userInput.variableBonusPct || 0,
      })
    : null

  const buildEval = (comp) => {
    if (!comp) return null
    const percentile = estimatePercentile(comp.monthlyBase, normBench.monthlyLocal)
    const annualPercentile = estimatePercentile(comp.annualBase, normBench.annualLocal)
    return {
      monthlyBaseLocal: comp.monthlyBase,
      monthlyBaseUsd: toUsd(comp.monthlyBase, targetCurrency, fxRates),
      annualBaseLocal: comp.annualBase,
      annualBaseUsd: toUsd(comp.annualBase, targetCurrency, fxRates),
      annualBonusLocal: comp.annualBonus,
      annualTotalLocal: comp.annualTotal,
      annualTotalUsd: toUsd(comp.annualTotal, targetCurrency, fxRates),
      monthlyEquivalentTotalLocal: comp.monthlyEquivalentTotal,
      percentile,
      annualPercentile,
      position: classifyPosition(percentile),
      gapVsP50Monthly: buildGap(comp.monthlyBase, normBench.monthlyLocal.p50, targetCurrency, fxRates),
      gapVsP75Monthly: buildGap(comp.monthlyBase, normBench.monthlyLocal.p75, targetCurrency, fxRates),
      gapVsP50Annual: buildGap(comp.annualBase, normBench.annualLocal.p50, targetCurrency, fxRates),
      gapVsP75Annual: buildGap(comp.annualBase, normBench.annualLocal.p75, targetCurrency, fxRates),
    }
  }

  return {
    benchmark: normBench,
    inputCurrency,
    benchmarkCurrency: targetCurrency,
    current: buildEval(currentNorm),
    expected: buildEval(expectedNorm),
  }
}

function parseOptionalInt(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null
  const num = Number(String(raw).replace(/[,\s%]/g, ''))
  return Number.isFinite(num) ? Math.round(num) : NaN
}

function parseNumeric(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return NaN
  const cleaned = String(raw).replace(/[$,\s]/g, '')
  const num = Number(cleaned)
  return Number.isFinite(num) ? num : NaN
}

/**
 * Valida filas provenientes de CSV/Excel antes de importar a salary_benchmarks.
 */
function validateImportRows(rows = []) {
  const validRows = []
  const errors = []
  const seenKeys = new Set()

  if (!Array.isArray(rows) || rows.length === 0) {
    return { validRows: [], errors: [{ row: 0, message: 'El archivo no contiene filas para importar.' }] }
  }

  rows.forEach((raw, idx) => {
    const rowNum = idx + 1
    const rowErrors = []

    const country_code = String(raw?.country_code || '').trim().toUpperCase()
    const region_city = String(raw?.region_city || 'Nacional').trim() || 'Nacional'
    const currency = String(raw?.currency || '').trim().toUpperCase()
    const functional_area = String(raw?.functional_area || '').trim()
    const role_title_es = String(raw?.role_title_es || '').trim()
    const role_title_en = String(raw?.role_title_en || role_title_es).trim()
    const rawAliases = Array.isArray(raw?.role_aliases)
      ? raw.role_aliases
      : String(raw?.role_aliases || '').split(/[;|]/)
    const role_aliases = [...new Set(rawAliases.map((s) => String(s || '').trim()).filter(Boolean))].slice(0, 20)
    const seniority = String(raw?.seniority || '').trim().toLowerCase()
    const company_size = String(raw?.company_size || 'all').trim().toLowerCase() || 'all'
    const period_basis = String(raw?.period_basis || 'monthly').trim().toLowerCase() || 'monthly'
    const payments_per_year = raw?.payments_per_year === '' || raw?.payments_per_year == null
      ? 12
      : parseOptionalInt(raw.payments_per_year)
    const p25 = parseNumeric(raw?.p25)
    const p50 = parseNumeric(raw?.p50)
    const p75 = parseNumeric(raw?.p75)
    const variable_bonus_pct_min = parseOptionalInt(raw?.variable_bonus_pct_min)
    const variable_bonus_pct_max = parseOptionalInt(raw?.variable_bonus_pct_max)
    const notes_es = raw?.notes_es ? String(raw.notes_es).trim().slice(0, 500) : null
    const notes_en = raw?.notes_en ? String(raw.notes_en).trim().slice(0, 500) : null

    if (!/^[A-Z]{2}$/.test(country_code)) rowErrors.push('country_code debe ser ISO-2 (ej. MX, CO, CL).')
    if (!/^[A-Z]{3}$/.test(currency)) rowErrors.push('currency debe ser ISO-3 (ej. MXN, USD, COP).')
    if (functional_area.length < 2) rowErrors.push('functional_area es obligatorio.')
    if (role_title_es.length < 2) rowErrors.push('role_title_es es obligatorio.')
    if (role_title_en.length < 2) rowErrors.push('role_title_en es obligatorio.')
    if (!SENIORITY_LEVELS.includes(seniority)) rowErrors.push(`seniority inválido (${SENIORITY_LEVELS.join(', ')}).`)
    if (!COMPANY_SIZES.includes(company_size)) rowErrors.push(`company_size inválido (${COMPANY_SIZES.join(', ')}).`)
    if (!PERIOD_BASES.includes(period_basis)) rowErrors.push(`period_basis inválido (${PERIOD_BASES.join(', ')}).`)
    if (!Number.isInteger(payments_per_year) || payments_per_year < 12 || payments_per_year > 16) {
      rowErrors.push('payments_per_year debe estar entre 12 y 16.')
    }
    if (!Number.isFinite(p25) || p25 <= 0) rowErrors.push('p25 debe ser mayor a 0.')
    if (!Number.isFinite(p50) || p50 < p25) rowErrors.push('p50 debe ser mayor o igual a p25.')
    if (!Number.isFinite(p75) || p75 < p50) rowErrors.push('p75 debe ser mayor o igual a p50.')
    if (variable_bonus_pct_min !== null && (!Number.isInteger(variable_bonus_pct_min) || variable_bonus_pct_min < 0 || variable_bonus_pct_min > 200)) {
      rowErrors.push('variable_bonus_pct_min debe estar entre 0 y 200.')
    }
    if (variable_bonus_pct_max !== null && (!Number.isInteger(variable_bonus_pct_max) || variable_bonus_pct_max < 0 || variable_bonus_pct_max > 200)) {
      rowErrors.push('variable_bonus_pct_max debe estar entre 0 y 200.')
    }
    if (variable_bonus_pct_min !== null && variable_bonus_pct_max !== null && variable_bonus_pct_max < variable_bonus_pct_min) {
      rowErrors.push('variable_bonus_pct_max debe ser >= variable_bonus_pct_min.')
    }

    const dedupeKey = [country_code, region_city.toLowerCase(), functional_area.toLowerCase(), role_title_es.toLowerCase(), seniority, company_size].join('|')
    if (seenKeys.has(dedupeKey)) {
      rowErrors.push('Fila duplicada dentro del archivo.')
    } else {
      seenKeys.add(dedupeKey)
    }

    if (rowErrors.length > 0) {
      errors.push({ row: rowNum, role: role_title_es || '(sin puesto)', message: rowErrors.join(' ') })
    } else {
      validRows.push({
        country_code,
        region_city,
        currency,
        functional_area,
        role_title_es,
        role_title_en,
        role_aliases,
        seniority,
        company_size,
        period_basis,
        salary_type: 'gross',
        payments_per_year,
        p25: round2(p25),
        p50: round2(p50),
        p75: round2(p75),
        variable_bonus_pct_min,
        variable_bonus_pct_max,
        notes_es,
        notes_en,
      })
    }
  })

  return { validRows, errors }
}

function buildTemplateCsv() {
  const sample = [
    'MX', 'Nacional', 'MXN', 'Tecnología',
    'Gerente de Ingeniería de Software', 'Software Engineering Manager',
    'engineering manager;gerente ti;head of engineering',
    'manager', 'all', 'monthly', '12',
    '75000', '98000', '125000', '10', '20',
    'Incluye gestión de equipos multidisciplinarios.', 'Covers cross-functional team leadership.',
  ]
  const esc = (v) => {
    const s = String(v ?? '')
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [CSV_HEADERS.join(','), sample.map(esc).join(',')].join('\n') + '\n'
}

module.exports = {
  SENIORITY_LEVELS,
  COMPANY_SIZES,
  PERIOD_BASES,
  DEFAULT_FX_RATES,
  CSV_HEADERS,
  stripAccents,
  getFxRate,
  toUsd,
  convertCurrency,
  normalizeCompensation,
  normalizeBenchmark,
  estimatePercentile,
  classifyPosition,
  computeComparison,
  validateImportRows,
  buildTemplateCsv,
}
