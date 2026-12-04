import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  ArrowClockwise,
  Buildings,
  CaretLeft,
  CaretRight,
  CheckCircle,
  CircleNotch,
  Clock,
  EnvelopeSimple,
  Lifebuoy,
  Warning,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import AdminSkeleton from '../shared/AdminSkeleton'

const PAGE_SIZE = 50

const FILTERS = [
  { value: '',         label: 'Todas' },
  { value: 'open',     label: 'Abiertas' },
  { value: 'working',  label: 'En atención' },
  { value: 'resolved', label: 'Resueltas' },
]

const STATUS_META = {
  open: {
    label: 'Abierta',
    badgeDark: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
    badgeLight: 'text-amber-800 bg-amber-50 border-amber-300',
  },
  working: {
    label: 'En atención',
    badgeDark: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30',
    badgeLight: 'text-indigo-800 bg-indigo-50 border-indigo-300',
  },
  resolved: {
    label: 'Resuelta',
    badgeDark: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
    badgeLight: 'text-emerald-800 bg-emerald-50 border-emerald-300',
  },
}

const fmtDateTime = (iso) => {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const B2BSupportTab = ({ db, API_URL, theme, refreshSignal = 0, onRefreshingChange }) => {
  const isLight = theme === 'light'
  const [tickets, setTickets] = useState([])
  const [statusFilter, setStatusFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)
  const [fetchError, setFetchError] = useState('')
  const prevSignal = useRef(refreshSignal)

  const fetchTickets = useCallback(async () => {
    setLoading(true)
    onRefreshingChange?.(true)
    setFetchError('')
    try {
      const { data: { session } } = await db.auth.getSession()
      const query = `offset=${offset}${statusFilter ? '&status=' + encodeURIComponent(statusFilter) : ''}`
      const res = await fetch(`${API_URL}/api/program/admin/tickets?${query}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudieron cargar las consultas B2B')
      }
      const list = Array.isArray(json) ? json : (Array.isArray(json?.tickets) ? json.tickets : [])
      setTickets(list)
      return true
    } catch (err) {
      setFetchError(err.message || 'No se pudieron cargar las consultas B2B')
      return false
    } finally {
      setLoading(false)
      onRefreshingChange?.(false)
    }
  }, [db, API_URL, offset, statusFilter, onRefreshingChange])

  useEffect(() => {
    fetchTickets()
  }, [fetchTickets])

  useEffect(() => {
    if (refreshSignal === prevSignal.current) return
    prevSignal.current = refreshSignal
    fetchTickets().then(ok => { if (ok) toast.success('Consultas actualizadas') })
  }, [refreshSignal, fetchTickets])

  const handleFilterChange = (nextStatus) => {
    if (nextStatus === statusFilter) return
    setOffset(0)
    setStatusFilter(nextStatus)
  }

  const handleUpdateStatus = async (ticket, nextStatus) => {
    setUpdatingId(ticket.id)
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${API_URL}/api/program/admin/tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: nextStatus }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudo actualizar la consulta')
      }

      const updated = json && json.id ? json : { ...ticket, status: nextStatus }
      setTickets((prev) => {
        const mapped = prev.map((item) => (item.id === ticket.id ? { ...item, ...updated } : item))
        return statusFilter ? mapped.filter((item) => item.status === statusFilter) : mapped
      })
      toast.success(nextStatus === 'working' ? 'Consulta marcada en atención' : 'Consulta marcada como resuelta')
    } catch (err) {
      toast.error(err.message || 'No se pudo actualizar el estado de la consulta')
    } finally {
      setUpdatingId(null)
    }
  }

  if (loading && tickets.length === 0 && !fetchError) {
    return <AdminSkeleton type="table" />
  }

  const pageNumber = Math.floor(offset / PAGE_SIZE) + 1
  const hasPrev = offset > 0
  const hasNext = tickets.length === PAGE_SIZE

  return (
    <div className="max-w-7xl space-y-6 animate-fade-in">
      {/* Header */}
      <header
        className={`flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border px-6 py-5 ${
          isLight
            ? 'bg-slate-900 border-slate-800 text-white'
            : 'bg-[#111827] border-slate-800 text-white'
        }`}
      >
        <div className="flex items-center gap-4">
          <div className="p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
            <Lifebuoy size={26} weight="duotone" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tighter uppercase italic text-white">
              Soporte Corporativo (B2B)
            </h1>
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">
              Bandeja central de consultas y tickets de clientes RR. HH.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchTickets}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-widest transition-all"
        >
          <ArrowClockwise size={16} weight="bold" className={loading ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </header>

      {/* Filtros por estado */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar consultas por estado">
          {FILTERS.map((f) => {
            const active = statusFilter === f.value
            return (
              <button
                key={f.value || 'all'}
                type="button"
                onClick={() => handleFilterChange(f.value)}
                aria-pressed={active}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest border transition-all ${
                  active
                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-900/30'
                    : isLight
                      ? 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                      : 'bg-[#111827] border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            )
          })}
        </div>

        <p className={`text-xs font-bold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
          Mostrando {tickets.length} {tickets.length === 1 ? 'consulta' : 'consultas'} · Página {pageNumber}
        </p>
      </div>

      {/* Error */}
      {fetchError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-center justify-between gap-4 text-rose-300"
        >
          <div className="flex items-center gap-3">
            <Warning size={20} weight="duotone" className="text-rose-400 shrink-0" />
            <span className="text-sm font-semibold">{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={fetchTickets}
            className="px-4 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-bold uppercase tracking-wider text-rose-200 transition-colors"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Lista de tickets */}
      {!loading && tickets.length === 0 && !fetchError ? (
        <div
          className={`rounded-2xl border p-12 text-center ${
            isLight
              ? 'bg-white border-slate-200 text-slate-500'
              : 'bg-[#111827] border-slate-800 text-slate-400'
          }`}
        >
          <Lifebuoy size={36} weight="duotone" className="mx-auto mb-3 text-indigo-400 opacity-70" />
          <h2 className={`text-base font-bold ${isLight ? 'text-slate-800' : 'text-white'}`}>
            Sin consultas para este filtro
          </h2>
          <p className="text-sm mt-1">
            No se encontraron tickets B2B registrados con el estado seleccionado.
          </p>
        </div>
      ) : (
        <div className="space-y-4" aria-busy={loading}>
          {tickets.map((ticket) => {
            const statusInfo = STATUS_META[ticket.status] || {
              label: ticket.status || 'Desconocido',
              badgeDark: 'text-slate-300 bg-slate-800 border-slate-700',
              badgeLight: 'text-slate-700 bg-slate-100 border-slate-300',
            }
            const companyName = ticket.companies?.name || 'Empresa'
            const companySlug = ticket.companies?.slug || ''
            const folio = (ticket.id || '').slice(0, 8)
            const isUpdating = updatingId === ticket.id

            return (
              <article
                key={ticket.id}
                className={`rounded-2xl border p-6 transition-colors ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-800 shadow-sm'
                    : 'bg-[#111827] border-slate-800 text-slate-100'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-3 flex-1 min-w-0">
                    {/* Metadata superior: Empresa, slug, folio, estado */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="inline-flex items-center gap-1.5">
                        <Buildings size={16} weight="duotone" className="text-indigo-400 shrink-0" />
                        <h3 className={`text-sm font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                          {companyName}
                        </h3>
                      </div>

                      {companySlug && (
                        <span
                          className={`text-xs font-mono px-2 py-0.5 rounded-lg border ${
                            isLight
                              ? 'bg-slate-100 border-slate-200 text-slate-600'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          {companySlug}
                        </span>
                      )}

                      <span
                        className={`text-xs font-mono px-2 py-0.5 rounded-lg border ${
                          isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-500'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                        title={ticket.id}
                      >
                        Folio #{folio}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-[11px] font-black uppercase tracking-wider ${
                          isLight ? statusInfo.badgeLight : statusInfo.badgeDark
                        }`}
                      >
                        {statusInfo.label}
                      </span>
                    </div>

                    {/* Texto completo de la consulta */}
                    <p
                      className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${
                        isLight ? 'text-slate-700' : 'text-slate-200'
                      }`}
                    >
                      {ticket.subject}
                    </p>

                    {/* Fechas y estado de notificación por correo */}
                    <div
                      className={`flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Clock size={14} weight="duotone" />
                        Registrada: <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>{fmtDateTime(ticket.created_at)}</strong>
                      </span>

                      {ticket.attended_at && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={14} weight="duotone" className="text-indigo-400" />
                          En atención: <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>{fmtDateTime(ticket.attended_at)}</strong>
                        </span>
                      )}

                      {ticket.resolved_at && (
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle size={14} weight="duotone" className="text-emerald-400" />
                          Resuelta: <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>{fmtDateTime(ticket.resolved_at)}</strong>
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border ${
                          ticket.notified_at
                            ? isLight
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                            : isLight
                              ? 'bg-slate-100 border-slate-200 text-slate-500'
                              : 'bg-slate-900 border-slate-800 text-slate-500'
                        }`}
                      >
                        <EnvelopeSimple size={14} weight="duotone" />
                        {ticket.notified_at
                          ? `Correo enviado (${fmtDateTime(ticket.notified_at)})`
                          : 'Sin notificación por correo'}
                      </span>
                    </div>
                  </div>

                  {/* Acciones */}
                  {ticket.status !== 'resolved' && (
                    <div className="flex flex-wrap lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
                      {ticket.status === 'open' && (
                        <>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleUpdateStatus(ticket, 'working')}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all"
                          >
                            {isUpdating && <CircleNotch size={14} className="animate-spin" />}
                            Marcar en atención
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleUpdateStatus(ticket, 'resolved')}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all"
                          >
                            {isUpdating && <CircleNotch size={14} className="animate-spin" />}
                            Resolver
                          </button>
                        </>
                      )}

                      {ticket.status === 'working' && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleUpdateStatus(ticket, 'resolved')}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all"
                        >
                          {isUpdating && <CircleNotch size={14} className="animate-spin" />}
                          Marcar resuelta
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Paginación */}
      <div
        className={`flex items-center justify-between gap-4 pt-2 border-t ${
          isLight ? 'border-slate-200' : 'border-slate-800'
        }`}
      >
        <button
          type="button"
          disabled={!hasPrev || loading}
          onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-[#111827] border-slate-800 text-slate-200 hover:bg-slate-800'
          }`}
        >
          <CaretLeft size={14} weight="bold" />
          Anterior
        </button>

        <span className={`text-xs font-bold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
          Página {pageNumber}
        </span>

        <button
          type="button"
          disabled={!hasNext || loading}
          onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-[#111827] border-slate-800 text-slate-200 hover:bg-slate-800'
          }`}
        >
          Siguiente
          <CaretRight size={14} weight="bold" />
        </button>
      </div>
    </div>
  )
}

export default B2BSupportTab
