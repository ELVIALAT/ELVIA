import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import {
  ArrowClockwise,
  ArrowRight,
  CheckCircle,
  Clock,
  ShieldCheck,
  Sparkle,
  UsersThree,
  WarningCircle,
} from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { useTenant } from '../context/TenantContext'
import { useContractQuery } from '../features/contracts/useContractQuery'
import { programRequest } from '../features/contracts/programApi'
import { programSections, ProgramAssistant, Report } from '../features/contracts/ProgramTools'
import LanguageSwitch from '../components/common/LanguageSwitch'

const formatDate = value => value ? new Date(value).toLocaleDateString('es-MX') : '—'

const DONUT_RADIUS = 56
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS

const MODULE_BARS = [
  { key: 'autoconocimiento', label: 'Autoconocimiento', barClass: 'bg-teal-600', trackClass: 'bg-teal-50' },
  { key: 'cv', label: 'CV Ejecutivo Harvard', barClass: 'bg-indigo-600', trackClass: 'bg-indigo-50' },
  { key: 'linkedin', label: 'LinkedIn® Pro', barClass: 'bg-sky-600', trackClass: 'bg-sky-50' },
]

function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return 'HR'
}

function LicenseDistributionChart({ data }) {
  const [activeKey, setActiveKey] = useState(null)

  const seatCount = Number(data.seat_count ?? 0)
  const activated = Number(data.activated ?? 0)
  const pending = Number(data.pending ?? 0)
  const available = Number(data.available ?? 0)
  const expired = Number(data.expired ?? 0)

  const segments = [
    { key: 'activated', label: 'Activas', value: activated, color: '#0d9488', dotClass: 'bg-teal-600' },
    { key: 'pending', label: 'Pendientes', value: pending, color: '#f59e0b', dotClass: 'bg-amber-500' },
    { key: 'available', label: 'Disponibles', value: available, color: '#cbd5e1', dotClass: 'bg-slate-300' },
    { key: 'expired', label: 'Vencidas', value: expired, color: '#f43f5e', dotClass: 'bg-rose-500' },
  ]

  const segmentTotal = segments.reduce((sum, item) => sum + Math.max(0, item.value), 0)
  const pctBase = seatCount > 0 ? seatCount : segmentTotal
  const activationPct = pctBase > 0 ? Math.round((activated / pctBase) * 100) : 0
  const hovered = segments.find((item) => item.key === activeKey) || null
  const centerPct = hovered
    ? (pctBase > 0 ? Math.round((hovered.value / pctBase) * 100) : 0)
    : activationPct
  const centerLabel = hovered ? hovered.label : 'Activación'

  let accumulated = 0

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h3 className="text-base font-semibold text-slate-900">Distribución de Licencias</h3>
        <p className="mt-0.5 text-xs text-slate-500">Estado actual sobre los cupos contratados</p>

        <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative h-40 w-40 shrink-0">
            <svg viewBox="0 0 160 160" className="h-full w-full" role="img" aria-label="Gráfico de distribución de licencias">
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
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition ${
                      isSelected ? 'bg-slate-100 font-semibold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className={`h-2.5 w-2.5 rounded-full ${seg.dotClass}`} />
                      {seg.label}
                    </span>
                    <span className="text-xs text-slate-600">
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
        {data.activation_calendar_days} días calendario para activar · {data.license_days} días de vigencia desde el alta
      </p>
    </article>
  )
}

function ModuleProgressPanel({ reportData, onOpenAdoption }) {
  const modules = reportData?.modules || {}
  const total = Number(modules.total ?? 0)
  const aiOperations = Number(reportData?.ai ?? 0)

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Avance por Módulo de Transición</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Progreso consolidado de participantes con módulos registrados ({total})
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-900">
            <Sparkle className="h-3.5 w-3.5 text-teal-700" weight="fill" />
            <span>{aiOperations} operaciones IA del mes</span>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {MODULE_BARS.map(({ key, label, barClass, trackClass }) => {
            const count = Number(modules[key] ?? 0)
            const pct = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0
            return (
              <div key={key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-slate-800">{label}</span>
                  <span className="text-xs text-slate-600">
                    <strong className="text-slate-900">{pct}%</strong> · {count} de {total}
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
          <span>Ver dashboard por áreas y descargar PDF</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </article>
  )
}

function Licenses({ token, revision = 0 }) {
  const [offset, setOffset] = useState(0)
  const { data, loading, error } = useContractQuery(`hr/licenses?offset=${offset}`, token, revision)
  return <section>
    <h2 className="text-xl font-semibold">Licencias y activaciones</h2>
    <p className="mt-2 text-sm text-slate-600">Detalle de participantes invitados, estado de activación y progreso general por módulo.</p>
    {loading && <p role="status" className="mt-6">Cargando licencias…</p>}
    {error && <p role="alert" className="mt-6 text-red-700">{error.message}</p>}
    {data && <div className="mt-6 overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-600"><tr>
          {['Participante', 'Área / Depto.', 'Código', 'Estado', 'Activación', 'Vigencia', 'Tiempo restante', 'Avance por módulo'].map(label => <th key={label} className="p-4 font-medium">{label}</th>)}
        </tr></thead>
        <tbody>{data.map(row => {
          const days = row.license_expires_at ? Math.max(0, Math.ceil((new Date(row.license_expires_at) - Date.now()) / 86400000)) : null
          const status = row.status === 'revoked' ? 'Revocada' : row.activated_at ? (days === 0 ? 'Concluida' : 'Activa') : 'Pendiente'
          return <tr key={row.code} className="border-t">
            <td className="p-4">
              <div className="font-medium text-slate-900">{[row.nombre, row.apellido].filter(Boolean).join(' ') || 'Participante'}</div>
              <div className="text-xs text-slate-500">{row.email || '—'}</div>
            </td>
            <td className="p-4">{row.area || '—'}</td>
            <td className="p-4 font-mono">{row.code}</td>
            <td className="p-4">{status}</td><td className="p-4">{formatDate(row.activated_at)}</td>
            <td className="p-4">{formatDate(row.license_expires_at)}</td><td className="p-4">{days === null ? '—' : `${days} días`}</td>
            <td className="p-4">{row.modules ? Object.entries(row.modules).map(([name,percent])=><div key={name}>{name} · {percent}%</div>) : 'Sin registro'}</td>
          </tr>
        })}</tbody>
      </table>
      {!data.length && <p className="p-6 text-slate-600">Aún no hay licencias asignadas.</p>}
    </div>}
    <nav aria-label="Páginas de licencias" className="mt-4 flex gap-6 text-sm text-teal-700">
      {offset > 0 && <button onClick={() => setOffset(offset - 50)}>Anterior</button>}
      {data?.length === 50 && <button onClick={() => setOffset(offset + 50)}>Siguiente</button>}
    </nav>
  </section>
}

export default function CompanyAdmin() {
  const { session, user, logout } = useAuth()
  const { perfil } = useProfile()
  const { tenant } = useTenant()
  const [section, setSection] = useState('resumen')
  const [revision, setRevision] = useState(0)
  const [reportData, setReportData] = useState(null)
  const [reportLoading, setReportLoading] = useState(false)
  const [reportError, setReportError] = useState(false)
  const pendingRefreshToast = useRef(false)
  const { data, loading, error, refreshing: hrRefreshing } = useContractQuery('hr', session?.access_token, revision)
  const { data: admins, error: adminsError, refreshing: adminsRefreshing } = useContractQuery('hr/admins', session?.access_token, revision)
  const refreshing = hrRefreshing || adminsRefreshing || reportLoading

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
  }, [session?.access_token, revision])

  useEffect(() => {
    if (!pendingRefreshToast.current || refreshing) return
    pendingRefreshToast.current = false
    if (error || adminsError || reportError) {
      toast.error('No se pudo actualizar toda la información')
    } else {
      toast.success('Información actualizada')
    }
  }, [refreshing, error, adminsError, reportError])

  const handleRefresh = () => {
    pendingRefreshToast.current = true
    setRevision((r) => r + 1)
  }

  const sector = tenant?.sector === 'university' ? 'universidades' : 'empresas'
  const login = tenant?.slug ? `/${sector}/${tenant.slug}/hr` : '/auth'
  const displayName = [perfil?.nombre1, perfil?.apellido1].filter(Boolean).join(' ') || session?.user?.email || user?.email || 'Administrador HR'
  const displayEmail = perfil?.email_principal || session?.user?.email || user?.email || ''
  const initials = getInitials(displayName)
  const adminList = Array.isArray(admins) ? admins : []

  const seatTotal = Number(data?.seat_count ?? 0)
  const kpiCards = data ? [
    {
      label: 'Cupos contratados',
      value: data.seat_count ?? 0,
      pctText: 'Base contractual',
      borderClass: 'border-slate-200 hover:border-slate-300',
      iconWrap: 'bg-slate-100 text-slate-700',
      Icon: UsersThree,
    },
    {
      label: 'Licencias activas',
      value: data.activated ?? 0,
      pctText: seatTotal > 0 ? `${Math.round(((data.activated ?? 0) / seatTotal) * 100)}% del total` : '0% del total',
      borderClass: 'border-teal-200 hover:border-teal-300',
      iconWrap: 'bg-teal-50 text-teal-700',
      Icon: CheckCircle,
    },
    {
      label: 'Pendientes de activación',
      value: data.pending ?? 0,
      pctText: seatTotal > 0 ? `${Math.round(((data.pending ?? 0) / seatTotal) * 100)}% del total` : '0% del total',
      borderClass: 'border-amber-200 hover:border-amber-300',
      iconWrap: 'bg-amber-50 text-amber-700',
      Icon: Clock,
    },
    {
      label: 'Cupos disponibles',
      value: data.available ?? 0,
      pctText: seatTotal > 0 ? `${Math.round(((data.available ?? 0) / seatTotal) * 100)}% del total` : '0% del total',
      borderClass: 'border-sky-200 hover:border-sky-300',
      iconWrap: 'bg-sky-50 text-sky-700',
      Icon: Sparkle,
    },
    {
      label: 'Licencias vencidas',
      value: data.expired ?? 0,
      pctText: seatTotal > 0 ? `${Math.round(((data.expired ?? 0) / seatTotal) * 100)}% del total` : '0% del total',
      borderClass: 'border-rose-200 hover:border-rose-300',
      iconWrap: 'bg-rose-50 text-rose-700',
      Icon: WarningCircle,
    },
  ] : []

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <aside className="bg-[#082c34] px-6 py-8 text-white lg:min-h-screen lg:w-64 lg:shrink-0">
        <img src="/LOGOS/ELVIA_logo_dark_bg.svg" alt="ELVIA" className="h-8 w-auto object-contain" />
        <p className="mt-1.5 text-sm text-teal-100">Portal Corporativo de RR. HH.</p>
        {tenant?.logo_url && (
          <div className="mt-5 rounded-xl bg-white/95 p-3 text-slate-900 shadow-sm">
            <img src={tenant.logo_url} alt={tenant.name} className="max-h-9 w-auto object-contain" />
            <p className="mt-1.5 text-[11px] font-medium text-slate-600">Programa activo · {tenant.name}</p>
          </div>
        )}
        <nav aria-label="Menú del programa" className="mt-8 flex flex-wrap gap-2 lg:flex-col">
          {programSections.map(([id, label]) =>
            <button key={id} onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined}
              className={`rounded-lg px-4 py-3 text-left text-sm transition ${section === id ? 'bg-white/15 font-semibold' : 'hover:bg-white/10'}`}>{label}</button>)}
        </nav>
      </aside>
    <main className="w-full px-6 py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-teal-800">{tenant?.name || 'Programa Corporativo'}</p>
            <h1 className="text-3xl font-bold text-slate-900">Seguimiento del programa</h1>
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
              <span>{refreshing ? 'Actualizando…' : 'Actualizar'}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              Cerrar sesión
            </button>
          </div>
        </header>
        {loading ? <p role="status">Cargando el programa…</p> : error ? (
          <div role="alert">
            <p>{error.message}</p>
            {error.code === 'MFA_REQUIRED' && <Link className="underline" to={login}>Completar verificación</Link>}
          </div>
        ) : data && section === 'licencias' ? <Licenses token={session?.access_token} revision={revision} /> : data && section !== 'resumen' ? <Report section={section} token={session?.access_token} companyName={tenant?.name || 'ELVIA'} externalRevision={revision} /> : data ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold text-slate-900">Resumen</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {kpiCards.map(({ label, value, pctText, borderClass, iconWrap, Icon }) => (
                <button
                  key={label}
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
                  <ShieldCheck className="h-5 w-5" weight="duotone" />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Administradores del programa</h3>
                  <p className="text-xs text-slate-500">Responsables autorizados por la organización para el seguimiento ejecutivo</p>
                </div>
              </div>

              {adminList.length > 0 ? (
                <ul className="mt-4 divide-y divide-slate-100">
                  {adminList.map((admin) => {
                    const fullName = [admin.nombre || admin.nombre1, admin.apellido || admin.apellido1].filter(Boolean).join(' ') || admin.email || 'Administrador HR'
                    return (
                      <li key={admin.id || admin.email} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{fullName}</p>
                          <p className="text-xs text-slate-500">{admin.email || 'Sin correo registrado'}</p>
                        </div>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            admin.suspended
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {admin.suspended ? 'Suspendido' : 'Activo'}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-slate-500">No hay otros administradores registrados para este programa.</p>
              )}
            </section>
          </div>
        ) : <p>Tu ejecutivo de cuenta de ELVIA está pendiente de configurar el contrato.</p>}
      </div>
    </main>
    {data && <ProgramAssistant key={session?.user?.id} token={session?.access_token} onOpenSupport={() => setSection('soporte')} />}
    </div>
  )
}
