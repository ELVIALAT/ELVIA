import React, { useCallback, useEffect, useState } from 'react'
import {
  ArrowClockwise,
  Brain,
  CheckCircle,
  Clock,
  Eye,
  PaperPlaneTilt,
  Pulse,
  ShieldCheck,
  TelegramLogo,
  UsersThree,
  Warning,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import SectionHeading from '../shared/SectionHeading'
import KpiCard from '../shared/KpiCard'
import { hasStaffPermission } from '../../../features/staff/permissions'

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

function formatRelative(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatMinutes(min) {
  const m = Number(min || 0)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rem = m % 60
  return rem > 0 ? `${h} h ${rem} m` : `${h} h`
}

const PROVIDER_LABELS = {
  google_jobs: 'Google Jobs (SerpAPI)',
  adzuna: 'Adzuna',
  jooble: 'Jooble',
}

const MonitoringTab = ({
  db,
  API_URL = DEFAULT_API_URL,
  theme = 'dark',
  role = 'super_admin',
  refreshSignal = 0,
  onRefreshingChange,
}) => {
  const isLight = theme === 'light'
  const canManage = hasStaffPermission(role, 'platform:config_manage')

  const [days, setDays] = useState(7)
  const [companyId, setCompanyId] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busyAction, setBusyAction] = useState('')

  const cardCls = isLight
    ? 'bg-white border border-slate-200 rounded-2xl p-5 shadow-xs'
    : 'bg-slate-900/70 border border-slate-800 rounded-2xl p-5'
  const subText = isLight ? 'text-slate-500' : 'text-slate-400'
  const mainText = isLight ? 'text-slate-900' : 'text-white'

  const getToken = useCallback(async () => {
    const { data: sessionData } = await db.auth.getSession()
    return sessionData?.session?.access_token || ''
  }, [db])

  const loadSummary = useCallback(async () => {
    setLoading(true)
    onRefreshingChange?.(true)
    try {
      const token = await getToken()
      const qs = new URLSearchParams({ days: String(days) })
      if (companyId) qs.set('companyId', companyId)
      const res = await fetch(`${API_URL}/api/admin/monitoring/summary?${qs}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Error cargando monitoreo')
      const json = await res.json()
      setData(json)
    } catch {
      toast.error('No se pudo cargar el monitoreo en vivo.')
    } finally {
      setLoading(false)
      onRefreshingChange?.(false)
    }
  }, [API_URL, companyId, days, getToken, onRefreshingChange])

  useEffect(() => {
    loadSummary()
  }, [loadSummary, refreshSignal])

  const handleTestTelegram = async () => {
    setBusyAction('telegram')
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/monitoring/telegram/test`, {
        method: 'POST',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'Error enviando alerta de prueba')
      toast.success('Alerta de prueba enviada a tu Telegram.')
    } catch (err) {
      toast.error(err.message || 'No se pudo enviar la prueba a Telegram.')
    } finally {
      setBusyAction('')
    }
  }

  const handleRunGuardian = async () => {
    setBusyAction('guardian')
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/monitoring/guardian/run`, {
        method: 'POST',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'Error ejecutando Guardián L1')
      toast.success(`Guardián L1 ejecutado · Estado: ${String(json.status || 'ok').toUpperCase()}`)
      await loadSummary()
    } catch (err) {
      toast.error(err.message || 'No se pudo ejecutar el Guardián L1.')
    } finally {
      setBusyAction('')
    }
  }

  const handleResolveError = async (id) => {
    setBusyAction(`resolve:${id}`)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/monitoring/errors/${id}/resolve`, {
        method: 'POST',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Error actualizando incidente')
      toast.success('Incidente marcado como resuelto.')
      await loadSummary()
    } catch {
      toast.error('No se pudo marcar como resuelto.')
    } finally {
      setBusyAction('')
    }
  }

  const handleDiagnoseError = async (id) => {
    setBusyAction(`diagnose:${id}`)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/monitoring/errors/${id}/diagnose`, {
        method: 'POST',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'Error generando diagnóstico IA')
      toast.success('Diagnóstico IA generado.')
      await loadSummary()
    } catch (err) {
      toast.error(err.message || 'No se pudo generar el diagnóstico IA.')
    } finally {
      setBusyAction('')
    }
  }

  const kpis = data?.kpis || { activeUsers: 0, totalViews: 0, avgActiveMinutes: 0, openErrors: 0, mitigatedErrors: 0 }
  const hotspots = data?.hotspots || []
  const recentActivity = data?.recentActivity || []
  const errors = data?.errors || []
  const guardian = data?.guardian || {
    telegramConfigured: false,
    circuitStates: [],
    recentRuns: [],
    aiMonthlySpentUsd: 0,
    aiMonthlyCapUsd: 1,
  }
  const companies = data?.companies || []
  const maxViews = Math.max(1, ...hotspots.map((h) => h.views || 0))

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <SectionHeading
          title="Monitoreo en Vivo, Telegram y Guardián L1"
          subtitle="Puntos calientes de navegación, tiempo activo, fallos en tiempo real y auto-mitigación operativa (sin PII externa)."
          icon={Pulse}
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por empresa"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border ${
              isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-slate-900 border-slate-700 text-white'
            }`}
          >
            <option value="">Todas las empresas</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <div className={`inline-flex rounded-xl p-1 border ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
            {[
              { d: 1, label: '24 h' },
              { d: 7, label: '7 días' },
              { d: 30, label: '30 días' },
            ].map((opt) => (
              <button
                key={opt.d}
                type="button"
                onClick={() => setDays(opt.d)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  days === opt.d
                    ? 'bg-indigo-600 text-white'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {canManage && (
            <>
              <button
                type="button"
                onClick={handleTestTelegram}
                disabled={busyAction === 'telegram'}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-50 cursor-pointer"
              >
                <PaperPlaneTilt size={14} weight="bold" />
                {busyAction === 'telegram' ? 'Enviando…' : 'Probar Telegram'}
              </button>
              <button
                type="button"
                onClick={handleRunGuardian}
                disabled={busyAction === 'guardian'}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck size={14} weight="bold" />
                {busyAction === 'guardian' ? 'Verificando…' : 'Ejecutar Guardián L1'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Estado rápido Telegram + Tope IA Guardián */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold border ${
          guardian.telegramConfigured
            ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
            : 'bg-amber-500/10 text-amber-500 border-amber-500/30'
        }`}>
          <TelegramLogo size={14} weight="fill" />
          {guardian.telegramConfigured ? 'Telegram conectado' : 'Telegram pendiente de token en Railway'}
        </span>
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold border ${
          isLight ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-slate-900 text-slate-300 border-slate-800'
        }`}>
          <Brain size={14} weight="duotone" />
          Diagnóstico IA mes: ${Number(guardian.aiMonthlySpentUsd || 0).toFixed(2)} / ${Number(guardian.aiMonthlyCapUsd || 1).toFixed(2)} USD
        </span>
        <button
          type="button"
          onClick={loadSummary}
          disabled={loading}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
            isLight ? 'bg-white border-slate-200 text-slate-600' : 'bg-slate-900 border-slate-700 text-slate-300'
          }`}
        >
          <ArrowClockwise size={12} className={loading ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Usuarios activos" value={kpis.activeUsers} icon={UsersThree} color="blue" />
        <KpiCard label="Vistas registradas" value={kpis.totalViews} icon={Eye} color="cyan" />
        <KpiCard label="Tiempo promedio" value={formatMinutes(kpis.avgActiveMinutes)} icon={Clock} color="green" />
        <KpiCard
          label="Errores abiertos"
          value={kpis.openErrors}
          sub={kpis.mitigatedErrors > 0 ? `${kpis.mitigatedErrors} mitigado(s) L1` : undefined}
          icon={Warning}
          color={kpis.openErrors > 0 ? 'rose' : 'green'}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Puntos calientes de navegación */}
        <section className={cardCls}>
          <div className="flex items-center gap-2 mb-4">
            <Pulse size={18} weight="duotone" className="text-indigo-500" />
            <h3 className={`text-sm font-bold ${mainText}`}>Puntos calientes por módulo</h3>
          </div>
          {hotspots.length === 0 ? (
            <p className={`text-xs ${subText}`}>Aún no hay navegación registrada en esta ventana de tiempo.</p>
          ) : (
            <div className="space-y-3">
              {hotspots.map((h) => (
                <div key={h.feature} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className={`font-semibold truncate ${mainText}`}>{h.label}</span>
                    <span className={`shrink-0 ${subText}`}>
                      {h.views} vistas · {h.uniqueUsers} usu. ({h.pct}%)
                    </span>
                  </div>
                  <div className={`h-2 rounded-full overflow-hidden ${isLight ? 'bg-slate-100' : 'bg-slate-800'}`}>
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00B4B8] to-indigo-500 transition-all"
                      style={{ width: `${Math.max(4, Math.round((h.views / maxViews) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Guardián L1 & Circuit Breakers */}
        <section className={cardCls}>
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck size={18} weight="duotone" className="text-emerald-500" />
            <h3 className={`text-sm font-bold ${mainText}`}>Guardián L1 y proveedores de vacantes</h3>
          </div>
          <div className="grid sm:grid-cols-3 gap-2.5 mb-4">
            {(guardian.circuitStates || []).map((c) => {
              const isOpen = c.state === 'open'
              return (
                <div
                  key={c.provider}
                  className={`p-3 rounded-xl border text-xs ${
                    isOpen
                      ? 'bg-amber-500/10 border-amber-500/30'
                      : isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/50 border-slate-700'
                  }`}
                >
                  <p className={`font-bold truncate ${mainText}`}>{PROVIDER_LABELS[c.provider] || c.provider}</p>
                  <p className={`mt-1 font-semibold ${isOpen ? 'text-amber-500' : 'text-emerald-500'}`}>
                    {isOpen ? 'Pausado 15 min' : 'Saludable'}
                  </p>
                </div>
              )
            })}
          </div>
          <h4 className={`text-[11px] font-bold uppercase tracking-wider mb-2 ${subText}`}>Últimas revisiones</h4>
          {(guardian.recentRuns || []).length === 0 ? (
            <p className={`text-xs ${subText}`}>Ejecuta el Guardián L1 para registrar el primer diagnóstico.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {guardian.recentRuns.map((run) => (
                <div
                  key={run.id}
                  className={`p-2.5 rounded-xl border text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/40 border-slate-800'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-bold uppercase ${
                      run.status === 'ok' ? 'text-emerald-500' : run.status === 'mitigated' ? 'text-amber-500' : 'text-rose-500'
                    }`}>
                      {run.status} · {run.trigger_type}
                    </span>
                    <span className={subText}>{formatRelative(run.created_at)}</span>
                  </div>
                  {Array.isArray(run.actions_taken) && run.actions_taken.length > 0 && (
                    <p className={`mt-1 ${subText}`}>{run.actions_taken.join(' ')}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Actividad reciente y tiempo en plataforma */}
      <section className={cardCls}>
        <h3 className={`text-sm font-bold mb-3 ${mainText}`}>Actividad reciente y tiempo en plataforma</h3>
        {recentActivity.length === 0 ? (
          <p className={`text-xs ${subText}`}>Sin accesos registrados en el periodo seleccionado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className={isLight ? 'text-slate-500 border-b border-slate-200' : 'text-slate-400 border-b border-slate-800'}>
                <tr>
                  <th className="py-2 pr-3 font-bold">Usuario</th>
                  <th className="py-2 pr-3 font-bold">Empresa</th>
                  <th className="py-2 pr-3 font-bold">Rol</th>
                  <th className="py-2 pr-3 font-bold">Tiempo activo</th>
                  <th className="py-2 pr-3 font-bold">Último módulo</th>
                  <th className="py-2 font-bold">Última actividad</th>
                </tr>
              </thead>
              <tbody className={isLight ? 'divide-y divide-slate-100' : 'divide-y divide-slate-800/70'}>
                {recentActivity.map((u) => (
                  <tr key={u.userId}>
                    <td className="py-2.5 pr-3">
                      <p className={`font-semibold ${mainText}`}>{u.name}</p>
                      <p className={`text-[11px] ${subText}`}>{u.email}</p>
                    </td>
                    <td className={`py-2.5 pr-3 ${subText}`}>{u.companyName}</td>
                    <td className={`py-2.5 pr-3 uppercase text-[10px] font-bold ${subText}`}>{u.role === 'company_admin' ? 'RR. HH.' : 'Participante'}</td>
                    <td className={`py-2.5 pr-3 font-semibold ${mainText}`}>{formatMinutes(u.activeMinutes)}</td>
                    <td className={`py-2.5 pr-3 ${subText}`}>{u.lastFeature}</td>
                    <td className={`py-2.5 ${subText}`}>{formatRelative(u.lastActiveAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Feed de fallos en línea */}
      <section className={cardCls}>
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className={`text-sm font-bold ${mainText}`}>Feed de fallos en línea</h3>
          <span className={`text-xs ${subText}`}>{errors.length} evento(s)</span>
        </div>
        {errors.length === 0 ? (
          <div className="flex items-center gap-2 text-xs text-emerald-500 font-semibold py-2">
            <CheckCircle size={16} weight="fill" />
            Sin fallos registrados en este periodo.
          </div>
        ) : (
          <div className="space-y-3">
            {errors.map((err) => (
              <div
                key={err.id}
                className={`p-3.5 rounded-xl border space-y-2 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/40 border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400">{err.source}</span>
                      <span className={`px-2 py-0.5 rounded-full ${
                        err.status === 'resolved'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : err.status === 'mitigated'
                            ? 'bg-amber-500/15 text-amber-500'
                            : 'bg-rose-500/15 text-rose-500'
                      }`}>
                        {err.status}
                      </span>
                      <span className={subText}>{err.companyName}</span>
                      <span className={subText}>×{err.occurrences}</span>
                    </div>
                    <p className={`text-xs font-bold break-all ${mainText}`}>
                      {err.route}{err.http_status ? ` · HTTP ${err.http_status}` : ''}{err.error_code ? ` · ${err.error_code}` : ''}
                    </p>
                    <p className={`text-xs ${subText}`}>{err.message}</p>
                    {err.auto_action_taken && (
                      <p className="text-[11px] font-semibold text-emerald-500">Guardián L1: {err.auto_action_taken}</p>
                    )}
                    {err.ai_diagnosis && (
                      <div className={`mt-2 p-2.5 rounded-lg border text-xs whitespace-pre-line ${
                        isLight ? 'bg-indigo-50 border-indigo-200 text-slate-800' : 'bg-indigo-950/40 border-indigo-500/30 text-indigo-100'
                      }`}>
                        <span className="font-bold">Diagnóstico IA: </span>
                        {err.ai_diagnosis}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className={`text-[10px] ${subText}`}>{formatRelative(err.last_seen_at)}</span>
                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        {!err.ai_diagnosis && (
                          <button
                            type="button"
                            onClick={() => handleDiagnoseError(err.id)}
                            disabled={busyAction === `diagnose:${err.id}`}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 cursor-pointer"
                          >
                            {busyAction === `diagnose:${err.id}` ? 'Analizando…' : 'Diagnosticar IA'}
                          </button>
                        )}
                        {err.status !== 'resolved' && (
                          <button
                            type="button"
                            onClick={() => handleResolveError(err.id)}
                            disabled={busyAction === `resolve:${err.id}`}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 cursor-pointer"
                          >
                            Resolver
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default MonitoringTab
