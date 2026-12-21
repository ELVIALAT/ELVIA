import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'react-hot-toast'
import {
  ArrowClockwise,
  ArrowRight,
  CheckCircle,
  Clock,
  MagnifyingGlass,
  ShieldCheck,
  UserSwitch,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import {
  IconAutoconocimiento,
  IconMentores,
  IconMetricas,
  IconSeguridadIA,
} from '../components/icons/ElviaIcons'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { useTenant } from '../context/TenantContext'
import { useLocale } from '../context/LocaleStore'
import { useContractQuery } from '../features/contracts/useContractQuery'
import { contractRequest } from '../features/contracts/api'
import { programRequest } from '../features/contracts/programApi'
import { programSections, ProgramAssistant, Report } from '../features/contracts/ProgramTools'
import IndicadorElviaPanel from '../features/contracts/IndicadorElviaPanel'
import LanguageSwitch from '../components/common/LanguageSwitch'
import '../i18n'

const formatDate = (value, dateLocale) => (value ? new Date(value).toLocaleDateString(dateLocale) : '—')

const DONUT_RADIUS = 56
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS

const MODULE_BARS = [
  { key: 'autoconocimiento', barClass: 'bg-teal-600', trackClass: 'bg-teal-50', chipActive: 'border-teal-600 bg-teal-50 text-teal-900' },
  { key: 'brechas_plan', barClass: 'bg-sky-600', trackClass: 'bg-sky-50', chipActive: 'border-sky-600 bg-sky-50 text-sky-900' },
  { key: 'cv', barClass: 'bg-indigo-600', trackClass: 'bg-indigo-50', chipActive: 'border-indigo-600 bg-indigo-50 text-indigo-900' },
  { key: 'linkedin', barClass: 'bg-cyan-700', trackClass: 'bg-cyan-50', chipActive: 'border-cyan-700 bg-cyan-50 text-cyan-900' },
  { key: 'entrevista', barClass: 'bg-violet-600', trackClass: 'bg-violet-50', chipActive: 'border-violet-600 bg-violet-50 text-violet-900' },
  { key: 'vacantes_pipeline', barClass: 'bg-emerald-600', trackClass: 'bg-emerald-50', chipActive: 'border-emerald-600 bg-emerald-50 text-emerald-900' },
  { key: 'finanzas_salario', barClass: 'bg-amber-600', trackClass: 'bg-amber-50', chipActive: 'border-amber-600 bg-amber-50 text-amber-900' },
  { key: 'bienestar_emprendimiento', barClass: 'bg-teal-700', trackClass: 'bg-slate-100', chipActive: 'border-teal-700 bg-teal-50 text-teal-900' },
]
const CORE_MODULE_KEYS = ['autoconocimiento', 'cv', 'linkedin']

function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return 'HR'
}

function LicenseDistributionChart({ data }) {
  const { t } = useTranslation('hrPortal')
  const [activeKey, setActiveKey] = useState(null)

  const seatCount = Number(data.seat_count ?? 0)
  const activated = Number(data.activated ?? 0)
  const pending = Number(data.pending ?? 0)
  const available = Number(data.available ?? 0)
  const expired = Number(data.expired ?? 0)

  const segments = [
    { key: 'activated', label: t('charts.distribution.activated'), value: activated, color: '#0d9488', dotClass: 'bg-teal-600' },
    { key: 'pending', label: t('charts.distribution.pending'), value: pending, color: '#f59e0b', dotClass: 'bg-amber-500' },
    { key: 'available', label: t('charts.distribution.available'), value: available, color: '#cbd5e1', dotClass: 'bg-slate-300' },
    { key: 'expired', label: t('charts.distribution.expired'), value: expired, color: '#f43f5e', dotClass: 'bg-rose-500' },
  ]

  const segmentTotal = segments.reduce((sum, item) => sum + Math.max(0, item.value), 0)
  const pctBase = seatCount > 0 ? seatCount : segmentTotal
  const activationPct = pctBase > 0 ? Math.round((activated / pctBase) * 100) : 0
  const hovered = segments.find((item) => item.key === activeKey) || null
  const centerPct = hovered
    ? (pctBase > 0 ? Math.round((hovered.value / pctBase) * 100) : 0)
    : activationPct
  const centerLabel = hovered ? hovered.label : t('charts.distribution.centerDefault')

  let accumulated = 0

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h3 className="text-base font-semibold text-slate-900">{t('charts.distribution.title')}</h3>
        <p className="mt-0.5 text-xs text-slate-500">{t('charts.distribution.subtitle')}</p>

        <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative h-40 w-40 shrink-0">
            <svg viewBox="0 0 160 160" className="h-full w-full" role="img" aria-label={t('charts.distribution.ariaLabel')}>
              <circle
                cx="80"
                cy="80"
                r={DONUT_RADIUS}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="20"
              />
              {segmentTotal > 0 && segments.map((seg) => {
                const val = Math.max(0, seg.value)
                if (val === 0) return null
                const dash = (val / segmentTotal) * DONUT_CIRCUMFERENCE
                const offset = -accumulated
                accumulated += dash
                const isSelected = activeKey === seg.key
                const isDimmed = Boolean(activeKey && !isSelected)
                return (
                  <circle
                    key={seg.key}
                    cx="80"
                    cy="80"
                    r={DONUT_RADIUS}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isSelected ? 24 : 20}
                    strokeDasharray={`${dash} ${DONUT_CIRCUMFERENCE - dash}`}
                    strokeDashoffset={offset}
                    transform="rotate(-90 80 80)"
                    opacity={isDimmed ? 0.35 : 1}
                    className="cursor-pointer transition-all duration-300"
                    onMouseEnter={() => setActiveKey(seg.key)}
                    onMouseLeave={() => setActiveKey(null)}
                    onClick={() => setActiveKey((prev) => (prev === seg.key ? null : seg.key))}
                  />
                )
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-bold text-slate-900">{centerPct}%</span>
              <span className="text-[11px] font-medium text-slate-500">{centerLabel}</span>
            </div>
          </div>

          <ul className="w-full space-y-2 text-sm">
            {segments.map((seg) => {
              const pct = pctBase > 0 ? Math.round((seg.value / pctBase) * 100) : 0
              const isSelected = activeKey === seg.key
              return (
                <li key={seg.key}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveKey(seg.key)}
                    onMouseLeave={() => setActiveKey(null)}
                    onClick={() => setActiveKey((prev) => (prev === seg.key ? null : seg.key))}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition ${
                      isSelected ? 'bg-slate-100 font-semibold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${seg.dotClass}`} />
                      {seg.label}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-xs text-slate-600">
                      <strong className="text-slate-900">{seg.value}</strong> · {pct}%
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      <p className="mt-5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
        {t('charts.distribution.termsNote', {
          activationDays: data.activation_calendar_days,
          licenseDays: data.license_days,
        })}
      </p>
    </article>
  )
}

function ModuleProgressPanel({ reportData, onOpenAdoption }) {
  const { t } = useTranslation('hrPortal')
  const [selectedKeys, setSelectedKeys] = useState(() => MODULE_BARS.map((m) => m.key))
  const source = reportData?.macroModules || reportData?.modules || {}
  const total = Number(source.total ?? reportData?.modules?.total ?? 0)
  const aiOperations = Number(reportData?.ai ?? 0)

  const toggleKey = (key) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((k) => k !== key) : prev) : [...prev, key]
    )
  }

  const visibleBars = MODULE_BARS.filter((m) => selectedKeys.includes(m.key))

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{t('charts.moduleProgress.title')}</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {t('charts.moduleProgress.subtitle', { total })}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-900">
            <IconAutoconocimiento size={15} accent="#0f766e" className="text-teal-900" />
            <span>{t('charts.moduleProgress.aiOperations', { count: aiOperations })}</span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedKeys(MODULE_BARS.map((m) => m.key))}
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            {t('report.moduleProgress.selectAll')}
          </button>
          <button
            type="button"
            onClick={() => setSelectedKeys(CORE_MODULE_KEYS)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            {t('report.moduleProgress.selectCore')}
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {MODULE_BARS.map(({ key, chipActive }) => {
            const active = selectedKeys.includes(key)
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleKey(key)}
                aria-pressed={active}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  active ? chipActive : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                {t(`modules.${key}`)}
              </button>
            )
          })}
        </div>

        <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
          {visibleBars.map(({ key, barClass, trackClass }) => {
            const count = Number(source[key] ?? 0)
            const pct = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-xs sm:text-sm">
                  <span className="font-medium text-slate-800">{t(`modules.${key}`)}</span>
                  <span className="shrink-0 text-xs text-slate-600 tabular-nums">
                    <strong className="text-slate-900">{pct}%</strong> · {t('charts.moduleProgress.countOfTotal', { count, total })}
                  </span>
                </div>
                <div className={`h-2 w-full overflow-hidden rounded-full ${trackClass}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-700" weight="duotone" />
          {t('report.moduleProgress.privacyBadge')}
        </span>
        <button
          type="button"
          onClick={onOpenAdoption}
          className="inline-flex items-center gap-2 text-sm font-semibold text-teal-800 transition hover:text-teal-950"
        >
          <span>{t('charts.moduleProgress.openDashboardCta')}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </article>
  )
}

function ReassignModal({ row, token, areas, onClose, onSuccess }) {
  const { t } = useTranslation('hrPortal')
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [email, setEmail] = useState('')
  const [area, setArea] = useState(row?.area || '')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  const prevName = [row?.nombre, row?.apellido].filter(Boolean).join(' ') || t('licenses.defaultParticipant')

  async function handleSubmit(e) {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setFormError('')
    try {
      const cleanEmail = email.trim().toLowerCase()
      await contractRequest(`hr/licenses/${row.id}/reassign`, token, {
        method: 'POST',
        body: {
          nombre: nombre.trim(),
          apellido: apellido.trim(),
          email: cleanEmail,
          area: area.trim(),
        },
      })
      toast.success(t('licenses.reassignModal.success', { email: cleanEmail }))
      onSuccess?.()
    } catch (err) {
      setFormError(err.message || t('licenses.reassignModal.error'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reassign-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="reassign-modal-title" className="text-lg font-bold text-slate-900">
              {t('licenses.reassignModal.title')}
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {t('licenses.reassignModal.previousUser', { name: prevName, email: row?.email || '—' })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
          {t('licenses.reassignModal.warning')}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700">
              {t('licenses.reassignModal.firstName')}
              <input
                type="text"
                required
                maxLength={100}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder={t('licenses.reassignModal.firstNamePlaceholder')}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              {t('licenses.reassignModal.lastName')}
              <input
                type="text"
                required
                maxLength={100}
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                placeholder={t('licenses.reassignModal.lastNamePlaceholder')}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700">
            {t('licenses.reassignModal.email')}
            <input
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('licenses.reassignModal.emailPlaceholder')}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>

          <label className="block text-xs font-medium text-slate-700">
            {t('licenses.reassignModal.area')}
            <input
              type="text"
              maxLength={100}
              list="hr-license-areas"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder={t('licenses.reassignModal.areaPlaceholder')}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
            <datalist id="hr-license-areas">
              {(areas || []).map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </label>

          {formError && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('licenses.reassignModal.cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] rounded-lg bg-[#007A7D] px-5 text-sm font-semibold text-white hover:bg-[#006366] disabled:opacity-50"
            >
              {submitting ? t('licenses.reassignModal.submitting') : t('licenses.reassignModal.confirm')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function ReleaseConfirmModal({ row, token, onClose, onSuccess }) {
  const { t } = useTranslation('hrPortal')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleConfirm() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await contractRequest(`hr/licenses/${row.id}/release`, token, { method: 'POST' })
      toast.success(t('licenses.releaseConfirm.success'))
      onSuccess?.()
    } catch (err) {
      setError(err.message || t('licenses.releaseConfirm.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold text-slate-900">{t('licenses.releaseConfirm.title')}</h3>
        <p className="mt-2 text-sm text-slate-600">
          {t('licenses.releaseConfirm.message', { email: row?.email || '—' })}
        </p>
        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t('licenses.releaseConfirm.cancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            className="min-h-[40px] rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
          >
            {busy ? t('licenses.actions.releasing') : t('licenses.releaseConfirm.confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}

function Licenses({ token, revision = 0, onDataMutated, initialTab = 'all' }) {
  const { t } = useTranslation('hrPortal')
  const { locale } = useLocale()
  const dateLocale = locale === 'en' ? 'en-US' : 'es-MX'
  const [activeTab, setActiveTab] = useState(initialTab)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [statusFilter, setStatusFilter] = useState('all')
  const [areaFilter, setAreaFilter] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [reassignTarget, setReassignTarget] = useState(null)
  const [releaseTarget, setReleaseTarget] = useState(null)

  useEffect(() => {
    setActiveTab(initialTab)
    setPage(1)
  }, [initialTab])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim())
      setPage(1)
    }, 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  const effectiveStatus = activeTab === 'reassignable' ? 'reassignable' : statusFilter
  const params = new URLSearchParams({
    paginated: '1',
    page: String(page),
    limit: String(limit),
    status: effectiveStatus,
  })
  if (areaFilter) params.set('area', areaFilter)
  if (debouncedQuery) params.set('q', debouncedQuery)

  const { data, loading, error } = useContractQuery(`hr/licenses?${params.toString()}`, token, revision)
  const isPaginated = data && !Array.isArray(data)
  const rows = isPaginated ? (data.items || []) : (Array.isArray(data) ? data : [])
  const counts = isPaginated ? (data.counts || {}) : {}
  const areas = isPaginated ? (data.areas || []) : []
  const total = isPaginated ? Number(data.total || 0) : rows.length
  const totalPages = isPaginated ? Number(data.totalPages || 1) : 1
  const currentPage = isPaginated ? Number(data.page || page) : page
  const fromIdx = total === 0 ? 0 : (currentPage - 1) * limit + 1
  const toIdx = Math.min(total, currentPage * limit)
  const reassignableCount = Number(counts.reassignable || 0)

  const hasFilters = Boolean(searchInput.trim() || areaFilter || (activeTab === 'all' && statusFilter !== 'all'))

  const clearFilters = () => {
    setSearchInput('')
    setDebouncedQuery('')
    setAreaFilter('')
    setStatusFilter('all')
    setPage(1)
  }

  const handleMutationSuccess = () => {
    setReassignTarget(null)
    setReleaseTarget(null)
    onDataMutated?.()
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{t('licenses.title')}</h2>
          <p className="mt-1 text-sm text-slate-600">{t('licenses.subtitle')}</p>
        </div>
      </div>

      {/* Sub-pestañas: Todas vs Por reasignar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => { setActiveTab('all'); setPage(1) }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'all'
              ? 'bg-[#082c34] text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <span>{t('licenses.tabs.all')}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs ${activeTab === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {counts.all ?? total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTab('reassignable'); setPage(1) }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'reassignable'
              ? 'bg-amber-600 text-white shadow-sm'
              : reassignableCount > 0
                ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <UserSwitch className="h-4 w-4" />
          <span>{t('licenses.tabs.reassignable')}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs ${
            activeTab === 'reassignable'
              ? 'bg-white/25 text-white'
              : reassignableCount > 0
                ? 'bg-amber-200 text-amber-950'
                : 'bg-slate-100 text-slate-600'
          }`}>
            {reassignableCount}
          </span>
        </button>
      </div>

      {activeTab === 'all' && reassignableCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950">
          <p className="font-medium">{t('licenses.reassignAlert', { count: reassignableCount })}</p>
          <button
            type="button"
            onClick={() => { setActiveTab('reassignable'); setPage(1) }}
            className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            {t('licenses.viewReassignableCta')}
          </button>
        </div>
      )}

      {/* Barra de filtros fija (sticky) */}
      <div className="sticky top-0 z-20 rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-sm backdrop-blur-xs">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <label htmlFor="hr-licenses-search" className="sr-only">{t('licenses.filters.searchLabel')}</label>
            <MagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="hr-licenses-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('licenses.filters.searchPlaceholder')}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
            />
          </div>

          {activeTab === 'all' && (
            <div className="md:col-span-3">
              <label htmlFor="hr-licenses-status" className="sr-only">{t('licenses.filters.statusLabel')}</label>
              <select
                id="hr-licenses-status"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
                className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
              >
                <option value="all">{t('licenses.filters.statusAll')} ({counts.all ?? 0})</option>
                <option value="active">{t('licenses.status.active')} ({counts.active ?? 0})</option>
                <option value="pending">{t('licenses.status.pending')} ({counts.pending ?? 0})</option>
                <option value="reassignable">{t('licenses.status.reassignable')} ({counts.reassignable ?? 0})</option>
                <option value="completed">{t('licenses.status.completed')} ({counts.completed ?? 0})</option>
                <option value="revoked">{t('licenses.status.revoked')} ({counts.revoked ?? 0})</option>
              </select>
            </div>
          )}

          <div className={activeTab === 'all' ? 'md:col-span-2' : 'md:col-span-4'}>
            <label htmlFor="hr-licenses-area" className="sr-only">{t('licenses.filters.areaLabel')}</label>
            <select
              id="hr-licenses-area"
              value={areaFilter}
              onChange={(e) => { setAreaFilter(e.target.value); setPage(1) }}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="">{t('licenses.filters.areaAll')}</option>
              {areas.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          <div className={activeTab === 'all' ? 'md:col-span-2' : 'md:col-span-3'}>
            <label htmlFor="hr-licenses-limit" className="sr-only">{t('licenses.filters.pageSizeLabel')}</label>
            <select
              id="hr-licenses-limit"
              value={limit}
              onChange={(e) => { setLimit(Number(e.target.value)); setPage(1) }}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
            >
              {[10, 30, 50].map((size) => (
                <option key={size} value={size}>{t('licenses.filters.pageSizeOption', { count: size })}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>{t('licenses.filters.showing', { from: fromIdx, to: toIdx, total })}</span>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="font-semibold text-teal-800 underline hover:text-teal-950">
              {t('licenses.filters.clear')}
            </button>
          )}
        </div>
      </div>

      {loading && <p role="status" className="py-4 text-sm text-slate-600">{t('licenses.loading')}</p>}
      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error.message}</p>}

      {!loading && data && (
        <div className="max-h-[65vh] overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs sm:text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 shadow-[inset_0_-1px_0_#e2e8f0]">
              <tr>
                <th className="px-3 py-3 font-semibold">{t('licenses.columns.participant')}</th>
                <th className="px-3 py-3 font-semibold">{t('licenses.columns.area')}</th>
                <th className="px-3 py-3 font-semibold">{t('licenses.columns.code')}</th>
                <th className="px-3 py-3 font-semibold">{t('licenses.columns.status')}</th>
                <th className="px-3 py-3 font-semibold">{t('licenses.columns.activatedAt')}</th>
                <th className="px-3 py-3 font-semibold">{t('licenses.columns.expiresAt')}</th>
                <th className="px-3 py-3 font-semibold">{t('licenses.columns.remaining')}</th>
                <th className="min-w-[175px] px-3 py-3 font-semibold">{t('licenses.columns.modules')}</th>
                <th className="px-3 py-3 text-right font-semibold">{t('licenses.columns.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => {
                const days = row.days_remaining ?? (row.license_expires_at ? Math.max(0, Math.ceil((new Date(row.license_expires_at) - Date.now()) / 86400000)) : null)
                const isReassignable = Boolean(row.reassignable)
                const statusBadge = row.status === 'revoked'
                  ? { label: t('licenses.status.revoked'), cls: 'border-rose-200 bg-rose-50 text-rose-700' }
                  : row.activated_at
                    ? (days === 0
                        ? { label: t('licenses.status.completed'), cls: 'border-slate-200 bg-slate-100 text-slate-700' }
                        : { label: t('licenses.status.active'), cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' })
                    : isReassignable
                      ? { label: t('licenses.status.reassignable'), cls: 'border-amber-300 bg-amber-50 text-amber-900' }
                      : { label: t('licenses.status.pending'), cls: 'border-sky-200 bg-sky-50 text-sky-800' }

                return (
                  <tr key={row.id || row.code} className="align-top transition hover:bg-slate-50/70">
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-900">
                        {[row.nombre, row.apellido].filter(Boolean).join(' ') || t('licenses.defaultParticipant')}
                      </div>
                      <div className="break-all text-xs text-slate-500">{row.email || t('common.dash')}</div>
                      {isReassignable && row.activation_deadline && (
                        <div className="mt-1 text-[11px] font-medium text-amber-800">
                          {t('licenses.deadlineExpired', { date: formatDate(row.activation_deadline, dateLocale) })}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">{row.area || t('common.dash')}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-slate-600">{row.code}</td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge.cls}`}>
                        {statusBadge.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(row.activated_at, dateLocale)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(row.license_expires_at, dateLocale)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                      {days === null ? t('common.dash') : t('licenses.daysRemaining', { count: days })}
                    </td>
                    <td className="px-3 py-3">
                      {row.modules ? (
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(row.modules).map(([name, percent]) => (
                            <span
                              key={name}
                              title={`${t(`modules.${name}`, { defaultValue: name })}: ${percent}%`}
                              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                                Number(percent) === 100
                                  ? 'border-teal-200 bg-teal-50 text-teal-800'
                                  : 'border-slate-200 bg-slate-50 text-slate-600'
                              }`}
                            >
                              {t(`modulesShort.${name}`, { defaultValue: name })} {percent}%
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">{t('licenses.noModuleRecord')}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      {isReassignable && row.id ? (
                        <div className="inline-flex flex-col items-end gap-1.5 sm:flex-row sm:items-center">
                          <button
                            type="button"
                            onClick={() => setReassignTarget(row)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#007A7D] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#006366]"
                          >
                            <UserSwitch className="h-3.5 w-3.5" />
                            <span>{t('licenses.actions.reassign')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setReleaseTarget(row)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                          >
                            {t('licenses.actions.release')}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">{t('common.dash')}</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!rows.length && (
            <p className="p-6 text-center text-sm text-slate-600">
              {activeTab === 'reassignable' ? t('licenses.emptyReassignable') : t('licenses.empty')}
            </p>
          )}
        </div>
      )}

      <nav aria-label={t('licenses.paginationAria')} className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
        <span className="text-xs font-medium text-slate-600">
          {t('licenses.filters.pageIndicator', { page: currentPage, totalPages })}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t('common.previous')}
          </button>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t('common.next')}
          </button>
        </div>
      </nav>

      {reassignTarget && (
        <ReassignModal
          row={reassignTarget}
          token={token}
          areas={areas}
          onClose={() => setReassignTarget(null)}
          onSuccess={handleMutationSuccess}
        />
      )}

      {releaseTarget && (
        <ReleaseConfirmModal
          row={releaseTarget}
          token={token}
          onClose={() => setReleaseTarget(null)}
          onSuccess={handleMutationSuccess}
        />
      )}
    </section>
  )
}

export default function CompanyAdmin() {
  const { t } = useTranslation('hrPortal')
  const { session, user, logout } = useAuth()
  const { perfil } = useProfile()
  const { tenant } = useTenant()
  const [section, setSection] = useState('resumen')
  const [licensesInitialTab, setLicensesInitialTab] = useState('all')
  const [revision, setRevision] = useState(0)
  const [reportRevision, setReportRevision] = useState(0)
  const prevSectionRef = useRef('resumen')
  const [reportData, setReportData] = useState(null)
  const [reportLoading, setReportLoading] = useState(false)
  const [reportError, setReportError] = useState(false)
  const pendingRefreshToast = useRef(false)
  const { data, loading, error, refreshing: hrRefreshing } = useContractQuery('hr', session?.access_token, revision)
  const { data: admins, error: adminsError, refreshing: adminsRefreshing } = useContractQuery('hr/admins', session?.access_token, revision)
  const refreshing = hrRefreshing || adminsRefreshing || reportLoading

  useEffect(() => {
    if (prevSectionRef.current !== 'resumen' && section === 'resumen') {
      setReportRevision((r) => r + 1)
    }
    prevSectionRef.current = section
  }, [section])

  useEffect(() => {
    if (!session?.access_token) return
    let live = true
    setReportLoading(true)
    setReportError(false)
    programRequest(session.access_token, 'hr/report')
      .then((res) => { if (live) setReportData(res) })
      .catch(() => { if (live) setReportError(true) })
      .finally(() => { if (live) setReportLoading(false) })
    return () => { live = false }
  }, [session?.access_token, revision, reportRevision])

  useEffect(() => {
    if (!pendingRefreshToast.current || refreshing) return
    pendingRefreshToast.current = false
    if (error || adminsError || reportError) {
      toast.error(t('states.refreshError'))
    } else {
      toast.success(t('states.refreshSuccess'))
    }
  }, [refreshing, error, adminsError, reportError, t])

  const handleRefresh = () => {
    pendingRefreshToast.current = true
    setRevision((r) => r + 1)
  }

  const handleLicensesMutated = () => {
    setRevision((r) => r + 1)
    setReportRevision((r) => r + 1)
  }

  const sector = tenant?.sector === 'university' ? 'universidades' : 'empresas'
  const login = tenant?.slug ? `/${sector}/${tenant.slug}/hr` : '/auth'
  const displayName = [perfil?.nombre1, perfil?.apellido1].filter(Boolean).join(' ') || session?.user?.email || user?.email || t('header.defaultAdminName')
  const displayEmail = perfil?.email_principal || session?.user?.email || user?.email || ''
  const initials = getInitials(displayName)
  const adminList = Array.isArray(admins) ? admins : []

  const seatTotal = Number(data?.seat_count ?? 0)
  const kpiCards = data ? [
    {
      id: 'contracted',
      label: t('kpi.contractedSeats'),
      value: data.seat_count ?? 0,
      pctText: t('kpi.contractualBaseline'),
      borderClass: 'border-slate-200 hover:border-slate-300',
      iconWrap: 'bg-slate-100 text-slate-700',
      Icon: IconMentores,
    },
    {
      id: 'active',
      label: t('kpi.activeLicenses'),
      value: data.activated ?? 0,
      pctText: t('kpi.percentOfTotal', { pct: seatTotal > 0 ? Math.round(((data.activated ?? 0) / seatTotal) * 100) : 0 }),
      borderClass: 'border-teal-200 hover:border-teal-300',
      iconWrap: 'bg-teal-50 text-teal-700',
      Icon: CheckCircle,
    },
    {
      id: 'pending',
      label: t('kpi.pendingActivation'),
      value: data.pending ?? 0,
      pctText: t('kpi.percentOfTotal', { pct: seatTotal > 0 ? Math.round(((data.pending ?? 0) / seatTotal) * 100) : 0 }),
      borderClass: 'border-amber-200 hover:border-amber-300',
      iconWrap: 'bg-amber-50 text-amber-700',
      Icon: Clock,
    },
    {
      id: 'available',
      label: t('kpi.availableSeats'),
      value: data.available ?? 0,
      pctText: t('kpi.percentOfTotal', { pct: seatTotal > 0 ? Math.round(((data.available ?? 0) / seatTotal) * 100) : 0 }),
      borderClass: 'border-sky-200 hover:border-sky-300',
      iconWrap: 'bg-sky-50 text-sky-700',
      Icon: IconMetricas,
    },
    {
      id: 'expired',
      label: t('kpi.expiredLicenses'),
      value: data.expired ?? 0,
      pctText: t('kpi.percentOfTotal', { pct: seatTotal > 0 ? Math.round(((data.expired ?? 0) / seatTotal) * 100) : 0 }),
      borderClass: 'border-rose-200 hover:border-rose-300',
      iconWrap: 'bg-rose-50 text-rose-700',
      Icon: WarningCircle,
    },
  ] : []

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <aside className="bg-[#082c34] px-6 py-8 text-white lg:min-h-screen lg:w-64 lg:shrink-0">
        <img src="/LOGOS/ELVIA_logo_dark_bg.svg" alt={t('brand.elvia')} className="h-8 w-auto object-contain" />
        <p className="mt-1.5 text-sm text-teal-100">{t('sidebar.portalSubtitle')}</p>
        {tenant?.logo_url && (
          <div className="mt-5 rounded-xl bg-white/95 p-3 text-slate-900 shadow-sm">
            <img src={tenant.logo_url} alt={tenant.name} className="max-h-9 w-auto object-contain" />
            <p className="mt-1.5 text-[11px] font-medium text-slate-600">{t('sidebar.activeProgram', { name: tenant.name })}</p>
          </div>
        )}
        <nav aria-label={t('sidebar.menuAria')} className="mt-8 flex flex-wrap gap-2 lg:flex-col">
          {programSections.map(([id]) =>
            <button key={id} onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined}
              className={`rounded-lg px-4 py-3 text-left text-sm transition ${section === id ? 'bg-white/15 font-semibold' : 'hover:bg-white/10'}`}>{t(`sections.${id}`)}</button>)}
        </nav>
      </aside>
    <main className="min-w-0 flex-1 w-full px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-teal-800">{tenant?.name || t('header.defaultOrg')}</p>
            <h1 className="text-3xl font-bold text-slate-900">{t('header.title')}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <LanguageSwitch variant="light" />
            <div className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1.5 pl-2 pr-4 shadow-sm">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#082c34] text-xs font-semibold text-white">
                {initials}
              </span>
              <div className="leading-tight">
                <p className="text-sm font-medium text-slate-900">{displayName}</p>
                {displayEmail && <p className="text-xs text-slate-500">{displayEmail}</p>}
              </div>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
            >
              <ArrowClockwise className={`h-4 w-4 text-teal-700 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? t('header.refreshing') : t('header.refresh')}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              {t('header.signOut')}
            </button>
          </div>
        </header>
        {loading ? <p role="status">{t('states.loadingProgram')}</p> : error ? (
          <div role="alert">
            <p>{error.message}</p>
            {error.code === 'MFA_REQUIRED' && <Link className="underline" to={login}>{t('states.completeVerification')}</Link>}
          </div>
        ) : data && section === 'licencias' ? <Licenses token={session?.access_token} revision={revision} onDataMutated={handleLicensesMutated} initialTab={licensesInitialTab} /> : data && section === 'indicador' ? <IndicadorElviaPanel token={session?.access_token} companyName={tenant?.name || 'ELVIA'} revision={revision} /> : data && section !== 'resumen' ? <Report section={section} token={session?.access_token} companyName={tenant?.name || 'ELVIA'} externalRevision={revision} /> : data ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold text-slate-900">{t('sections.resumen')}</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {kpiCards.map(({ id, label, value, pctText, borderClass, iconWrap, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setLicensesInitialTab(id === 'expired' ? 'reassignable' : 'all')
                    setSection('licencias')
                  }}
                  className={`group rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${borderClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600">{label}</span>
                    <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconWrap}`}>
                      <Icon className="h-4 w-4" weight="duotone" />
                    </span>
                  </div>
                  <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
                  <p className="mt-1 text-xs font-medium text-slate-500">{pctText}</p>
                </button>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <LicenseDistributionChart data={data} />
              <ModuleProgressPanel reportData={reportData} onOpenAdoption={() => setSection('adopcion')} />
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                  <IconSeguridadIA size={20} accent="#0f766e" />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{t('admins.title')}</h3>
                  <p className="text-xs text-slate-500">{t('admins.subtitle')}</p>
                </div>
              </div>

              {adminList.length > 0 ? (
                <ul className="mt-4 divide-y divide-slate-100">
                  {adminList.map((admin) => {
                    const fullName = [admin.nombre || admin.nombre1, admin.apellido || admin.apellido1].filter(Boolean).join(' ') || admin.email || t('admins.defaultName')
                    return (
                      <li key={admin.id || admin.email} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{fullName}</p>
                          <p className="text-xs text-slate-500">{admin.email || t('admins.noEmail')}</p>
                        </div>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            admin.suspended
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {admin.suspended ? t('admins.suspended') : t('admins.active')}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-slate-500">{t('admins.empty')}</p>
              )}
            </section>
          </div>
        ) : <p>{t('states.noContract')}</p>}
      </div>
    </main>
    {data && <ProgramAssistant key={session?.user?.id} token={session?.access_token} onOpenSupport={() => setSection('soporte')} onAiSuccess={() => setReportRevision((r) => r + 1)} />}
    </div>
  )
}
