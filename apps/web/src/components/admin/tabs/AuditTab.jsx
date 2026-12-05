import React, { useCallback, useEffect, useState } from 'react'
import {
  ArrowClockwise,
  ArrowDown,
  CircleNotch,
  ClipboardText,
  ClockCounterClockwise,
  DownloadSimple,
  Pulse,
  ShieldWarning,
  WarningOctagon,
  X,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import SectionHeading from '../shared/SectionHeading'
import AdminSkeleton from '../shared/AdminSkeleton'
import KpiCard from '../shared/KpiCard'
import { STAFF_ROLES, STAFF_ROLE_LABELS } from '../../../features/staff/permissions'

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
const LIMIT = 50

const CATEGORIES = [
  { value: '', label: 'Todas las categorías' },
  { value: 'auth', label: 'Autenticación' },
  { value: 'team', label: 'Equipo Interno' },
  { value: 'tenant', label: 'Tenants B2B' },
  { value: 'license', label: 'Licencias' },
  { value: 'support', label: 'Soporte B2B' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'config', label: 'Configuración' },
  { value: 'export', label: 'Exportaciones' },
  { value: 'finance', label: 'Finanzas' },
  { value: 'security', label: 'Seguridad' },
]

const SEVERITIES = [
  { value: '', label: 'Todas las severidades' },
  { value: 'info', label: 'Info' },
  { value: 'warning', label: 'Warning' },
  { value: 'critical', label: 'Critical' },
]

const SEVERITY_BADGE = {
  info: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
  warning: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  critical: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
}

const fmtDateTime = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return (
    d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: '2-digit' }) +
    ' ' +
    d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
  )
}

const AuditTab = ({
  db,
  API_URL = DEFAULT_API_URL,
  theme = 'dark',
  refreshSignal = 0,
}) => {
  const isLight = theme === 'light'
  const [logs, setLogs] = useState([])
  const [summary24h, setSummary24h] = useState({ total24h: 0, critical24h: 0, denied24h: 0 })
  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [selectedLog, setSelectedLog] = useState(null)

  const [filterCategory, setFilterCategory] = useState('')
  const [filterSeverity, setFilterSeverity] = useState('')
  const [filterCompany, setFilterCompany] = useState('')
  const [filterRole, setFilterRole] = useState('')

  const getToken = useCallback(async () => {
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const buildQueryParams = useCallback(
    (extra = {}) => {
      const params = new URLSearchParams()
      if (filterCategory) params.set('category', filterCategory)
      if (filterSeverity) params.set('severity', filterSeverity)
      if (filterCompany) params.set('company_id', filterCompany)
      if (filterRole) params.set('actor_role', filterRole)
      for (const [k, v] of Object.entries(extra)) {
        if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
      }
      return params
    },
    [filterCategory, filterSeverity, filterCompany, filterRole]
  )

  const fetchCompanies = useCallback(async () => {
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/companies`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      setCompanies(json.companies || [])
    } catch {
      /* silent */
    }
  }, [API_URL, getToken])

  const fetchLogs = useCallback(
    async (off = 0, reset = false) => {
      setLoading(true)
      try {
        const token = await getToken()
        const params = buildQueryParams({ limit: LIMIT, offset: off })
        const res = await fetch(`${API_URL}/api/admin/audit-log?${params}`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        })
        const json = await res.json()
        const newLogs = json.logs || []
        setLogs((prev) => (reset ? newLogs : [...prev, ...newLogs]))
        if (json.summary24h) {
          setSummary24h({
            total24h: Number(json.summary24h.total24h || 0),
            critical24h: Number(json.summary24h.critical24h || 0),
            denied24h: Number(json.summary24h.denied24h || 0),
          })
        }
        setHasMore(newLogs.length === LIMIT)
        setOffset(off + newLogs.length)
      } catch {
        if (reset) setLogs([])
      } finally {
        setLoading(false)
      }
    },
    [API_URL, getToken, buildQueryParams]
  )

  useEffect(() => {
    fetchCompanies()
  }, [fetchCompanies])

  useEffect(() => {
    setOffset(0)
    fetchLogs(0, true)
  }, [fetchLogs, refreshSignal])

  const handleExportCsv = async () => {
    setExporting(true)
    try {
      const token = await getToken()
      const params = buildQueryParams()
      const res = await fetch(`${API_URL}/api/admin/audit-log/export?${params}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('No se pudo exportar el registro de auditoría')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'elvia-audit-log.csv'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success('Audit log exportado a CSV')
    } catch (err) {
      toast.error(err?.message || 'Error exportando CSV')
    } finally {
      setExporting(false)
    }
  }

  const clearFilters = () => {
    setFilterCategory('')
    setFilterSeverity('')
    setFilterCompany('')
    setFilterRole('')
  }

  const hasActiveFilters = Boolean(filterCategory || filterSeverity || filterCompany || filterRole)

  const cardSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900 shadow-sm'
    : 'bg-[#111827] border-slate-800 text-slate-100 shadow-2xl'
  const controlCls = isLight
    ? 'bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer'
    : 'bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer'
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400'
  const borderLine = isLight ? 'divide-slate-200' : 'divide-slate-800/60'

  if (loading && logs.length === 0) return <AdminSkeleton type="table" />

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl">
      <SectionHeading
        title="Audit Log SOC 2"
        subtitle="Registro inmutable de gobernanza, accesos y operaciones internas"
        icon={ClockCounterClockwise}
      >
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={exporting}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
        >
          {exporting ? <CircleNotch size={16} className="animate-spin" /> : <DownloadSimple size={16} weight="bold" />}
          Exportar CSV
        </button>
        <button
          type="button"
          onClick={() => {
            setOffset(0)
            fetchLogs(0, true)
          }}
          className={`px-4 py-2.5 rounded-xl border text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
          }`}
        >
          <ArrowClockwise size={16} weight="bold" className={loading ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </SectionHeading>

      {/* 24h KPI Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard
          label="Eventos 24h"
          value={summary24h.total24h}
          sub="Últimas 24 horas"
          icon={Pulse}
          color="blue"
        />
        <KpiCard
          label="Alertas Críticas"
          value={summary24h.critical24h}
          sub="Severidad crítica (24h)"
          icon={WarningOctagon}
          color="rose"
        />
        <KpiCard
          label="Accesos Denegados"
          value={summary24h.denied24h}
          sub="Intentos RBAC bloqueados (24h)"
          icon={ShieldWarning}
          color="amber"
        />
      </div>

      {/* Filter Bar */}
      <div className={`rounded-2xl border p-4 flex flex-wrap items-end gap-3 ${cardSurface}`}>
        <label className="grid gap-1 text-[10px] font-black uppercase tracking-widest">
          <span className={mutedText}>Categoría</span>
          <select
            aria-label="Categoría"
            value={filterCategory}
            onChange={(e) => {
              setFilterCategory(e.target.value)
              setOffset(0)
            }}
            className={controlCls}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1 text-[10px] font-black uppercase tracking-widest">
          <span className={mutedText}>Severidad</span>
          <select
            aria-label="Severidad"
            value={filterSeverity}
            onChange={(e) => {
              setFilterSeverity(e.target.value)
              setOffset(0)
            }}
            className={controlCls}
          >
            {SEVERITIES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1 text-[10px] font-black uppercase tracking-widest">
          <span className={mutedText}>Empresa</span>
          <select
            aria-label="Empresa"
            value={filterCompany}
            onChange={(e) => {
              setFilterCompany(e.target.value)
              setOffset(0)
            }}
            className={controlCls}
          >
            <option value="">Todas las empresas</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1 text-[10px] font-black uppercase tracking-widest">
          <span className={mutedText}>Rol</span>
          <select
            aria-label="Rol"
            value={filterRole}
            onChange={(e) => {
              setFilterRole(e.target.value)
              setOffset(0)
            }}
            className={controlCls}
          >
            <option value="">Todos los roles</option>
            {STAFF_ROLES.map((r) => (
              <option key={r} value={r}>
                {STAFF_ROLE_LABELS[r] || r}
              </option>
            ))}
          </select>
        </label>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="px-3.5 py-2.5 rounded-xl border border-slate-700 text-slate-400 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <X size={12} weight="bold" /> Limpiar
          </button>
        )}

        <p className={`ml-auto text-[10px] font-black uppercase tracking-widest self-center ${mutedText}`}>
          {logs.length} eventos cargados
        </p>
      </div>

      {/* Table */}
      <div className={`rounded-3xl border overflow-hidden relative ${cardSurface}`}>
        {loading && logs.length > 0 && (
          <div className="absolute inset-0 bg-slate-950/30 backdrop-blur-[1px] z-10 flex items-center justify-center">
            <div className="bg-indigo-600/10 border border-indigo-500/30 px-6 py-3 rounded-2xl flex items-center gap-3">
              <CircleNotch size={18} className="text-indigo-500 animate-spin" />
              <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Cargando...</span>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className={isLight ? 'bg-slate-50 border-b border-slate-200' : 'bg-slate-900/50 border-b border-slate-800'}>
              <tr className={`text-[10px] uppercase font-black tracking-widest ${mutedText}`}>
                <th className="px-6 py-4">Fecha</th>
                <th className="px-6 py-4">Categoría</th>
                <th className="px-6 py-4">Severidad</th>
                <th className="px-6 py-4">Acción</th>
                <th className="px-6 py-4">Actor</th>
                <th className="px-6 py-4">Empresa</th>
                <th className="px-6 py-4">HTTP</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${borderLine}`}>
              {logs.length === 0 && !loading ? (
                <tr>
                  <td colSpan={7} className="px-8 py-20 text-center">
                    <ClipboardText size={32} className="text-slate-600 mx-auto mb-3" weight="duotone" />
                    <p className={`text-xs font-black uppercase tracking-widest ${mutedText}`}>
                      Sin eventos en el registro de auditoría
                    </p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className={`cursor-pointer transition-colors ${
                      isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-6 py-4 text-xs whitespace-nowrap font-medium">
                      {fmtDateTime(log.created_at)}
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-800/40 border border-slate-700/40 text-[10px] font-bold uppercase tracking-wider">
                        {log.category || 'general'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest ${
                          SEVERITY_BADGE[log.severity] || SEVERITY_BADGE.info
                        }`}
                      >
                        {log.severity || 'info'}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs font-semibold">
                      {log.action}
                    </td>
                    <td className="px-6 py-4 text-xs">
                      {STAFF_ROLE_LABELS[log.actor_role] || log.actor_role || '—'}
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold">
                      {log.companies?.name || log.companies?.slug || 'Plataforma'}
                    </td>
                    <td className="px-6 py-4 text-xs font-mono">
                      {log.http_method ? `${log.http_method} ${log.status_code ?? ''}` : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {hasMore && (
          <div className="px-8 py-5 border-t border-slate-800/50 flex justify-center">
            <button
              type="button"
              onClick={() => fetchLogs(offset)}
              disabled={loading}
              className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-40 flex items-center gap-2 cursor-pointer"
            >
              {loading ? <CircleNotch size={14} className="animate-spin" /> : <ArrowDown size={14} weight="bold" />}
              Cargar más
            </button>
          </div>
        )}
      </div>

      {/* Inspection Drawer / Modal */}
      {selectedLog && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[80] flex justify-end"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className={`w-full max-w-lg h-full overflow-y-auto p-6 md:p-8 border-l shadow-2xl space-y-6 ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#0B0F1A] border-slate-800 text-slate-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800/40 pb-4">
              <div>
                <p className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Detalle de Evento SOC 2</p>
                <h3 className="text-lg font-black font-mono mt-0.5">{selectedLog.action}</h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={() => setSelectedLog(null)}
                className="p-2 rounded-xl border border-slate-700/50 hover:bg-slate-800/40 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Fecha</p>
                <p className="font-semibold mt-0.5">{fmtDateTime(selectedLog.created_at)}</p>
              </div>
              <div>
                <p className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Severidad</p>
                <p className="font-semibold uppercase mt-0.5">{selectedLog.severity || 'info'}</p>
              </div>
              <div>
                <p className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Método y Ruta HTTP</p>
                <p className="font-mono mt-0.5 break-all">
                  {selectedLog.http_method || '—'} {selectedLog.http_path || ''}
                </p>
              </div>
              <div>
                <p className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Código HTTP</p>
                <p className="font-mono mt-0.5">{selectedLog.status_code ?? '—'}</p>
              </div>
              <div>
                <p className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>IP Hash</p>
                <p className="font-mono mt-0.5 break-all">{selectedLog.ip_hash || '—'}</p>
              </div>
              <div>
                <p className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Entidad Objetivo</p>
                <p className="font-mono mt-0.5 break-all">
                  {selectedLog.target_type || selectedLog.entity || '—'}
                  {selectedLog.target_id ? ` (${selectedLog.target_id})` : ''}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>Metadata Sanitizada (JSON)</p>
              <pre
                className={`rounded-2xl border p-4 text-xs font-mono overflow-x-auto leading-relaxed ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-800 text-indigo-300'
                }`}
              >
                {JSON.stringify(selectedLog.metadata || {}, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AuditTab
