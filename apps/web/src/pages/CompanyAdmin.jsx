import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'react-hot-toast'
import {
  ArrowClockwise,
  ArrowRight,
  CheckCircle,
  Clock,
  WarningCircle,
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
import { programRequest } from '../features/contracts/programApi'
import { programSections, ProgramAssistant, Report } from '../features/contracts/ProgramTools'
import IndicadorElviaPanel from '../features/contracts/IndicadorElviaPanel'
import LanguageSwitch from '../components/common/LanguageSwitch'
import '../i18n'

const formatDate = (value, dateLocale) => (value ? new Date(value).toLocaleDateString(dateLocale) : '—')

const DONUT_RADIUS = 56
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS

const MODULE_BARS = [
  { key: 'autoconocimiento', barClass: 'bg-teal-600', trackClass: 'bg-teal-50' },
  { key: 'cv', barClass: 'bg-indigo-600', trackClass: 'bg-indigo-50' },
  { key: 'linkedin', barClass: 'bg-sky-600', trackClass: 'bg-sky-50' },
]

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
  const modules = reportData?.modules || {}
  const total = Number(modules.total ?? 0)
  const aiOperations = Number(reportData?.ai ?? 0)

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

        <div className="mt-5 space-y-4">
          {MODULE_BARS.map(({ key, barClass, trackClass }) => {
            const count = Number(modules[key] ?? 0)
            const pct = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0
            return (
              <div key={key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-slate-800">{t(`modules.${key}`)}</span>
                  <span className="text-xs text-slate-600">
                    <strong className="text-slate-900">{pct}%</strong> · {t('charts.moduleProgress.countOfTotal', { count, total })}
                  </span>
                </div>
                <div className={`h-2.5 w-full overflow-hidden rounded-full ${trackClass}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${barClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-6 border-t border-slate-100 pt-4">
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

function Licenses({ token, revision = 0 }) {
  const { t } = useTranslation('hrPortal')
  const { locale } = useLocale()
  const dateLocale = locale === 'en' ? 'en-US' : 'es-MX'
  const [offset, setOffset] = useState(0)
  const { data, loading, error } = useContractQuery(`hr/licenses?offset=${offset}`, token, revision)
  const columns = [
    t('licenses.columns.participant'),
    t('licenses.columns.area'),
    t('licenses.columns.code'),
    t('licenses.columns.status'),
    t('licenses.columns.activatedAt'),
    t('licenses.columns.expiresAt'),
    t('licenses.columns.remaining'),
    t('licenses.columns.modules'),
  ]

  return <section>
    <h2 className="text-xl font-semibold">{t('licenses.title')}</h2>
    <p className="mt-2 text-sm text-slate-600">{t('licenses.subtitle')}</p>
    {loading && <p role="status" className="mt-6">{t('licenses.loading')}</p>}
    {error && <p role="alert" className="mt-6 text-red-700">{error.message}</p>}
    {data && <div className="mt-6 overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-600"><tr>
          {columns.map(label => <th key={label} className="p-4 font-medium">{label}</th>)}
        </tr></thead>
        <tbody>{data.map(row => {
          const days = row.license_expires_at ? Math.max(0, Math.ceil((new Date(row.license_expires_at) - Date.now()) / 86400000)) : null
          const statusBadge = row.status === 'revoked'
            ? { label: t('licenses.status.revoked'), cls: 'border-rose-200 bg-rose-50 text-rose-700' }
            : row.activated_at
              ? (days === 0
                  ? { label: t('licenses.status.completed'), cls: 'border-slate-200 bg-slate-100 text-slate-700' }
                  : { label: t('licenses.status.active'), cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' })
              : { label: t('licenses.status.pending'), cls: 'border-amber-200 bg-amber-50 text-amber-700' }
          return <tr key={row.code} className="border-t">
            <td className="p-4">
              <div className="font-medium text-slate-900">{[row.nombre, row.apellido].filter(Boolean).join(' ') || t('licenses.defaultParticipant')}</div>
              <div className="text-xs text-slate-500">{row.email || t('common.dash')}</div>
            </td>
            <td className="p-4">{row.area || t('common.dash')}</td>
            <td className="p-4 font-mono">{row.code}</td>
            <td className="p-4">
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge.cls}`}>
                {statusBadge.label}
              </span>
            </td>
            <td className="p-4">{formatDate(row.activated_at, dateLocale)}</td>
            <td className="p-4">{formatDate(row.license_expires_at, dateLocale)}</td>
            <td className="p-4">{days === null ? t('common.dash') : t('licenses.daysRemaining', { count: days })}</td>
            <td className="p-4">{row.modules ? Object.entries(row.modules).map(([name, percent]) => <div key={name}>{t(`modules.${name}`, { defaultValue: name })} · {percent}%</div>) : t('licenses.noModuleRecord')}</td>
          </tr>
        })}</tbody>
      </table>
      {!data.length && <p className="p-6 text-slate-600">{t('licenses.empty')}</p>}
    </div>}
    <nav aria-label={t('licenses.paginationAria')} className="mt-4 flex gap-6 text-sm text-teal-700">
      {offset > 0 && <button onClick={() => setOffset(offset - 50)}>{t('common.previous')}</button>}
      {data?.length === 50 && <button onClick={() => setOffset(offset + 50)}>{t('common.next')}</button>}
    </nav>
  </section>
}

export default function CompanyAdmin() {
  const { t } = useTranslation('hrPortal')
  const { session, user, logout } = useAuth()
  const { perfil } = useProfile()
  const { tenant } = useTenant()
  const [section, setSection] = useState('resumen')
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
        ) : data && section === 'licencias' ? <Licenses token={session?.access_token} revision={revision} /> : data && section === 'indicador' ? <IndicadorElviaPanel token={session?.access_token} companyName={tenant?.name || 'ELVIA'} revision={revision} /> : data && section !== 'resumen' ? <Report section={section} token={session?.access_token} companyName={tenant?.name || 'ELVIA'} externalRevision={revision} /> : data ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold text-slate-900">{t('sections.resumen')}</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {kpiCards.map(({ id, label, value, pctText, borderClass, iconWrap, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSection('licencias')}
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
