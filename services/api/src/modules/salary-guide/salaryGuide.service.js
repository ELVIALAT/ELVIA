// salaryGuide.service.js — Lógica de negocio para participantes y administración del Compendio Salarial ELVIA.

const { complete } = require('../../platform/ai/complete')
const { TASKS } = require('../../platform/ai/policy')
const { recordAuditEvent } = require('../admin/audit.service')
const {
  SENIORITY_LEVELS,
  COMPANY_SIZES,
  DEFAULT_FX_RATES,
  stripAccents,
  normalizeBenchmark,
  computeComparison,
  validateImportRows,
  buildTemplateCsv,
} = require('./salaryGuide.math')

function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

function getEffectiveFxRates(edition) {
  return { ...DEFAULT_FX_RATES, ...(edition?.fx_rates || {}) }
}

function extractJsonObject(rawText) {
  const txt = String(rawText || '').trim()
  if (!txt) return null
  try {
    return JSON.parse(txt)
  } catch {
    const start = txt.indexOf('{')
    const end = txt.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(txt.slice(start, end + 1))
      } catch {
        return null
      }
    }
    return null
  }
}

function buildFallbackStrategy({ benchmark, comparison, locale = 'es' }) {
  const isEn = locale === 'en'
  const cur = benchmark.currency
  const p25 = comparison.benchmark.monthlyLocal.p25
  const p50 = comparison.benchmark.monthlyLocal.p50
  const p75 = comparison.benchmark.monthlyLocal.p75
  const pct = comparison.current?.percentile ?? 50
  const anchor = Math.round(pct >= 65 ? p75 : (p50 + p75) / 2)
  const floor = Math.round(pct >= 50 ? p50 : (p25 + p50) / 2)
  const fmt = (n) => `${cur} ${Number(n).toLocaleString(isEn ? 'en-US' : 'es-MX')}`
  const positionLabelEs = pct >= 70
    ? 'en la parte alta del rango habitual del mercado'
    : pct >= 45
      ? 'en una zona media competitiva dentro del mercado'
      : 'por debajo de la referencia habitual del mercado'
  const positionLabelEn = pct >= 70
    ? 'in the upper end of the typical market range'
    : pct >= 45
      ? 'in a solid mid-market range'
      : 'below the typical market range'

  if (isEn) {
    return {
      source: 'fallback',
      recommended_range: {
        floor_monthly: floor,
        target_monthly: p50,
        anchor_monthly: anchor,
        currency: cur,
      },
      summary: `Your current base compensation sits ${positionLabelEn} for ${benchmark.role_title_en} in ${benchmark.country_code}. Opening your conversation around ${fmt(anchor)} keeps expectations natural and aligned with your scope.`,
      arguments: [
        `Recruiters weigh more than a title: frame your range around the sector, company size, budget or operational scope, and size of the team you lead.`,
        `Separate monthly base salary from annual bonuses and benefits so both sides compare the exact same structure during the conversation.`,
        `Anchor your value on 2–3 concrete business outcomes from your recent roles (growth, cost savings, service levels, or team execution).`,
      ],
      expectation_script: `I am focused on roles where I can bring measurable impact with this scope in ${benchmark.country_code}. Considering the industry, company size, and leadership responsibilities of the position, I am targeting a gross monthly base salary around ${fmt(anchor)}, and I am open to evaluating the full package including variable bonus and benefits.`,
      non_salary_levers: [
        'Performance-linked annual bonus or sign-on adjustment',
        '6-month compensation review tied to agreed KPIs',
        'Hybrid/remote flexibility, executive training budget, or extra PTO',
      ],
    }
  }

  return {
    source: 'fallback',
    recommended_range: {
      floor_monthly: floor,
      target_monthly: p50,
      anchor_monthly: anchor,
      currency: cur,
    },
    summary: `Tu sueldo base actual se ubica ${positionLabelEs} para ${benchmark.role_title_es} en ${benchmark.country_code}. Abrir la conversación cerca de ${fmt(anchor)} mensuales te mantiene competitivo y alineado al alcance del puesto.`,
    arguments: [
      'Los reclutadores no solo miran el título del puesto: contextualiza tu rango según el sector, el tamaño de la empresa, el alcance operativo y el equipo que lideras.',
      'Habla siempre del sueldo base mensual por separado del bono anual y las prestaciones superiores, para evitar confusiones al comparar ofertas.',
      'Respalda tu expectativa con 2 o 3 logros concretos de tus últimos roles (ahorros, crecimiento, nivel de servicio o resultados del equipo a tu cargo).',
    ],
    expectation_script: `Busco una posición donde pueda generar impacto real desde el primer trimestre. Considerando el sector, el tamaño de la compañía y la responsabilidad del equipo en ${benchmark.country_code}, mi referencia de sueldo base bruto mensual ronda los ${fmt(anchor)}, con apertura para revisarla según el paquete completo de bono y prestaciones.`,
    non_salary_levers: [
      'Bono anual por desempeño o bono de incorporación',
      'Revisión salarial a los 6 meses vinculada a metas claras',
      'Flexibilidad híbrida/remota, presupuesto de formación o días adicionales de descanso',
    ],
  }
}

async function getPublishedEdition(db) {
  const { data, error } = await db
    .from('salary_guide_editions')
    .select('id, code, title, year, status, methodology_note_es, methodology_note_en, fx_rates, published_at')
    .eq('status', 'published')
    .maybeSingle()
  if (error) throw httpError(503, 'No se pudo consultar la guía salarial.')
  return data
}

async function getPublishedMeta(db) {
  const edition = await getPublishedEdition(db)
  if (!edition) {
    return {
      edition: null,
      countries: [],
      areas: [],
      seniorities: SENIORITY_LEVELS,
      companySizes: COMPANY_SIZES,
      fxRates: DEFAULT_FX_RATES,
    }
  }

  const { data: rows, error } = await db
    .from('salary_benchmarks')
    .select('country_code, currency, functional_area, seniority, company_size')
    .eq('edition_id', edition.id)
    .range(0, 4999)
  if (error) throw httpError(503, 'No se pudieron consultar los filtros salariales.')

  const countryMap = new Map()
  const areaSet = new Set()
  const senioritySet = new Set()
  const sizeSet = new Set()

  for (const r of rows || []) {
    if (!countryMap.has(r.country_code)) {
      countryMap.set(r.country_code, { code: r.country_code, currency: r.currency })
    }
    areaSet.add(r.functional_area)
    senioritySet.add(r.seniority)
    sizeSet.add(r.company_size)
  }

  return {
    edition: {
      id: edition.id,
      code: edition.code,
      title: edition.title,
      year: edition.year,
      methodology_note_es: edition.methodology_note_es,
      methodology_note_en: edition.methodology_note_en,
      published_at: edition.published_at,
    },
    fxRates: getEffectiveFxRates(edition),
    countries: Array.from(countryMap.values()).sort((a, b) => a.code.localeCompare(b.code)),
    areas: Array.from(areaSet).sort((a, b) => a.localeCompare(b, 'es')),
    seniorities: SENIORITY_LEVELS.filter((s) => senioritySet.has(s)),
    companySizes: COMPANY_SIZES.filter((s) => sizeSet.has(s)),
    totalBenchmarks: (rows || []).length,
  }
}

async function searchBenchmarks(db, filters = {}) {
  const edition = await getPublishedEdition(db)
  if (!edition) return { edition: null, items: [] }

  const fxRates = getEffectiveFxRates(edition)
  let q = db
    .from('salary_benchmarks')
    .select('id, edition_id, country_code, region_city, currency, functional_area, role_title_es, role_title_en, role_aliases, seniority, company_size, period_basis, salary_type, payments_per_year, p25, p50, p75, variable_bonus_pct_min, variable_bonus_pct_max, notes_es, notes_en')
    .eq('edition_id', edition.id)

  if (filters.country && /^[A-Z]{2}$/.test(filters.country.toUpperCase())) {
    q = q.eq('country_code', filters.country.toUpperCase())
  }
  if (filters.area && filters.area !== 'all') {
    q = q.eq('functional_area', filters.area)
  }
  if (filters.seniority && SENIORITY_LEVELS.includes(filters.seniority)) {
    q = q.eq('seniority', filters.seniority)
  }
  if (filters.companySize && COMPANY_SIZES.includes(filters.companySize)) {
    q = q.eq('company_size', filters.companySize)
  }

  const { data: rows, error } = await q.order('functional_area').order('p50').range(0, 999)
  if (error) throw httpError(503, 'No se pudieron consultar las bandas salariales.')

  const queryNorm = stripAccents(filters.q || '')
  const matched = (rows || []).filter((row) => {
    if (!queryNorm) return true
    const haystack = [
      row.role_title_es,
      row.role_title_en,
      row.functional_area,
      row.region_city,
      ...(Array.isArray(row.role_aliases) ? row.role_aliases : []),
    ]
      .map(stripAccents)
      .join(' ')
    return haystack.includes(queryNorm)
  })

  return {
    edition: { id: edition.id, code: edition.code, title: edition.title, year: edition.year },
    fxRates,
    items: matched.slice(0, 100).map((row) => ({
      ...row,
      normalized: normalizeBenchmark(row, fxRates),
    })),
  }
}

async function fetchBenchmarkWithEdition(db, benchmarkId) {
  const { data: benchmark, error } = await db
    .from('salary_benchmarks')
    .select('*')
    .eq('id', benchmarkId)
    .maybeSingle()
  if (error) throw httpError(503, 'No se pudo consultar la banda salarial.')
  if (!benchmark) throw httpError(404, 'Banda salarial no encontrada.')

  const { data: edition, error: edErr } = await db
    .from('salary_guide_editions')
    .select('id, code, title, year, status, methodology_note_es, methodology_note_en, fx_rates')
    .eq('id', benchmark.edition_id)
    .maybeSingle()
  if (edErr || !edition || edition.status !== 'published') {
    throw httpError(404, 'La edición de esta banda ya no está publicada.')
  }

  return { benchmark, edition }
}

async function fetchAdjacentBenchmarks(db, benchmark, fxRates) {
  const { data: peers } = await db
    .from('salary_benchmarks')
    .select('id, country_code, region_city, currency, functional_area, role_title_es, role_title_en, seniority, company_size, period_basis, payments_per_year, p25, p50, p75')
    .eq('edition_id', benchmark.edition_id)
    .eq('country_code', benchmark.country_code)
    .eq('functional_area', benchmark.functional_area)
    .neq('id', benchmark.id)
    .order('p50')
    .limit(5)

  return (peers || []).map((p) => ({
    ...p,
    normalized: normalizeBenchmark(p, fxRates),
  }))
}

async function compareAndSave(db, { userId, companyId = null, input }) {
  const { benchmark, edition } = await fetchBenchmarkWithEdition(db, input.benchmarkId)
  const fxRates = getEffectiveFxRates(edition)
  const comparison = computeComparison({
    benchmark,
    fxRates,
    userInput: input,
  })
  const adjacent = await fetchAdjacentBenchmarks(db, benchmark, fxRates)

  let reportId = null
  if (input.saveReport !== false && userId) {
    const { data: saved, error: saveErr } = await db
      .from('salary_comparison_reports')
      .insert({
        user_id: userId,
        company_id: companyId || null,
        edition_id: edition.id,
        benchmark_id: benchmark.id,
        input_snapshot: {
          currentSalary: input.currentSalary,
          expectedSalary: input.expectedSalary ?? null,
          currency: input.currency || benchmark.currency,
          periodBasis: input.periodBasis || 'monthly',
          paymentsPerYear: input.paymentsPerYear || 12,
          annualBonusAmount: input.annualBonusAmount || 0,
          variableBonusPct: input.variableBonusPct || 0,
        },
        result_snapshot: {
          benchmark_title_es: benchmark.role_title_es,
          benchmark_title_en: benchmark.role_title_en,
          country_code: benchmark.country_code,
          functional_area: benchmark.functional_area,
          seniority: benchmark.seniority,
          edition_title: edition.title,
          comparison,
        },
      })
      .select('id')
      .single()

    if (!saveErr && saved?.id) {
      reportId = saved.id
    }
  }

  return {
    reportId,
    edition: {
      id: edition.id,
      code: edition.code,
      title: edition.title,
      year: edition.year,
      methodology_note_es: edition.methodology_note_es,
      methodology_note_en: edition.methodology_note_en,
    },
    benchmark,
    comparison,
    adjacent,
  }
}

async function listUserReports(db, userId) {
  const { data, error } = await db
    .from('salary_comparison_reports')
    .select('id, edition_id, benchmark_id, input_snapshot, result_snapshot, ai_strategy, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10)
  if (error) throw httpError(503, 'No se pudo cargar el historial de informes.')
  return data || []
}

async function generateNegotiationBrief(db, { userId, input, aiComplete = complete }) {
  const { benchmark, edition } = await fetchBenchmarkWithEdition(db, input.benchmarkId)
  const fxRates = getEffectiveFxRates(edition)
  const comparison = computeComparison({
    benchmark,
    fxRates,
    userInput: input,
  })
  const locale = input.locale === 'en' ? 'en' : 'es'

  const systemPrompt = locale === 'en'
    ? 'You are ELVIA executive compensation coach. Return ONLY a valid JSON object with no markdown fences. Use ONLY the verified numbers provided; never invent salary benchmarks. Write in a warm, natural, human executive-interview tone as real recruiters expect: NEVER use statistical jargon such as "percentile", "P25", "P50", "P75", "top quartile", "upper quartile", or weird decimals like "12.61%". Say simply whether compensation is above, in line with, or below the market range, and always keep monthly BASE salary strictly separate from bonus/annualized equivalent. Frame the negotiation around sector, company size, scope of responsibility, and team size.'
    : 'Eres coach ejecutivo de compensación de ELVIA. Responde ÚNICAMENTE con un objeto JSON válido, sin bloques markdown ni texto extra. Usa español neutro con tuteo profesional (tú, nunca vos). Usa EXCLUSIVAMENTE las cifras verificadas entregadas; jamás inventes bandas salariales. Redacta con tono humano, cercano y ejecutivo tal como negocian candidatos reales con reclutadores: PROHIBIDO usar jerga técnica o estadística como "percentil", "P25", "P50", "P75", "top quartile", "cuartil superior", "mediana estadística" o decimales exactos como "12.61%". Di de forma sencilla si está por encima, en línea o por debajo del rango del mercado. NUNCA mezcles ni presentes el equivalente mensual total (con bono/aguinaldo) como si fuera el sueldo base mensual: menciónalos siempre por separado. Enmarca la negociación en sector, tamaño de la compañía, alcance del puesto y equipo a cargo.'

  const currentBaseMonthly = Math.round(Number(input.currentSalary || 0))
  const currentAnnualizedMonthly = comparison.current?.monthlyLocal ?? null
  const marketPositionPlain = (comparison.current?.percentile ?? 50) >= 70
    ? (locale === 'en' ? 'above the typical market range (upper end)' : 'por encima del rango habitual del mercado (parte alta)')
    : (comparison.current?.percentile ?? 50) >= 45
      ? (locale === 'en' ? 'aligned with the middle of the market range' : 'en línea con la parte media del mercado')
      : (locale === 'en' ? 'below the typical market range' : 'por debajo del rango habitual del mercado')

  const userPrompt = JSON.stringify({
    language: locale,
    role: locale === 'en' ? benchmark.role_title_en : benchmark.role_title_es,
    area: benchmark.functional_area,
    country: benchmark.country_code,
    seniority: benchmark.seniority,
    company_size: benchmark.company_size || 'all',
    target_industry: input.targetIndustry || null,
    currency: benchmark.currency,
    comparison_basis_note: locale === 'en'
      ? 'monthly_base_salary is the candidate base salary per month; annualized_total_equivalent divides annual base + extra payments + bonus by 12. NEVER quote annualized_total_equivalent as if it were the base monthly salary.'
      : 'monthly_base_salary es el sueldo base mensual actual; annualized_total_equivalent divide base anual + pagos adicionales + bono entre 12. JAMÁS cites annualized_total_equivalent como si fuera el sueldo base mensual.',
    monthly_base_salary: input.periodBasis === 'annual'
      ? Math.round(currentBaseMonthly / Math.max(1, Number(input.paymentsPerYear || 12)))
      : currentBaseMonthly,
    annualized_total_equivalent: currentAnnualizedMonthly,
    market_position_plain: marketPositionPlain,
    market_monthly_gross_range: {
      low: comparison.benchmark.monthlyLocal.p25,
      mid: comparison.benchmark.monthlyLocal.p50,
      high: comparison.benchmark.monthlyLocal.p75,
    },
    variable_bonus_typical_pct: [benchmark.variable_bonus_pct_min, benchmark.variable_bonus_pct_max],
    expected_monthly_base_salary: comparison.expected?.monthlyLocal ?? null,
    scope_guidance: locale === 'en'
      ? 'Mention how recruiters weigh sector, company size, role scope, and team size.'
      : 'Menciona cómo los reclutadores consideran el sector, el tamaño de la empresa, el alcance del puesto y el equipo a cargo.',
    required_json_schema: {
      recommended_range: {
        floor_monthly: 'number (integer, monthly base)',
        target_monthly: 'number (integer, monthly base)',
        anchor_monthly: 'number (integer, monthly base)',
        currency: benchmark.currency,
      },
      summary: 'string (max 240 chars, human tone, no statistical jargon, distinguish base vs bonus)',
      arguments: ['3 practical negotiation arguments considering sector, company size, scope, and team size — zero jargon'],
      expectation_script: 'string (natural ready-to-say answer to expected salary question — cite monthly base clearly, mention bonus/benefits separately, zero jargon)',
      non_salary_levers: ['3 realistic non-salary negotiation levers'],
    },
  })

  let strategy = null
  try {
    const raw = await aiComplete({
      task: TASKS.SALARY_NEGOTIATION_BRIEF,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
      maxTokens: 700,
      temperature: 0.3,
    })
    const parsed = extractJsonObject(raw)
    if (
      parsed &&
      parsed.recommended_range &&
      Array.isArray(parsed.arguments) &&
      parsed.arguments.length >= 1 &&
      typeof parsed.expectation_script === 'string'
    ) {
      strategy = {
        source: 'ai',
        recommended_range: {
          floor_monthly: Math.round(Number(parsed.recommended_range.floor_monthly) || comparison.benchmark.monthlyLocal.p50),
          target_monthly: Math.round(Number(parsed.recommended_range.target_monthly) || comparison.benchmark.monthlyLocal.p50),
          anchor_monthly: Math.round(Number(parsed.recommended_range.anchor_monthly) || comparison.benchmark.monthlyLocal.p75),
          currency: benchmark.currency,
        },
        summary: String(parsed.summary || '').slice(0, 400),
        arguments: parsed.arguments.slice(0, 4).map((a) => String(a).slice(0, 320)),
        expectation_script: String(parsed.expectation_script).slice(0, 700),
        non_salary_levers: Array.isArray(parsed.non_salary_levers)
          ? parsed.non_salary_levers.slice(0, 4).map((l) => String(l).slice(0, 220))
          : [],
      }
    }
  } catch (err) {
    console.warn('[salary-guide] AI brief fallback:', err?.message || 'unknown')
  }

  if (!strategy) {
    strategy = buildFallbackStrategy({ benchmark, comparison, locale })
  }

  if (input.reportId && userId) {
    await db
      .from('salary_comparison_reports')
      .update({ ai_strategy: strategy })
      .eq('id', input.reportId)
      .eq('user_id', userId)
  }

  return { strategy, comparison, editionTitle: edition.title }
}

// ── Funciones Administrativas (/api/admin/salary-guides/*) ───────────────────

async function listEditions(db) {
  const { data: editions, error } = await db
    .from('salary_guide_editions')
    .select('id, code, title, year, status, methodology_note_es, methodology_note_en, internal_sources_note, fx_rates, published_at, created_at, updated_at')
    .order('year', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw httpError(503, 'No se pudieron consultar las ediciones salariales.')

  const counts = new Map()
  for (const ed of editions || []) {
    const { count } = await db
      .from('salary_benchmarks')
      .select('*', { count: 'exact', head: true })
      .eq('edition_id', ed.id)
    counts.set(ed.id, count || 0)
  }

  return (editions || []).map((ed) => ({
    ...ed,
    benchmark_count: counts.get(ed.id) || 0,
  }))
}

async function createEdition(db, { actor, input, req }) {
  const { data, error } = await db
    .from('salary_guide_editions')
    .insert({
      code: input.code,
      title: input.title,
      year: input.year,
      status: 'draft',
      methodology_note_es: input.methodology_note_es || null,
      methodology_note_en: input.methodology_note_en || null,
      internal_sources_note: input.internal_sources_note || null,
      fx_rates: input.fx_rates || DEFAULT_FX_RATES,
      created_by: actor?.id || null,
    })
    .select('*')
    .single()

  if (error) {
    if (error.code === '23505') throw httpError(409, 'Ya existe una edición con ese código.')
    throw httpError(503, 'No se pudo crear la edición salarial.')
  }

  await recordAuditEvent(db, {
    actorId: actor?.id,
    actorRole: actor?.role,
    action: 'salary_edition_created',
    entityType: 'salary_guide_editions',
    entityId: data.id,
    metadata: { code: data.code, year: data.year },
    req,
  }).catch(() => {})

  return { ...data, benchmark_count: 0 }
}

async function updateEdition(db, { actor, editionId, input, req }) {
  if (input.status === 'published') {
    const { count } = await db
      .from('salary_benchmarks')
      .select('*', { count: 'exact', head: true })
      .eq('edition_id', editionId)
    if (!count) {
      throw httpError(400, 'No puedes publicar una edición sin bandas salariales cargadas.')
    }
    // Archivar cualquier edición previamente publicada para respetar el índice único parcial
    await db
      .from('salary_guide_editions')
      .update({ status: 'archived' })
      .eq('status', 'published')
      .neq('id', editionId)
  }

  const patch = { ...input }
  if (input.status === 'published') {
    patch.published_at = new Date().toISOString()
  }

  const { data, error } = await db
    .from('salary_guide_editions')
    .update(patch)
    .eq('id', editionId)
    .select('*')
    .maybeSingle()

  if (error) throw httpError(503, 'No se pudo actualizar la edición salarial.')
  if (!data) throw httpError(404, 'Edición no encontrada.')

  await recordAuditEvent(db, {
    actorId: actor?.id,
    actorRole: actor?.role,
    action: input.status === 'published' ? 'salary_edition_published' : 'salary_edition_updated',
    entityType: 'salary_guide_editions',
    entityId: data.id,
    metadata: { code: data.code, status: data.status },
    req,
  }).catch(() => {})

  return data
}

async function importBenchmarks(db, { actor, editionId, mode = 'append', rows, req }) {
  const { data: edition, error: edErr } = await db
    .from('salary_guide_editions')
    .select('id, code, status')
    .eq('id', editionId)
    .maybeSingle()
  if (edErr || !edition) throw httpError(404, 'Edición no encontrada.')

  const { validRows, errors } = validateImportRows(rows)
  if (errors.length > 0) {
    return {
      imported: 0,
      errors,
      message: `Se encontraron ${errors.length} errores de validación. Corrige el archivo antes de importar.`,
    }
  }

  if (mode === 'replace') {
    const { error: delErr } = await db
      .from('salary_benchmarks')
      .delete()
      .eq('edition_id', editionId)
    if (delErr) {
      if (delErr.code === '23503') {
        throw httpError(409, 'Esta edición ya tiene informes generados; usa modo Agregar/Actualizar o crea una nueva edición.')
      }
      throw httpError(503, 'No se pudieron reemplazar las bandas anteriores.')
    }
  }

  let imported = 0
  const chunkSize = 200
  for (let i = 0; i < validRows.length; i += chunkSize) {
    const chunk = validRows.slice(i, i + chunkSize).map((row) => ({ ...row, edition_id: editionId }))
    const { error: upErr } = await db
      .from('salary_benchmarks')
      .upsert(chunk, {
        onConflict: 'edition_id,country_code,region_city,functional_area,role_title_es,seniority,company_size',
      })
    if (upErr) throw httpError(503, 'No se pudo completar la importación de bandas.')
    imported += chunk.length
  }

  await recordAuditEvent(db, {
    actorId: actor?.id,
    actorRole: actor?.role,
    action: 'salary_benchmarks_imported',
    entityType: 'salary_guide_editions',
    entityId: editionId,
    metadata: { code: edition.code, mode, imported },
    req,
  }).catch(() => {})

  return { imported, errors: [] }
}

module.exports = {
  getPublishedMeta,
  searchBenchmarks,
  compareAndSave,
  listUserReports,
  generateNegotiationBrief,
  buildFallbackStrategy,
  listEditions,
  createEdition,
  updateEdition,
  importBenchmarks,
  getTemplateCsv: buildTemplateCsv,
}
