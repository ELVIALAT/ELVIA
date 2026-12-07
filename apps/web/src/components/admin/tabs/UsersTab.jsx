import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  ArrowClockwise,
  CalendarCheck,
  CheckCircle,
  CircleNotch,
  ClockCounterClockwise,
  Cpu,
  Crown,
  DownloadSimple,
  FileCsv,
  FileText,
  Fingerprint,
  Funnel,
  Gear,
  GlobeSimple,
  IdentificationCard,
  MagnifyingGlass,
  Robot,
  ShieldCheck,
  Timer,
  UserFocus,
  UsersThree,
  X,
} from '@phosphor-icons/react'
import Badge from '../shared/Badge'
import AdminSkeleton from '../shared/AdminSkeleton'
import { hasStaffPermission } from '../../../features/staff/permissions'
import { toast } from 'react-hot-toast'

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
const PER_PAGE = 20

const ALL_EXPORT_COLUMNS = [
  { key: 'nombre', label: 'Nombre', superAdminOnly: false },
  { key: 'email', label: 'Correo electrónico', superAdminOnly: true },
  { key: 'empresa', label: 'Empresa', superAdminOnly: false },
  { key: 'area', label: 'Área', superAdminOnly: false },
  { key: 'pais', label: 'País', superAdminOnly: false },
  { key: 'idioma', label: 'Idioma', superAdminOnly: false },
  { key: 'rol', label: 'Rol', superAdminOnly: false },
  { key: 'estado', label: 'Estado', superAdminOnly: false },
  { key: 'uso_ia', label: 'Uso IA', superAdminOnly: false },
  { key: 'tiempo_plataforma', label: 'Tiempo en plataforma', superAdminOnly: false },
  { key: 'recolocado', label: 'Recolocado', superAdminOnly: false },
  { key: 'creado', label: 'Fecha de alta', superAdminOnly: false },
]

function formatActiveMinutes(mins) {
  const total = Math.max(0, Number(mins) || 0)
  if (total === 0) return '0 min'
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function defaultFmtDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
}

const UserRow = ({ u, onEdit, onView, fmtDate, canEdit, isLight }) => {
  const nombre = [u.nombre1, u.nombre2, u.apellido1, u.apellido2].filter(Boolean).join(' ') || '—'
  const inicial = (u.nombre1 || u.email_principal || '?')[0]?.toUpperCase() || '?'

  const PLAN_THEMES = {
    trimestral: 'purple',
    mensual: 'blue',
    semanal: 'green',
    free: 'gray',
  }

  return (
    <tr className={`border-b transition-colors group ${isLight ? 'border-slate-200 hover:bg-slate-50' : 'border-slate-800/50 hover:bg-slate-800/40'}`}>
      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
            <span className="text-indigo-400 font-black text-xs">{inicial}</span>
          </div>
          <div className="min-w-0">
            <p className={`text-sm font-bold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>{nombre}</p>
            <p className="text-[11px] text-slate-400 truncate">{u.email_principal || 'Sin correo'}</p>
          </div>
        </div>
      </td>
      <td className="px-5 py-4">
        <p className={`text-xs font-semibold truncate max-w-[160px] ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
          {u.companies?.name || 'B2C / Independiente'}
        </p>
        <p className="text-[11px] text-slate-400 truncate">{u.area || '—'}</p>
      </td>
      <td className="px-5 py-4">
        <div className="flex items-center gap-1.5">
          <GlobeSimple size={14} className="text-slate-500 shrink-0" />
          <span className={`text-xs font-semibold uppercase ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
            {u.pais || '—'}
          </span>
          {u.preferred_locale && (
            <span className="rounded-md bg-slate-800/70 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-300">
              {u.preferred_locale}
            </span>
          )}
        </div>
      </td>
      <td className="px-5 py-4">
        <Badge color={PLAN_THEMES[u.plan] || 'gray'}>{u.plan || 'free'}</Badge>
      </td>
      <td className="px-5 py-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold text-indigo-400 tabular-nums">
            {u.usage_count ?? 0} usos
          </span>
          <div className="bg-slate-800 rounded-full h-1.5 w-20 overflow-hidden">
            <div
              className="bg-gradient-to-r from-indigo-600 to-violet-600 h-full rounded-full"
              style={{ width: `${Math.min(100, ((u.usage_count || 0) / 10) * 100)}%` }}
            />
          </div>
        </div>
      </td>
      <td className="px-5 py-4">
        <div className="flex flex-col gap-0.5 whitespace-nowrap">
          <span className={`text-xs font-bold tabular-nums ${isLight ? 'text-slate-900' : 'text-white'}`}>
            {formatActiveMinutes(u.active_minutes_total)}
          </span>
          <span className="text-[10px] text-slate-400">
            {u.days_in_platform ?? 0}d desde alta
          </span>
        </div>
      </td>
      <td className="px-5 py-4 whitespace-nowrap">
        {u.is_placed ? (
          <Badge color="green">Recolocado</Badge>
        ) : u.role === 'company_admin' ? (
          <Badge color="blue">Empresa HR</Badge>
        ) : (
          <Badge color="gray">En transición</Badge>
        )}
      </td>
      <td className="px-5 py-4">
        <div className={`flex items-center gap-1.5 ${u.suspended ? 'text-rose-400' : 'text-emerald-400'}`}>
          <div className={`w-1.5 h-1.5 rounded-full ${u.suspended ? 'bg-rose-400' : 'bg-emerald-400'}`} />
          <span className="text-xs font-bold">{u.suspended ? 'Bloqueado' : 'Activo'}</span>
        </div>
      </td>
      <td className="px-5 py-4 text-xs font-medium text-slate-400 whitespace-nowrap">{fmtDate(u.created_at)}</td>
      <td className="px-5 py-4">
        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => onEdit(u)}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
              title="Ajustes rápidos"
            >
              <Gear size={16} weight="duotone" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onView(u)}
            className="px-3 py-1.5 text-[11px] font-bold bg-indigo-600/15 text-indigo-300 border border-indigo-500/30 rounded-xl hover:bg-indigo-600 hover:text-white transition-all cursor-pointer"
          >
            Detalle
          </button>
        </div>
      </td>
    </tr>
  )
}

const UsersTab = ({
  users: propUsers,
  onRefresh,
  fmtDate = defaultFmtDate,
  db,
  API_URL = DEFAULT_API_URL,
  theme = 'dark',
  role = 'super_admin',
  refreshSignal = 0,
  onRefreshingChange,
}) => {
  const isLight = theme === 'light'
  const canManageUsers = hasStaffPermission(role, 'users:manage')
  const isSuperAdmin = role === 'super_admin'
  const hasApiSession = Boolean(db?.auth?.getSession)

  const [rows, setRows] = useState(Array.isArray(propUsers) ? propUsers : [])
  const [total, setTotal] = useState(Array.isArray(propUsers) ? propUsers.length : 0)
  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(hasApiSession)
  const [page, setPage] = useState(0)

  // Multi-criteria filters
  const [search, setSearch] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [area, setArea] = useState('')
  const [pais, setPais] = useState('')
  const [locale, setLocale] = useState('')
  const [roleFilter, setRoleFilter] = useState('user')
  const [status, setStatus] = useState('')

  // Modals
  const [editUser, setEditUser] = useState(null)
  const [viewUser, setViewUser] = useState(null)
  const [showCsvModal, setShowCsvModal] = useState(false)
  const [exportingCsv, setExportingCsv] = useState(false)
  const [selectedColumns, setSelectedColumns] = useState(() =>
    ALL_EXPORT_COLUMNS.filter((c) => !c.superAdminOnly || isSuperAdmin).map((c) => c.key)
  )

  const prevRefreshSignal = useRef(refreshSignal)

  const getToken = useCallback(async () => {
    if (!db?.auth?.getSession) return ''
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const buildFilterParams = useCallback(
    (extra = {}) => {
      const params = new URLSearchParams()
      if (companyId) params.set('company_id', companyId)
      if (area.trim()) params.set('area', area.trim())
      if (pais.trim()) params.set('pais', pais.trim())
      if (locale) params.set('locale', locale)
      if (roleFilter) params.set('role', roleFilter)
      if (status) params.set('status', status)
      if (search.trim()) params.set('search', search.trim())
      for (const [k, v] of Object.entries(extra)) {
        if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
      }
      return params
    },
    [companyId, area, pais, locale, roleFilter, status, search]
  )

  useEffect(() => {
    setSelectedColumns((prev) =>
      isSuperAdmin ? prev : prev.filter((col) => col !== 'email')
    )
  }, [isSuperAdmin])

  useEffect(() => {
    if (!hasApiSession) return undefined
    const controller = new AbortController()
    async function loadCompanies() {
      try {
        const token = await getToken()
        const res = await fetch(`${API_URL}/api/admin/companies`, {
          cache: 'no-store',
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) return
        const json = await res.json().catch(() => null)
        const list = Array.isArray(json) ? json : (json?.companies || [])
        setCompanies(list)
      } catch {
        // silent
      }
    }
    loadCompanies()
    return () => controller.abort()
  }, [hasApiSession, API_URL, getToken, refreshSignal])

  const fetchUsers = useCallback(
    async (signal) => {
      if (!hasApiSession) {
        const baseList = Array.isArray(propUsers) ? propUsers : []
        const q = search.trim().toLowerCase()
        const filtered = baseList.filter((u) => {
          if (companyId && u.company_id !== companyId) return false
          if (area.trim() && !(u.area || '').toLowerCase().includes(area.trim().toLowerCase())) return false
          if (pais.trim() && (u.pais || '').toLowerCase() !== pais.trim().toLowerCase()) return false
          if (locale && u.preferred_locale !== locale) return false
          if (roleFilter && roleFilter !== 'all' && u.role !== roleFilter) return false
          if (status === 'active' && u.suspended) return false
          if (status === 'suspended' && !u.suspended) return false
          if (q) {
            const fullName = [u.nombre1, u.nombre2, u.apellido1, u.apellido2].filter(Boolean).join(' ').toLowerCase()
            if (!fullName.includes(q) && !(u.email_principal || '').toLowerCase().includes(q)) return false
          }
          return true
        })
        setTotal(filtered.length)
        setRows(filtered.slice(page * PER_PAGE, (page + 1) * PER_PAGE))
        setLoading(false)
        return true
      }

      setLoading(true)
      onRefreshingChange?.(true)
      try {
        const token = await getToken()
        const params = buildFilterParams({ limit: PER_PAGE, offset: page * PER_PAGE })
        const res = await fetch(`${API_URL}/api/admin/users?${params.toString()}`, {
          cache: 'no-store',
          signal,
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) throw new Error('Error consultando usuarios')
        const json = await res.json().catch(() => ({}))
        setRows(Array.isArray(json?.users) ? json.users : [])
        setTotal(Number(json?.total ?? (json?.users?.length || 0)))
        return true
      } catch (err) {
        if (err?.name !== 'AbortError') {
          toast.error('No se pudo consultar el directorio de usuarios')
        }
        return false
      } finally {
        setLoading(false)
        onRefreshingChange?.(false)
      }
    },
    [hasApiSession, propUsers, search, companyId, area, pais, locale, roleFilter, status, page, getToken, buildFilterParams, API_URL, onRefreshingChange]
  )

  useEffect(() => {
    const controller = new AbortController()
    fetchUsers(controller.signal)
    return () => controller.abort()
  }, [fetchUsers])

  useEffect(() => {
    if (refreshSignal === prevRefreshSignal.current) return
    prevRefreshSignal.current = refreshSignal
    fetchUsers()
  }, [refreshSignal, fetchUsers])

  const handleManualSync = async () => {
    const ok = await fetchUsers()
    if (onRefresh) await onRefresh()
    if (ok) toast.success('Directorio sincronizado', { id: 'sync-users' })
  }

  const clearFilters = () => {
    setSearch('')
    setCompanyId('')
    setArea('')
    setPais('')
    setLocale('')
    setRoleFilter('user')
    setStatus('')
    setPage(0)
  }

  const hasActiveFilters = Boolean(search || companyId || area || pais || locale || (roleFilter && roleFilter !== 'user') || status)

  const availableExportCols = ALL_EXPORT_COLUMNS.filter((c) => !c.superAdminOnly || isSuperAdmin)

  const toggleExportCol = (key) => {
    setSelectedColumns((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    )
  }

  const handleDownloadCsv = async () => {
    const safeCols = selectedColumns.filter((k) => availableExportCols.some((c) => c.key === k))
    if (safeCols.length === 0) {
      toast.error('Selecciona al menos una columna para exportar')
      return
    }
    setExportingCsv(true)
    try {
      const token = await getToken()
      const params = buildFilterParams({ columns: safeCols.join(',') })
      const res = await fetch(`${API_URL}/api/admin/users/export?${params.toString()}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        throw new Error(errJson?.error || 'No se pudo exportar el reporte CSV')
      }
      const isTruncated = res.headers?.get?.('X-Export-Truncated') === 'true'
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'elvia-usuarios-reporte.csv'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      toast.success(
        isTruncated
          ? 'Reporte CSV descargado (primeros 2,000 registros; afina los filtros para lotes mayores)'
          : 'Reporte CSV descargado'
      )
      setShowCsvModal(false)
    } catch (err) {
      toast.error(err?.message || 'Error generando el reporte CSV')
    } finally {
      setExportingCsv(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE))
  const startItem = total === 0 ? 0 : page * PER_PAGE + 1
  const endItem = Math.min(total, (page + 1) * PER_PAGE)

  const cardBg = isLight ? 'bg-white border-slate-200' : 'bg-[#111827] border-slate-800'
  const inputCls = isLight
    ? 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40'
    : 'w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40'
  const labelCls = `block text-[10px] font-black uppercase tracking-widest mb-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`

  if (loading && rows.length === 0) return <AdminSkeleton type="table" />

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl mx-auto">
      {/* Header */}
      <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-7 rounded-3xl border shadow-xl ${cardBg}`}>
        <div>
          <h2 className={`text-2xl font-black uppercase tracking-tight flex items-center gap-3 ${isLight ? 'text-slate-900' : 'text-white'}`}>
            <UserFocus size={28} className="text-indigo-400" weight="duotone" />
            Directorio de Participantes
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Participantes activos en transición (excluye RR. HH. y staff interno) · Exportación CSV auditada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-900/20 transition-colors cursor-pointer"
          >
            <FileCsv size={18} weight="duotone" />
            Configurar Reporte CSV
          </button>

          <button
            type="button"
            onClick={handleManualSync}
            disabled={loading}
            className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
              isLight
                ? 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <ArrowClockwise size={16} weight="bold" className={loading ? 'animate-spin' : ''} />
            Refrescar
          </button>
        </div>
      </div>

      {/* Multi-criteria Filters */}
      <section aria-label="Filtros multicriterio" className={`rounded-3xl border p-6 shadow-lg space-y-4 ${cardBg}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-indigo-400">
            <Funnel size={15} weight="duotone" />
            <span>Filtros de búsqueda ({total} encontrados)</span>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-indigo-400 hover:underline cursor-pointer"
            >
              Limpiar filtros
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block">
            <span className={labelCls}>Buscar</span>
            <div className="relative">
              <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(0)
                }}
                placeholder="Nombre o correo..."
                className={`${inputCls} pl-8`}
              />
            </div>
          </label>

          <label className="block">
            <span className={labelCls}>Empresa</span>
            <select
              value={companyId}
              onChange={(e) => {
                setCompanyId(e.target.value)
                setPage(0)
              }}
              className={inputCls}
            >
              <option value="">Todas las empresas</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>Área</span>
            <input
              type="text"
              value={area}
              onChange={(e) => {
                setArea(e.target.value)
                setPage(0)
              }}
              placeholder="Ej: Finanzas"
              className={inputCls}
            />
          </label>

          <label className="block">
            <span className={labelCls}>País</span>
            <input
              type="text"
              value={pais}
              onChange={(e) => {
                setPais(e.target.value)
                setPage(0)
              }}
              placeholder="Ej: MX"
              className={inputCls}
            />
          </label>

          <label className="block">
            <span className={labelCls}>Idioma</span>
            <select
              value={locale}
              onChange={(e) => {
                setLocale(e.target.value)
                setPage(0)
              }}
              className={inputCls}
            >
              <option value="">Todos los idiomas</option>
              <option value="es">Español (es)</option>
              <option value="en">Inglés (en)</option>
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>Rol</span>
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value)
                setPage(0)
              }}
              className={inputCls}
            >
              <option value="user">Solo Participantes</option>
              <option value="company_admin">Admin Empresa (RR. HH.)</option>
              <option value="all">Todos los perfiles</option>
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>Estado</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(0)
              }}
              className={inputCls}
            >
              <option value="">Todos los estados</option>
              <option value="active">Activo</option>
              <option value="suspended">Bloqueado</option>
            </select>
          </label>
        </div>
      </section>

      {/* Users Table */}
      <div className={`rounded-3xl border shadow-2xl overflow-hidden relative ${cardBg}`}>
        {loading && (
          <div className="absolute inset-0 bg-slate-950/25 backdrop-blur-[1px] z-10 flex items-center justify-center">
            <div className="bg-slate-900 border border-indigo-500/30 px-5 py-2.5 rounded-2xl flex items-center gap-2.5">
              <CircleNotch size={18} className="text-indigo-400 animate-spin" />
              <span className="text-xs font-bold text-indigo-300">Cargando directorio…</span>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className={isLight ? 'bg-slate-100 border-b border-slate-200' : 'bg-slate-900/60 border-b border-slate-800'}>
              <tr>
                {['Candidato', 'Empresa / Área', 'País / Idioma', 'Suscripción', 'Inteligencia', 'Tiempo activo', 'Empleabilidad', 'Estado', 'Registro', 'Gestión'].map((h) => (
                  <th key={h} className="px-5 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-16 text-center text-slate-400 text-xs font-bold uppercase tracking-widest">
                    No se encontraron usuarios con los criterios seleccionados
                  </td>
                </tr>
              ) : (
                rows.map((u) => (
                  <UserRow
                    key={u.id}
                    u={u}
                    onEdit={setEditUser}
                    onView={setViewUser}
                    fmtDate={fmtDate}
                    canEdit={canManageUsers && isSuperAdmin}
                    isLight={isLight}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Server-side Pagination */}
        <div className={`flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-t ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-900/30'}`}>
          <span className="text-xs font-semibold text-slate-400">
            Mostrando {startItem}–{endItem} de {total} encontrados
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0 || loading}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded-xl border border-slate-700 px-3.5 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              Anterior
            </button>
            <span className="text-xs font-bold text-slate-400 px-2 tabular-nums">
              Página {page + 1} de {totalPages}
            </span>
            <button
              type="button"
              disabled={(page + 1) * PER_PAGE >= total || loading}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-xl border border-slate-700 px-3.5 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

      {/* CSV Report Builder Modal */}
      {showCsvModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="csv-report-builder-title"
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
          onClick={() => setShowCsvModal(false)}
        >
          <div
            className="bg-[#0B0F1A] border border-slate-800 rounded-3xl p-8 w-full max-w-lg shadow-2xl space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  <FileCsv size={22} weight="duotone" />
                </div>
                <div>
                  <h3 id="csv-report-builder-title" className="text-lg font-black text-white uppercase tracking-tight">
                    Constructor de Reporte CSV
                  </h3>
                  <p className="text-xs text-slate-400">
                    Elige las columnas a incluir. Se aplicarán los filtros actuales ({total} registros).
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar modal CSV"
                onClick={() => setShowCsvModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {availableExportCols.map((col) => {
                const checked = selectedColumns.includes(col.key)
                return (
                  <label
                    key={col.key}
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold cursor-pointer select-none transition-colors ${
                      checked
                        ? 'border-indigo-500/50 bg-indigo-500/10 text-white'
                        : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleExportCol(col.key)}
                      className="h-4 w-4 accent-indigo-500 cursor-pointer"
                    />
                    <span>{col.label}</span>
                  </label>
                )
              })}
            </div>

            {!isSuperAdmin && (
              <p className="text-[11px] text-slate-400 rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2.5">
                Por política de minimización PII, la exportación de correos electrónicos está reservada exclusivamente a Super Admin.
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={exportingCsv || selectedColumns.length === 0}
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 text-xs font-black uppercase tracking-wider disabled:opacity-50 cursor-pointer"
              >
                {exportingCsv ? <CircleNotch size={16} className="animate-spin" /> : <DownloadSimple size={16} weight="bold" />}
                {exportingCsv ? 'Exportando…' : 'Descargar CSV'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail & Edit Modals */}
      {viewUser && (
        <ViewUserDetailModal
          user={viewUser}
          onClose={() => setViewUser(null)}
          fmtDate={fmtDate}
          db={db}
        />
      )}
      {editUser && canManageUsers && isSuperAdmin && (
        <EditUserModal
          user={editUser}
          onClose={() => setEditUser(null)}
          onSave={async (id, updates) => {
            if (!db?.from) {
              toast.error('Cliente de datos no disponible')
              return
            }
            const { error } = await db.from('profiles').update(updates).eq('id', id)
            if (error) {
              toast.error('Error al actualizar: ' + error.message)
            } else {
              toast.success('Perfil actualizado')
              fetchUsers()
              setEditUser(null)
            }
          }}
        />
      )}
    </div>
  )
}

// ─── SUB-COMPONENTS ──────────────────────────────────────────────────────────

const ViewUserDetailModal = ({ user, onClose, fmtDate, db }) => {
  const [stats, setStats] = useState({ cvs: 0, matches: 0, loading: true })
  const nombre = [user.nombre1, user.nombre2, user.apellido1, user.apellido2].filter(Boolean).join(' ') || 'Sin nombre'

  const expiresAt = user.plan_expires_at ? new Date(user.plan_expires_at) : null
  const daysRemaining = expiresAt ? Math.ceil((expiresAt - new Date()) / (1000 * 60 * 60 * 24)) : null
  const isExpiringSoon = daysRemaining !== null && daysRemaining <= 7 && daysRemaining > 0

  useEffect(() => {
    const fetchStats = async () => {
      if (!db?.from) {
        setStats({ cvs: 0, matches: 0, loading: false })
        return
      }
      try {
        const [cvRes, matchRes] = await Promise.all([
          db.from('cv_results').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
          db.from('job_checks').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        ])
        setStats({
          cvs: cvRes.count || 0,
          matches: matchRes.count || 0,
          loading: false,
        })
      } catch {
        setStats((s) => ({ ...s, loading: false }))
      }
    }
    fetchStats()
  }, [user.id, db])

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[100] flex items-center justify-center p-6 animate-fade-in" onClick={onClose}>
      <div className="bg-[#0B0F1A] border border-slate-800 rounded-[2.5rem] p-10 w-full max-w-3xl shadow-2xl relative overflow-hidden max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center">
              <IdentificationCard size={28} weight="duotone" />
            </div>
            <div>
              <h3 className="text-xl font-black text-white uppercase tracking-tight">Análisis Avanzado de Perfil</h3>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">ID: {user.id}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-3 bg-slate-800/40 hover:bg-slate-800 rounded-2xl transition-all cursor-pointer">
            <X size={20} className="text-slate-400" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <DetailItem label="Nombre Completo" value={nombre} />
            <DetailItem label="Correo Principal" value={user.email_principal || '—'} />
            <DetailItem label="Empresa / Área" value={`${user.companies?.name || 'B2C'} · ${user.area || '—'}`} />
            <DetailItem label="País / Idioma" value={`${user.pais || 'No especificado'} · ${user.preferred_locale || 'es'}`} />

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800/60">
              <UsageCard label="CVs Generados" value={stats.loading ? '...' : stats.cvs} icon={FileText} color="indigo" />
              <UsageCard label="Matches" value={stats.loading ? '...' : stats.matches} icon={Robot} color="violet" />
              <UsageCard label="Total Acciones" value={user.usage_count || 0} icon={Fingerprint} color="blue" />
              <UsageCard label="Tiempo en plataforma" value={formatActiveMinutes(user.active_minutes_total)} icon={Timer} color="emerald" />
              <UsageCard label="Última actividad" value={user.last_active_at ? fmtDate(user.last_active_at) : 'Sin registro'} icon={ClockCounterClockwise} color="indigo" smaller />
              <UsageCard label="Registro" value={fmtDate(user.created_at)} icon={CalendarCheck} color="violet" smaller />
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-6 space-y-4">
              <div className="flex justify-between items-center">
                <DetailItem label="Plan Actual" value={user.plan?.toUpperCase() || 'FREE'} isBadge color={user.plan === 'trimestral' ? 'purple' : user.plan === 'mensual' ? 'blue' : 'gray'} />
                <span className={`text-xs font-black uppercase px-3 py-1 rounded-xl border ${user.suspended ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'}`}>
                  {user.suspended ? 'SUSPENDIDO' : 'ACTIVO'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-800">
                <DetailItem label="Registro" value={fmtDate(user.created_at)} />
                <DetailItem label="Caducidad" value={user.plan_expires_at ? fmtDate(user.plan_expires_at) : 'Sin límite'} />
                <DetailItem
                  label="Empleabilidad"
                  value={user.is_placed ? 'Recolocado' : 'En transición'}
                  isBadge
                  color={user.is_placed ? 'green' : 'gray'}
                />
                <DetailItem
                  label="Días desde alta"
                  value={`${user.days_in_platform ?? 0} días`}
                />
              </div>
              {daysRemaining !== null && (
                <div className={`p-3 rounded-2xl border flex items-center justify-between ${isExpiringSoon ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'}`}>
                  <div className="flex items-center gap-2">
                    <CalendarCheck size={18} weight="duotone" />
                    <span className="text-xs font-bold">Días Restantes</span>
                  </div>
                  <span className="text-lg font-black">{daysRemaining}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-800/60 flex justify-end">
          <button type="button" onClick={onClose} className="px-6 py-3 bg-indigo-600 text-white rounded-2xl text-xs font-black uppercase tracking-wider hover:bg-indigo-500 flex items-center gap-2 cursor-pointer">
            <CheckCircle size={16} weight="bold" /> Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}

const UsageCard = ({ label, value, icon: Icon, color, smaller }) => (
  <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
    <div className={`p-2 w-fit rounded-xl mb-2 bg-${color}-500/10 text-${color}-400`}>
      <Icon size={16} weight="duotone" />
    </div>
    <p className="text-[10px] font-bold text-slate-400 uppercase">{label}</p>
    <p className={`${smaller ? 'text-xs' : 'text-lg'} font-black text-white truncate`}>{value}</p>
  </div>
)

const DetailItem = ({ label, value, isBadge, color }) => (
  <div>
    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{label}</p>
    {isBadge ? <Badge color={color}>{value}</Badge> : <p className="text-sm font-bold text-white">{value}</p>}
  </div>
)

const EditUserModal = ({ user, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    plan: user.plan || 'free',
    role: user.role === 'usuario' ? 'user' : (user.role || 'user'),
    suspended: !!user.suspended,
  })
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    await onSave(user.id, formData)
    setLoading(false)
  }

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[100] flex items-center justify-center p-6" onClick={onClose}>
      <div className="bg-[#0B0F1A] border border-slate-800 rounded-3xl p-8 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Gear size={22} weight="duotone" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-black text-white uppercase">Acciones Administrador</h3>
            <p className="text-xs text-slate-400 truncate">{user.email_principal}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="block space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Plan de Suscripción</span>
            <select
              value={formData.plan}
              onChange={(e) => setFormData({ ...formData, plan: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white font-bold"
            >
              <option value="free">FREE ACCESS</option>
              <option value="semanal">PLAN SEMANAL</option>
              <option value="mensual">PLAN MENSUAL</option>
              <option value="trimestral">PLAN TRIMESTRAL</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Rol</span>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white font-bold"
            >
              <option value="user">USUARIO ESTÁNDAR</option>
              <option value="super_admin">ADMIN MAESTRO</option>
              <option value="company_admin">ADMIN EMPRESA</option>
            </select>
          </label>

          <div className="flex items-center justify-between p-4 bg-slate-900/50 rounded-2xl border border-slate-800">
            <div>
              <span className="block text-xs font-bold text-slate-300">Suspensión</span>
              <span className="text-[11px] text-slate-500">Congelar acceso</span>
            </div>
            <button
              type="button"
              onClick={() => setFormData({ ...formData, suspended: !formData.suspended })}
              className={`w-12 h-6 rounded-full transition-all relative cursor-pointer ${formData.suspended ? 'bg-rose-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${formData.suspended ? 'left-7' : 'left-1'}`} />
            </button>
          </div>

          <div className="pt-2 flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-3 rounded-xl border border-slate-800 text-slate-400 text-xs font-bold hover:text-white cursor-pointer">
              Cancelar
            </button>
            <button type="submit" disabled={loading} className="flex-1 py-3 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase hover:bg-indigo-500 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer">
              {loading ? <CircleNotch size={16} className="animate-spin" /> : <ShieldCheck size={16} weight="bold" />}
              {loading ? 'Guardando' : 'Actualizar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default UsersTab
