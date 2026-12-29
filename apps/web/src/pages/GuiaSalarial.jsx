// pages/GuiaSalarial.jsx — Guía Salarial ELVIA (3 pasos: Mercado -> Compensación -> Informe + PDF + IA bajo clic).
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import {
  MagnifyingGlass,
  DownloadSimple,
  SpinnerGap,
  ArrowRight,
  Lock,
  ClockCounterClockwise,
  CheckCircle,
  TrendUp,
  Briefcase,
} from '@phosphor-icons/react'
import { useProfile } from '../context/ProfileContext'
import { mergeCompensacionData } from '../features/career-project/compensacion'
import { salaryGuideApi } from '../features/salary-guide/api'
import SalaryBandBar from '../features/salary-guide/components/SalaryBandBar'
import SalaryReportPdf from '../features/salary-guide/components/SalaryReportPdf'
import { generarPdf } from '../utils/pdf'

const COUNTRY_NAME_TO_CODE = {
  mexico: 'MX',
  'méxico': 'MX',
  colombia: 'CO',
  chile: 'CL',
  peru: 'PE',
  'perú': 'PE',
  guatemala: 'GT',
  'costa rica': 'CR',
  panama: 'PA',
  'panamá': 'PA',
  argentina: 'AR',
  'republica dominicana': 'DO',
  'república dominicana': 'DO',
  'estados unidos': 'US',
  usa: 'US',
  espana: 'ES',
  'españa': 'ES',
}

function guessCountryCode(rawCountry) {
  const clean = String(rawCountry || '').trim().toLowerCase()
  if (/^[a-z]{2}$/.test(clean)) return clean.toUpperCase()
  return COUNTRY_NAME_TO_CODE[clean] || 'MX'
}

function stripNumeric(raw) {
  return String(raw || '').replace(/[^0-9.]/g, '')
}

function formatMoney(val, currency = 'MXN', locale = 'es-MX') {
  if (val == null || !Number.isFinite(Number(val))) return '—'
  return `${currency} ${Math.round(Number(val)).toLocaleString(locale)}`
}

function formatSignedMoney(val, currency = 'MXN', locale = 'es-MX') {
  if (val == null || !Number.isFinite(Number(val))) return '—'
  const n = Math.round(Number(val))
  const sign = n > 0 ? '+' : ''
  return `${sign}${currency} ${n.toLocaleString(locale)}`
}

const POSITION_STYLES = {
  below_market: 'bg-amber-50 text-amber-800 border-amber-200',
  competitive: 'bg-[#EBF8F8] text-[#007A7D] border-[#8BE1E3]',
  above_median: 'bg-[#EBF8F8] text-[#0B1F36] border-[#00B4B8]',
  top_quartile: 'bg-[#0B1F36] text-white border-[#0B1F36]',
}

export default function GuiaSalarial() {
  const { t, i18n } = useTranslation('salaryGuide')
  const { perfil, jpData } = useProfile()
  const isEn = String(i18n.language || 'es').startsWith('en')
  const numLocale = isEn ? 'en-US' : 'es-MX'
  const pdfRef = useRef(null)

  const [meta, setMeta] = useState(null)
  const [metaLoading, setMetaLoading] = useState(true)
  const [benchmarks, setBenchmarks] = useState([])
  const [benchLoading, setBenchLoading] = useState(false)

  const [filters, setFilters] = useState({
    country: 'MX',
    area: 'all',
    seniority: '',
    companySize: 'all',
    q: '',
  })
  const [selectedRole, setSelectedRole] = useState(null)

  const [compInput, setCompInput] = useState({
    currentSalary: '',
    expectedSalary: '',
    currency: 'MXN',
    periodBasis: 'monthly',
    paymentsPerYear: 12,
    variableBonusPct: '',
    annualBonusAmount: '',
  })
  const [prefilled, setPrefilled] = useState(false)

  const [comparing, setComparing] = useState(false)
  const [reportData, setReportData] = useState(null)
  const [aiStrategy, setAiStrategy] = useState(null)
  const [targetIndustry, setTargetIndustry] = useState('')
  const [generatingAi, setGeneratingAi] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [history, setHistory] = useState([])
  const [showHistory, setShowHistory] = useState(false)

  // Prefill compensation from user profile once (editable simulation, never mutates profile)
  useEffect(() => {
    if (prefilled || (!perfil && !jpData)) return
    const merged = mergeCompensacionData(perfil, jpData)
    const p = merged?.perfil || {}
    const guessedCountry = guessCountryCode(p.pais_prestaciones || p.pais)
    const curSalary = stripNumeric(p.salario_monto)
    const expSalary = stripNumeric(p.expectativa_salarial_monto)
    const currency = p.moneda || 'MXN'
    const bonusPct = stripNumeric(perfil?.bono_pct || p.bono_pct)

    setCompInput((prev) => ({
      ...prev,
      currentSalary: curSalary || prev.currentSalary,
      expectedSalary: expSalary || prev.expectedSalary,
      currency: currency || prev.currency,
      variableBonusPct: bonusPct || prev.variableBonusPct,
    }))
    setFilters((prev) => ({ ...prev, country: guessedCountry }))
    setTargetIndustry(perfil?.industria || perfil?.industria_actual || '')
    setPrefilled(true)
  }, [perfil, jpData, prefilled])

  // Load metadata & history
  useEffect(() => {
    let active = true
    ;(async () => {
      setMetaLoading(true)
      const [metaRes, repRes] = await Promise.all([
        salaryGuideApi.getMeta(),
        salaryGuideApi.getReports(),
      ])
      if (!active) return
      if (metaRes.ok && metaRes.data) {
        setMeta(metaRes.data)
        const availCodes = (metaRes.data.countries || []).map((c) => c.code)
        setFilters((prev) => (
          availCodes.length > 0 && !availCodes.includes(prev.country)
            ? { ...prev, country: availCodes[0] }
            : prev
        ))
      }
      if (repRes.ok && Array.isArray(repRes.data)) {
        setHistory(repRes.data)
      }
      setMetaLoading(false)
    })()
    return () => { active = false }
  }, [])

  // Fetch filtered benchmarks
  useEffect(() => {
    if (!meta?.edition) return
    let active = true
    const timer = setTimeout(async () => {
      setBenchLoading(true)
      const res = await salaryGuideApi.getBenchmarks({
        country: filters.country,
        area: filters.area === 'all' ? '' : filters.area,
        seniority: filters.seniority,
        companySize: filters.companySize === 'all' ? '' : filters.companySize,
        q: filters.q,
      })
      if (!active) return
      if (res.ok && res.data?.items) {
        setBenchmarks(res.data.items)
        if (!selectedRole && res.data.items.length > 0) {
          setSelectedRole(res.data.items[0])
        }
      } else {
        toast.error(t('catalog.errorLoad'))
      }
      setBenchLoading(false)
    }, 180)
    return () => {
      active = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta?.edition?.id, filters.country, filters.area, filters.seniority, filters.companySize, filters.q])

  const handleSelectRole = (role) => {
    setSelectedRole(role)
    setAiStrategy(null)
    if (role?.currency && !compInput.currentSalary) {
      setCompInput((prev) => ({ ...prev, currency: role.currency }))
    }
  }

  const runComparison = async (overrideRole = null) => {
    const roleToUse = overrideRole || selectedRole
    if (!roleToUse) {
      toast.error(t('catalog.selectPrompt'))
      return
    }
    const salaryNum = Number(stripNumeric(compInput.currentSalary))
    if (!Number.isFinite(salaryNum) || salaryNum <= 0) {
      toast.error(t('comp.errorInvalidSalary'))
      return
    }
    if (overrideRole) {
      setSelectedRole(overrideRole)
      setAiStrategy(null)
    }
    setComparing(true)
    const expNum = Number(stripNumeric(compInput.expectedSalary))
    const res = await salaryGuideApi.compare({
      benchmarkId: roleToUse.id,
      currentSalary: salaryNum,
      expectedSalary: Number.isFinite(expNum) && expNum > 0 ? expNum : null,
      currency: compInput.currency || roleToUse.currency,
      periodBasis: compInput.periodBasis,
      paymentsPerYear: Number(compInput.paymentsPerYear) || 12,
      variableBonusPct: Number(stripNumeric(compInput.variableBonusPct)) || 0,
      annualBonusAmount: Number(stripNumeric(compInput.annualBonusAmount)) || 0,
      saveReport: true,
    })
    setComparing(false)

    if (!res.ok || !res.data) {
      toast.error(res.error || t('comp.errorCompare'))
      return
    }
    setReportData(res.data)
    setAiStrategy(null)
    // Refresh recent history silently
    salaryGuideApi.getReports().then((r) => {
      if (r.ok && Array.isArray(r.data)) setHistory(r.data)
    })
  }

  const handleGenerateAiStrategy = async () => {
    if (!reportData?.benchmark) return
    const salaryNum = Number(stripNumeric(compInput.currentSalary))
    const expNum = Number(stripNumeric(compInput.expectedSalary))
    setGeneratingAi(true)
    const res = await salaryGuideApi.generateNegotiationBrief({
      reportId: reportData.reportId || null,
      benchmarkId: reportData.benchmark.id,
      currentSalary: salaryNum,
      expectedSalary: Number.isFinite(expNum) && expNum > 0 ? expNum : null,
      currency: compInput.currency || reportData.benchmark.currency,
      periodBasis: compInput.periodBasis,
      paymentsPerYear: Number(compInput.paymentsPerYear) || 12,
      variableBonusPct: Number(stripNumeric(compInput.variableBonusPct)) || 0,
      annualBonusAmount: Number(stripNumeric(compInput.annualBonusAmount)) || 0,
      targetIndustry,
      locale: isEn ? 'en' : 'es',
    })
    setGeneratingAi(false)
    if (!res.ok || !res.data?.strategy) {
      toast.error(res.error || t('ai.errorBrief'))
      return
    }
    setAiStrategy(res.data.strategy)
  }

  const handleDownloadPdf = async () => {
    if (!reportData || !pdfRef.current) return
    setDownloadingPdf(true)
    try {
      const slugRole = String(isEn ? reportData.benchmark.role_title_en : reportData.benchmark.role_title_es)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 40)
      await generarPdf(pdfRef.current, { filename: `ELVIA-Guia-Salarial-${slugRole}.pdf`, margin: 6 })
      toast.success(t('report.pdfSuccess'))
    } catch {
      toast.error(t('report.pdfError'))
    } finally {
      setDownloadingPdf(false)
    }
  }

  const activeMethodology = useMemo(() => {
    if (!reportData?.edition) return meta?.edition ? (isEn ? meta.edition.methodology_note_en : meta.edition.methodology_note_es) : ''
    return isEn ? reportData.edition.methodology_note_en : reportData.edition.methodology_note_es
  }, [reportData, meta, isEn])

  return (
    <div className="min-h-screen bg-[#F4F8FB] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="rounded-[28px] bg-[#0B1F36] p-6 sm:p-8 text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#00B4B8]/40 bg-[#00B4B8]/10 px-3 py-1 text-xs font-semibold text-[#8BE1E3]">
                <TrendUp size={14} weight="bold" />
                {t('badge')}
                {meta?.edition?.title ? ` · ${meta.edition.title}` : ''}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {t('title')}
              </h1>
              <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed">
                {t('subtitle')}
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs text-slate-200">
              <Lock size={14} weight="bold" className="text-[#00B4B8]" />
              {t('report.privacyNote')}
            </div>
          </div>
        </div>

        {metaLoading ? (
          <div className="rounded-[28px] bg-white p-12 text-center border border-[#DCE7EE]">
            <SpinnerGap size={28} className="mx-auto animate-spin text-[#00B4B8]" />
            <p className="mt-3 text-sm text-[#52657A]">{t('catalog.loading')}</p>
          </div>
        ) : !meta?.edition ? (
          <div className="rounded-[28px] bg-white p-10 text-center border border-[#DCE7EE]">
            <Briefcase size={32} className="mx-auto text-[#007A7D]" />
            <p className="mt-3 text-sm font-medium text-[#0B1F36]">{t('catalog.emptyEdition')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Step 1 + Step 2 */}
            <div className="lg:col-span-5 space-y-6">
              {/* Step 1: Market & Role */}
              <section className="rounded-[28px] bg-white p-5 sm:p-6 border border-[#DCE7EE] space-y-4">
                <h2 className="text-sm font-bold text-[#0B1F36] uppercase tracking-wider">
                  {t('steps.market')}
                </h2>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs font-medium text-[#52657A]">
                    <span>{t('filters.country')}</span>
                    <select
                      value={filters.country}
                      onChange={(e) => setFilters((f) => ({ ...f, country: e.target.value }))}
                      className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] px-3 text-sm text-[#0B1F36] focus:border-[#00B4B8] focus:outline-none"
                    >
                      {(meta.countries || []).map((c) => (
                        <option key={c.code} value={c.code}>{c.code} ({c.currency})</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-xs font-medium text-[#52657A]">
                    <span>{t('filters.area')}</span>
                    <select
                      value={filters.area}
                      onChange={(e) => setFilters((f) => ({ ...f, area: e.target.value }))}
                      className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] px-3 text-sm text-[#0B1F36] focus:border-[#00B4B8] focus:outline-none"
                    >
                      <option value="all">{t('filters.allAreas')}</option>
                      {(meta.areas || []).map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs font-medium text-[#52657A]">
                    <span>{t('filters.seniority')}</span>
                    <select
                      value={filters.seniority}
                      onChange={(e) => setFilters((f) => ({ ...f, seniority: e.target.value }))}
                      className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] px-3 text-sm text-[#0B1F36] focus:border-[#00B4B8] focus:outline-none"
                    >
                      <option value="">{t('filters.allSeniorities')}</option>
                      {(meta.seniorities || []).map((s) => (
                        <option key={s} value={s}>{t(`seniorities.${s}`)}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-xs font-medium text-[#52657A]">
                    <span>{t('filters.companySize')}</span>
                    <select
                      value={filters.companySize}
                      onChange={(e) => setFilters((f) => ({ ...f, companySize: e.target.value }))}
                      className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] px-3 text-sm text-[#0B1F36] focus:border-[#00B4B8] focus:outline-none"
                    >
                      {(meta.companySizes || ['all']).map((sz) => (
                        <option key={sz} value={sz}>{t(`companySizes.${sz}`)}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1 text-xs font-medium text-[#52657A]">
                  <span>{t('filters.searchLabel')}</span>
                  <div className="relative">
                    <MagnifyingGlass size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#52657A]" />
                    <input
                      type="text"
                      value={filters.q}
                      onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                      placeholder={t('filters.searchPlaceholder')}
                      className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] pl-10 pr-3 text-sm text-[#0B1F36] focus:border-[#00B4B8] focus:outline-none"
                    />
                  </div>
                </label>

                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {benchLoading ? (
                    <div className="py-6 text-center text-xs text-[#52657A]">
                      <SpinnerGap size={20} className="mx-auto animate-spin text-[#00B4B8] mb-1" />
                      {t('catalog.loading')}
                    </div>
                  ) : benchmarks.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#52657A]">{t('catalog.emptyResults')}</p>
                  ) : (
                    benchmarks.map((role) => {
                      const active = selectedRole?.id === role.id
                      const title = isEn ? role.role_title_en : role.role_title_es
                      return (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => handleSelectRole(role)}
                          className={`w-full text-left rounded-[18px] border p-3.5 transition-all cursor-pointer ${
                            active
                              ? 'border-[#00B4B8] bg-[#EBF8F8] ring-1 ring-[#00B4B8]/30'
                              : 'border-[#DCE7EE] bg-white hover:border-[#8BE1E3]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-bold text-[#0B1F36]">{title}</div>
                              <div className="text-xs text-[#52657A] mt-0.5">
                                {role.functional_area} · {t(`seniorities.${role.seniority}`)}
                              </div>
                            </div>
                            {active && (
                              <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#007A7D] px-2.5 py-0.5 text-[10px] font-bold text-white">
                                <CheckCircle size={12} weight="fill" />
                                {t('catalog.selected')}
                              </span>
                            )}
                          </div>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#0B1F36] tabular-nums">
                              {t('catalog.median')}: {formatMoney(role.normalized?.monthlyLocal?.p50, role.currency, numLocale)}
                            </span>
                            {role.variable_bonus_pct_min != null && role.variable_bonus_pct_max != null && (
                              <span className="text-[#007A7D] font-medium">
                                {t('catalog.bonusTypical', { min: role.variable_bonus_pct_min, max: role.variable_bonus_pct_max })}
                              </span>
                            )}
                          </div>
                        </button>
                      )
                    })
                  )}
                </div>
              </section>

              {/* Step 2: Compensation Inputs */}
              <section className="rounded-[28px] bg-white p-5 sm:p-6 border border-[#DCE7EE] space-y-4">
                <h2 className="text-sm font-bold text-[#0B1F36] uppercase tracking-wider">
                  {t('steps.compensation')}
                </h2>
                <p className="text-xs text-[#52657A] bg-[#F4F8FB] rounded-[14px] p-3 border border-[#E6EFF4]">
                  {t('comp.prefilledNote')}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs font-medium text-[#52657A]">
                    <span>{t('comp.currentSalary')}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={compInput.currentSalary}
                      onChange={(e) => setCompInput((c) => ({ ...c, currentSalary: stripNumeric(e.target.value) }))}
                      placeholder="85000"
                      className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] px-3 text-sm font-semibold text-[#0B1F36] tabular-nums focus:border-[#00B4B8] focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium text-[#52657A]">
                    <span>{t('comp.expectedSalary')}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={compInput.expectedSalary}
                      onChange={(e) => setCompInput((c) => ({ ...c, expectedSalary: stripNumeric(e.target.value) }))}
                      placeholder="105000"
                      className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] px-3 text-sm font-semibold text-[#0B1F36] tabular-nums focus:border-[#00B4B8] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="space-y-1 text-xs font-medium text-[#52657A]">
                    <span>{t('comp.currency')}</span>
                    <select
                      value={compInput.currency}
                      onChange={(e) => setCompInput((c) => ({ ...c, currency: e.target.value }))}
                      className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] px-2 text-sm text-[#0B1F36] focus:border-[#00B4B8] focus:outline-none"
                    >
                      {Object.keys(meta.fxRates || { USD: 1, MXN: 18.5 }).map((code) => (
                        <option key={code} value={code}>{code}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-xs font-medium text-[#52657A]">
                    <span>{t('comp.periodBasis')}</span>
                    <select
                      value={compInput.periodBasis}
                      onChange={(e) => setCompInput((c) => ({ ...c, periodBasis: e.target.value }))}
                      className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] px-2 text-sm text-[#0B1F36] focus:border-[#00B4B8] focus:outline-none"
                    >
                      <option value="monthly">{t('comp.monthly')}</option>
                      <option value="annual">{t('comp.annual')}</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-xs font-medium text-[#52657A]">
                    <span>{t('comp.paymentsPerYear')}</span>
                    <select
                      value={compInput.paymentsPerYear}
                      onChange={(e) => setCompInput((c) => ({ ...c, paymentsPerYear: Number(e.target.value) }))}
                      className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] px-2 text-sm text-[#0B1F36] focus:border-[#00B4B8] focus:outline-none"
                    >
                      {[12, 13, 14].map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1 text-xs font-medium text-[#52657A]">
                  <span>{t('comp.variableBonusPct')}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={compInput.variableBonusPct}
                    onChange={(e) => setCompInput((c) => ({ ...c, variableBonusPct: stripNumeric(e.target.value) }))}
                    placeholder="10"
                    className="w-full min-h-[48px] rounded-[16px] border border-[#DCE7EE] bg-[#F4F8FB] px-3 text-sm text-[#0B1F36] tabular-nums focus:border-[#00B4B8] focus:outline-none"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => runComparison()}
                  disabled={comparing || !selectedRole}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#0B1F36] px-6 text-sm font-bold text-white hover:bg-[#132F50] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {comparing ? <SpinnerGap size={18} className="animate-spin" /> : <ArrowRight size={18} weight="bold" />}
                  {comparing ? t('comp.comparing') : t('comp.compareBtn')}
                </button>
              </section>
            </div>

            {/* RIGHT: Step 3 Report */}
            <div className="lg:col-span-7 space-y-6">
              {!reportData ? (
                <section className="rounded-[28px] bg-white p-8 border border-[#DCE7EE] text-center space-y-3">
                  <TrendUp size={36} className="mx-auto text-[#00B4B8]" />
                  <h2 className="text-lg font-bold text-[#0B1F36]">{t('steps.report')}</h2>
                  <p className="text-sm text-[#52657A] max-w-md mx-auto">
                    {t('catalog.selectPrompt')}
                  </p>
                  {selectedRole && (
                    <div className="mt-4 rounded-[20px] bg-[#F4F8FB] p-5 text-left border border-[#E6EFF4]">
                      <div className="text-xs font-bold text-[#007A7D] uppercase tracking-wider">
                        {selectedRole.functional_area} · {selectedRole.country_code}
                      </div>
                      <div className="text-lg font-bold text-[#0B1F36] mt-1">
                        {isEn ? selectedRole.role_title_en : selectedRole.role_title_es}
                      </div>
                      <SalaryBandBar
                        band={selectedRole.normalized?.monthlyLocal}
                        currency={selectedRole.currency}
                        locale={numLocale}
                      />
                    </div>
                  )}
                </section>
              ) : (
                <>
                  <section className="rounded-[28px] bg-white p-6 sm:p-8 border border-[#DCE7EE] space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="text-xs font-bold text-[#007A7D] uppercase tracking-wider">
                          {t('report.title')}
                        </div>
                        <h2 className="text-xl sm:text-2xl font-bold text-[#0B1F36] mt-1">
                          {isEn ? reportData.benchmark.role_title_en : reportData.benchmark.role_title_es}
                        </h2>
                        <p className="text-xs text-[#52657A] mt-0.5">
                          {reportData.benchmark.functional_area} · {t(`seniorities.${reportData.benchmark.seniority}`)} · {reportData.benchmark.country_code}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleDownloadPdf}
                        disabled={downloadingPdf}
                        className="min-h-[48px] inline-flex items-center gap-2 rounded-full border border-[#0B1F36] bg-white px-5 text-sm font-bold text-[#0B1F36] hover:bg-[#F4F8FB] transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {downloadingPdf ? <SpinnerGap size={16} className="animate-spin" /> : <DownloadSimple size={16} weight="bold" />}
                        {downloadingPdf ? t('report.downloadingPdf') : t('report.downloadPdf')}
                      </button>
                    </div>

                    {/* Visual Band */}
                    <div className="rounded-[22px] bg-[#F4F8FB] p-4 sm:p-6 border border-[#E6EFF4]">
                      <SalaryBandBar
                        band={reportData.comparison.benchmark.monthlyLocal}
                        currency={reportData.comparison.benchmarkCurrency}
                        currentValue={reportData.comparison.current?.monthlyBaseLocal}
                        expectedValue={reportData.comparison.expected?.monthlyBaseLocal}
                        currentLabel={t('report.currentMarker')}
                        expectedLabel={t('report.expectedMarker')}
                        locale={numLocale}
                      />
                    </div>

                    {/* KPI Cards */}
                    {reportData.comparison.current && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="rounded-[20px] border border-[#DCE7EE] p-4">
                          <div className="text-xs text-[#52657A]">{t('report.percentileLabel')}</div>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="text-3xl font-bold text-[#0B1F36] tabular-nums">
                              P{reportData.comparison.current.percentile}
                            </span>
                          </div>
                          <span className={`mt-2 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${POSITION_STYLES[reportData.comparison.current.position] || ''}`}>
                            {t(`positions.${reportData.comparison.current.position}`)}
                          </span>
                        </div>

                        <div className="rounded-[20px] border border-[#DCE7EE] p-4">
                          <div className="text-xs text-[#52657A]">{t('report.gapVsP50')}</div>
                          <div className={`mt-1 text-lg font-bold tabular-nums ${reportData.comparison.current.gapVsP50Monthly.amountLocal >= 0 ? 'text-[#007A7D]' : 'text-[#0B1F36]'}`}>
                            {formatSignedMoney(reportData.comparison.current.gapVsP50Monthly.amountLocal, reportData.comparison.benchmarkCurrency, numLocale)}
                          </div>
                          <div className="text-xs text-[#52657A] tabular-nums mt-0.5">
                            {formatSignedMoney(reportData.comparison.current.gapVsP50Monthly.amountUsd, 'USD', numLocale)} ({reportData.comparison.current.gapVsP50Monthly.pct}%)
                          </div>
                        </div>

                        <div className="rounded-[20px] border border-[#DCE7EE] p-4">
                          <div className="text-xs text-[#52657A]">{t('report.gapVsP75')}</div>
                          <div className={`mt-1 text-lg font-bold tabular-nums ${reportData.comparison.current.gapVsP75Monthly.amountLocal >= 0 ? 'text-[#007A7D]' : 'text-[#0B1F36]'}`}>
                            {formatSignedMoney(reportData.comparison.current.gapVsP75Monthly.amountLocal, reportData.comparison.benchmarkCurrency, numLocale)}
                          </div>
                          <div className="text-xs text-[#52657A] tabular-nums mt-0.5">
                            {formatSignedMoney(reportData.comparison.current.gapVsP75Monthly.amountUsd, 'USD', numLocale)} ({reportData.comparison.current.gapVsP75Monthly.pct}%)
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Annualized Breakdown */}
                    {reportData.comparison.current && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-[20px] border border-[#E6EFF4] bg-[#F8FBFD] p-4 text-sm">
                        <div>
                          <div className="text-xs font-bold uppercase tracking-wider text-[#52657A]">
                            {t('report.currentSummary')}
                          </div>
                          <div className="mt-2 space-y-1.5 tabular-nums">
                            <div className="flex justify-between">
                              <span className="text-[#52657A]">{t('report.baseMonthly')}</span>
                              <span className="font-bold text-[#0B1F36]">{formatMoney(reportData.comparison.current.monthlyBaseLocal, reportData.comparison.benchmarkCurrency, numLocale)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#52657A]">{t('report.annualBase')}</span>
                              <span className="font-semibold text-[#0B1F36]">{formatMoney(reportData.comparison.current.annualBaseLocal, reportData.comparison.benchmarkCurrency, numLocale)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#52657A]">{t('report.annualTotal')}</span>
                              <span className="font-bold text-[#007A7D]">{formatMoney(reportData.comparison.current.annualTotalLocal, reportData.comparison.benchmarkCurrency, numLocale)}</span>
                            </div>
                            <div className="flex justify-between text-xs text-[#52657A]">
                              <span>{t('report.usdApprox')}</span>
                              <span>{formatMoney(reportData.comparison.current.annualTotalUsd, 'USD', numLocale)}</span>
                            </div>
                          </div>
                        </div>

                        {reportData.comparison.expected && (
                          <div className="sm:border-l sm:border-[#DCE7EE] sm:pl-4">
                            <div className="text-xs font-bold uppercase tracking-wider text-[#007A7D]">
                              {t('report.expectedSummary')}
                            </div>
                            <div className="mt-2 space-y-1.5 tabular-nums">
                              <div className="flex justify-between">
                                <span className="text-[#52657A]">{t('report.baseMonthly')}</span>
                                <span className="font-bold text-[#0B1F36]">{formatMoney(reportData.comparison.expected.monthlyBaseLocal, reportData.comparison.benchmarkCurrency, numLocale)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-[#52657A]">{t('report.percentileLabel')}</span>
                                <span className="font-bold text-[#007A7D]">P{reportData.comparison.expected.percentile}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-[#52657A]">{t('report.gapVsP50')}</span>
                                <span className="font-semibold text-[#0B1F36]">{formatSignedMoney(reportData.comparison.expected.gapVsP50Monthly.amountLocal, reportData.comparison.benchmarkCurrency, numLocale)}</span>
                              </div>
                              <div className="flex justify-between text-xs text-[#52657A]">
                                <span>{t('report.usdApprox')}</span>
                                <span>{formatMoney(reportData.comparison.expected.monthlyBaseUsd, 'USD', numLocale)}</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Optional AI Negotiation Strategy */}
                    <div className="rounded-[24px] border border-[#8BE1E3] bg-[#EBF8F8]/60 p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-bold text-[#0B1F36]">{t('ai.sectionTitle')}</h3>
                          <p className="text-xs text-[#52657A] mt-0.5">{t('ai.sectionDesc')}</p>
                        </div>
                        {aiStrategy && (
                          <span className="rounded-full bg-[#0B1F36] px-3 py-1 text-[11px] font-bold text-white">
                            {aiStrategy.source === 'ai' ? t('ai.aiBadge') : t('ai.fallbackBadge')}
                          </span>
                        )}
                      </div>

                      {!aiStrategy ? (
                        <div className="flex flex-col xl:flex-row xl:items-stretch gap-3">
                          <input
                            type="text"
                            value={targetIndustry}
                            onChange={(e) => setTargetIndustry(e.target.value)}
                            placeholder={t('ai.targetIndustryPlaceholder')}
                            aria-label={t('ai.targetIndustryLabel')}
                            className="flex-1 min-w-0 min-h-[48px] rounded-[16px] border border-[#BFE6E7] bg-white px-3.5 text-sm text-[#0B1F36] focus:border-[#00B4B8] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleGenerateAiStrategy}
                            disabled={generatingAi}
                            className="w-full xl:w-auto max-w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#007A7D] px-5 py-2.5 text-center text-sm font-bold leading-snug whitespace-normal text-white hover:bg-[#006164] transition-colors disabled:opacity-60 cursor-pointer shrink-0"
                          >
                            {generatingAi && <SpinnerGap size={16} className="animate-spin" />}
                            {generatingAi ? t('ai.generating') : t('ai.cta')}
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <p className="text-sm text-[#0B1F36] leading-relaxed">{aiStrategy.summary}</p>
                          <div className="grid grid-cols-3 gap-2.5">
                            {[
                              { label: t('ai.floorLabel'), val: aiStrategy.recommended_range?.floor_monthly },
                              { label: t('ai.targetLabel'), val: aiStrategy.recommended_range?.target_monthly },
                              { label: t('ai.anchorLabel'), val: aiStrategy.recommended_range?.anchor_monthly, accent: true },
                            ].map((box) => (
                              <div
                                key={box.label}
                                className={`rounded-[16px] p-3 border ${box.accent ? 'bg-[#0B1F36] border-[#0B1F36] text-white' : 'bg-white border-[#DCE7EE] text-[#0B1F36]'}`}
                              >
                                <div className={`text-[11px] ${box.accent ? 'text-[#8BE1E3]' : 'text-[#52657A]'}`}>{box.label}</div>
                                <div className="text-sm font-bold tabular-nums mt-0.5">
                                  {formatMoney(box.val, aiStrategy.recommended_range?.currency || reportData.comparison.benchmarkCurrency, numLocale)}
                                </div>
                              </div>
                            ))}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-[#0B1F36] uppercase tracking-wider mb-1.5">
                              {t('ai.argumentsTitle')}
                            </div>
                            <ul className="list-disc pl-5 space-y-1 text-sm text-[#334155]">
                              {(aiStrategy.arguments || []).map((a, i) => <li key={i}>{a}</li>)}
                            </ul>
                          </div>
                          <div className="rounded-[16px] bg-white border-l-4 border-[#00B4B8] p-3.5 text-sm text-[#0B1F36]">
                            <div className="text-[11px] font-bold text-[#007A7D] uppercase mb-1">{t('ai.scriptTitle')}</div>
                            <p className="italic">“{aiStrategy.expectation_script}”</p>
                          </div>
                          {Array.isArray(aiStrategy.non_salary_levers) && aiStrategy.non_salary_levers.length > 0 && (
                            <div>
                              <div className="text-xs font-bold text-[#0B1F36] uppercase tracking-wider mb-1.5">
                                {t('ai.leversTitle')}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {aiStrategy.non_salary_levers.map((lev, i) => (
                                  <span key={i} className="rounded-full bg-white border border-[#BFE6E7] px-3 py-1 text-xs font-medium text-[#0B1F36]">
                                    {lev}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Adjacent Roles */}
                    {Array.isArray(reportData.adjacent) && reportData.adjacent.length > 0 && (
                      <div className="space-y-2.5">
                        <h3 className="text-sm font-bold text-[#0B1F36]">{t('report.adjacentTitle')}</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {reportData.adjacent.map((adj) => (
                            <button
                              key={adj.id}
                              type="button"
                              onClick={() => runComparison(adj)}
                              className="text-left rounded-[18px] border border-[#DCE7EE] bg-white p-3.5 hover:border-[#00B4B8] transition-colors cursor-pointer"
                            >
                              <div className="text-sm font-bold text-[#0B1F36]">
                                {isEn ? adj.role_title_en : adj.role_title_es}
                              </div>
                              <div className="mt-1 flex items-center justify-between text-xs text-[#52657A]">
                                <span className="tabular-nums font-semibold text-[#007A7D]">
                                  {t('catalog.median')}: {formatMoney(adj.normalized?.monthlyLocal?.p50, adj.currency, numLocale)}
                                </span>
                                <span>{t('report.adjacentAction')} →</span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Methodology */}
                    {activeMethodology && (
                      <div className="border-t border-[#E6EFF4] pt-4 text-xs text-[#52657A] leading-relaxed">
                        <strong className="text-[#0B1F36]">{t('report.methodologyTitle')}:</strong> {activeMethodology}
                      </div>
                    )}
                  </section>
                </>
              )}

              {/* Collapsible Recent Reports History */}
              {history.length > 0 && (
                <section className="rounded-[24px] bg-white border border-[#DCE7EE] p-5">
                  <button
                    type="button"
                    onClick={() => setShowHistory((s) => !s)}
                    className="w-full flex items-center justify-between text-sm font-bold text-[#0B1F36] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ClockCounterClockwise size={18} className="text-[#007A7D]" />
                      {t('history.title')} ({history.length})
                    </span>
                    <span className="text-xs text-[#007A7D]">{showHistory ? '−' : '+'}</span>
                  </button>
                  {showHistory && (
                    <div className="mt-3 space-y-2">
                      {history.map((item) => {
                        const rs = item.result_snapshot || {}
                        const title = isEn ? rs.benchmark_title_en : rs.benchmark_title_es
                        const pct = rs.comparison?.current?.percentile
                        return (
                          <div key={item.id} className="flex items-center justify-between rounded-[14px] bg-[#F4F8FB] px-3.5 py-2.5 text-xs">
                            <div>
                              <div className="font-bold text-[#0B1F36]">{title || '—'}</div>
                              <div className="text-[#52657A]">
                                {rs.edition_title} · {new Date(item.created_at).toLocaleDateString(numLocale)}
                              </div>
                            </div>
                            <span className="rounded-full bg-white border border-[#DCE7EE] px-2.5 py-1 font-bold text-[#007A7D] tabular-nums">
                              {pct != null ? `P${pct}` : '—'}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Offscreen PDF snapshot target */}
      <div className="fixed -left-[9999px] top-0 pointer-events-none" aria-hidden="true">
        <div ref={pdfRef}>
          <SalaryReportPdf reportData={reportData} aiStrategy={aiStrategy} locale={isEn ? 'en' : 'es'} />
        </div>
      </div>
    </div>
  )
}
