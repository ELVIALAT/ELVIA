import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { toast } from 'react-hot-toast'
import {
  Buildings,
  CheckCircle,
  ClockCounterClockwise,
  EnvelopeSimple,
  Eye,
  LockKey,
  PaperPlaneTilt,
  Play,
  ShieldCheck,
  UsersThree,
  X,
} from '@phosphor-icons/react'

const WEEKDAYS = [
  { value: 1, label: 'Lunes' },
  { value: 2, label: 'Martes' },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves' },
  { value: 5, label: 'Viernes' },
  { value: 6, label: 'Sábado' },
  { value: 0, label: 'Domingo' },
]

function fmtDateTime(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '—'
  }
}

export default function MailingsTab({ db, API_URL, theme = 'dark', adminUser, refreshSignal }) {
  const isLight = theme === 'light'
  const [subTab, setSubTab] = useState('automations')
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState(null)
  const [data, setData] = useState({
    automations: [],
    companies: [],
    overrides: [],
    recentRuns: [],
    summary: { activeCount: 0, totalConfigurable: 9, criticalProtected: 2, overridesCount: 0, sent30d: 0 },
  })
  const [selectedCompanyId, setSelectedCompanyId] = useState('')
  const [dryRunResult, setDryRunResult] = useState(null)

  // Modal de vista previa y envío de prueba
  const [previewModal, setPreviewModal] = useState(null)
  const [previewLocale, setPreviewLocale] = useState('es')
  const [previewLoading, setPreviewLoading] = useState(false)
  const [testEmail, setTestEmail] = useState(adminUser?.email || '')
  const [testSending, setTestSending] = useState(false)

  const getToken = useCallback(async () => {
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const loadOverview = useCallback(async () => {
    setLoading(true)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/mailings/overview`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'No se pudo cargar Mailings')
      setData(json)
      if (Array.isArray(json.companies) && json.companies.length > 0) {
        const tm = json.companies.find((c) => c.slug === 'telefonica-mx')
        setSelectedCompanyId((prev) => prev || tm?.id || json.companies[0].id)
      }
    } catch (err) {
      toast.error(err?.message || 'Error cargando Centro de Mailings')
    } finally {
      setLoading(false)
    }
  }, [API_URL, getToken])

  useEffect(() => {
    loadOverview()
  }, [loadOverview, refreshSignal])

  const handleToggleGlobal = async (auto) => {
    setBusyKey(auto.key)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/mailings/automations/${auto.key}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ is_enabled: !auto.is_enabled }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'No se pudo actualizar')
      toast.success(json.is_enabled ? `"${auto.title_es}" activado globalmente` : `"${auto.title_es}" apagado globalmente`)
      await loadOverview()
    } catch (err) {
      toast.error(err?.message || 'Error actualizando automatización')
    } finally {
      setBusyKey(null)
    }
  }

  const handleChangeDay = async (auto, dayValue) => {
    setBusyKey(auto.key)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/mailings/automations/${auto.key}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ send_day_of_week: Number(dayValue) }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'No se pudo actualizar el día')
      toast.success('Día de envío actualizado')
      await loadOverview()
    } catch (err) {
      toast.error(err?.message || 'Error actualizando día')
    } finally {
      setBusyKey(null)
    }
  }

  const handleOverrideChange = async (companyId, key, mode) => {
    setBusyKey(`${companyId}:${key}`)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/mailings/companies/${companyId}/overrides/${key}`, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ mode }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'No se pudo guardar override')
      toast.success('Regla por empresa guardada')
      await loadOverview()
    } catch (err) {
      toast.error(err?.message || 'Error guardando override')
    } finally {
      setBusyKey(null)
    }
  }

  const fetchPreview = async (auto, locale = 'es') => {
    setPreviewLoading(true)
    setPreviewLocale(locale)
    setPreviewModal({ auto, preview: null })
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/mailings/automations/${auto.key}/preview`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ locale, companyId: selectedCompanyId || null }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'No se pudo generar vista previa')
      setPreviewModal({ auto, preview: json })
    } catch (err) {
      toast.error(err?.message || 'Error generando vista previa')
      setPreviewModal(null)
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleSendTest = async () => {
    if (!previewModal?.auto || !testEmail.trim()) return
    setTestSending(true)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/mailings/automations/${previewModal.auto.key}/test-send`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          toEmail: testEmail.trim(),
          locale: previewLocale,
          companyId: selectedCompanyId || null,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'No se pudo enviar prueba')
      toast.success(`Correo de prueba enviado a ${testEmail.trim()}`)
      await loadOverview()
    } catch (err) {
      toast.error(err?.message || 'Error enviando correo de prueba')
    } finally {
      setTestSending(false)
    }
  }

  const handleDryRun = async (auto) => {
    setBusyKey(`dry:${auto.key}`)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/mailings/automations/${auto.key}/run`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ dryRun: true, companyId: null }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'No se pudo simular')
      setDryRunResult({ title: auto.title_es, ...json })
      toast.success(`Simulación lista: ${json.sent} calificarían (0 enviados)`)
      await loadOverview()
    } catch (err) {
      toast.error(err?.message || 'Error ejecutando simulación')
    } finally {
      setBusyKey(null)
    }
  }

  const participantAutos = useMemo(
    () => data.automations.filter((a) => a.audience === 'participant'),
    [data.automations]
  )
  const hrAutos = useMemo(
    () => data.automations.filter((a) => a.audience === 'hr'),
    [data.automations]
  )
  const criticalAutos = useMemo(
    () => data.automations.filter((a) => a.locked_required),
    [data.automations]
  )
  const overrideLookup = useMemo(() => {
    const map = new Map()
    for (const o of data.overrides) {
      map.set(`${o.company_id}:${o.automation_key}`, o.is_enabled ? 'on' : 'off')
    }
    return map
  }, [data.overrides])

  const cardCls = isLight
    ? 'bg-white border border-slate-200 rounded-2xl shadow-sm'
    : 'bg-slate-900/70 border border-slate-800 rounded-2xl'
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400'
  const headingText = isLight ? 'text-slate-900' : 'text-white'
  const subBtnCls = (active) =>
    active
      ? 'bg-indigo-600 text-white shadow-sm'
      : isLight
        ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'

  const renderAutomationCard = (auto) => {
    const isBusy = busyKey === auto.key || busyKey === `dry:${auto.key}`
    return (
      <div key={auto.key} className={`${cardCls} p-5 flex flex-col gap-4`}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                auto.audience === 'hr'
                  ? 'bg-cyan-500/15 text-cyan-500'
                  : 'bg-indigo-500/15 text-indigo-400'
              }`}>
                {auto.audience === 'hr' ? 'RR. HH.' : 'Participante'}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-800 text-slate-300'
              }`}>
                {auto.cadence_type === 'weekly' ? 'Semanal' : 'Diario'}
              </span>
              {auto.is_enabled ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500">
                  Activo
                </span>
              ) : (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  isLight ? 'bg-slate-200 text-slate-600' : 'bg-slate-800 text-slate-400'
                }`}>
                  Apagado
                </span>
              )}
            </div>
            <h3 className={`text-sm font-bold ${headingText}`}>{auto.title_es}</h3>
            <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>{auto.description_es}</p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={Boolean(auto.is_enabled)}
            aria-label={`Activar ${auto.title_es}`}
            disabled={isBusy}
            onClick={() => handleToggleGlobal(auto)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              auto.is_enabled ? 'bg-emerald-500' : isLight ? 'bg-slate-300' : 'bg-slate-700'
            } ${isBusy ? 'opacity-60' : ''}`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                auto.is_enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-700/20">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {auto.cadence_type === 'weekly' && (
              <label className={`inline-flex items-center gap-1.5 ${mutedText}`}>
                <span>Día:</span>
                <select
                  value={auto.send_day_of_week ?? 1}
                  onChange={(e) => handleChangeDay(auto, e.target.value)}
                  disabled={isBusy}
                  className={`rounded-lg px-2 py-1 text-xs border ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-700'
                      : 'bg-slate-950 border-slate-700 text-slate-200'
                  }`}
                >
                  {WEEKDAYS.map((d) => (
                    <option key={d.value} value={d.value}>{d.label}</option>
                  ))}
                </select>
              </label>
            )}
            <span className={`text-[11px] ${mutedText}`}>
              Última corrida: {auto.last_run ? `${fmtDateTime(auto.last_run.created_at)} (${auto.last_run.sent_count} env.)` : 'Sin registros'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fetchPreview(auto, 'es')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Eye size={14} weight="duotone" />
              Vista previa
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleDryRun(auto)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25 transition cursor-pointer disabled:opacity-60"
            >
              <Play size={14} weight="duotone" />
              Simular
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className={`${cardCls} p-4`}>
          <p className={`text-[10px] font-bold uppercase tracking-widest ${mutedText}`}>Flujos activos</p>
          <p className={`text-2xl font-black mt-1 ${headingText}`}>
            {data.summary.activeCount}/{data.summary.totalConfigurable}
          </p>
          <p className={`text-[11px] mt-0.5 ${mutedText}`}>Global ON (resto por empresa)</p>
        </div>
        <div className={`${cardCls} p-4`}>
          <p className={`text-[10px] font-bold uppercase tracking-widest ${mutedText}`}>Reglas por empresa</p>
          <p className={`text-2xl font-black mt-1 ${headingText}`}>{data.summary.overridesCount}</p>
          <p className={`text-[11px] mt-0.5 ${mutedText}`}>Overrides activos</p>
        </div>
        <div className={`${cardCls} p-4`}>
          <p className={`text-[10px] font-bold uppercase tracking-widest ${mutedText}`}>Envíos (30 días)</p>
          <p className={`text-2xl font-black mt-1 ${headingText}`}>{data.summary.sent30d}</p>
          <p className={`text-[11px] mt-0.5 ${mutedText}`}>Sin contar pruebas/simulaciones</p>
        </div>
        <div className={`${cardCls} p-4`}>
          <p className={`text-[10px] font-bold uppercase tracking-widest ${mutedText}`}>Críticos protegidos</p>
          <p className="text-2xl font-black mt-1 text-emerald-500">{data.summary.criticalProtected}</p>
          <p className={`text-[11px] mt-0.5 ${mutedText}`}>MFA, invitaciones y soporte</p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('automations')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${subBtnCls(subTab === 'automations')}`}
        >
          <EnvelopeSimple size={15} weight="duotone" />
          Automatizaciones (9)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('companies')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${subBtnCls(subTab === 'companies')}`}
        >
          <Buildings size={15} weight="duotone" />
          Por Empresa ({data.companies.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('runs')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${subBtnCls(subTab === 'runs')}`}
        >
          <ClockCounterClockwise size={15} weight="duotone" />
          Bitácora ({data.recentRuns.length})
        </button>
      </div>

      {/* Resultado de simulación */}
      {dryRunResult && (
        <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle size={18} weight="duotone" className="text-indigo-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className={`font-bold ${headingText}`}>
                Simulación (Dry-Run): {dryRunResult.title}
              </p>
              <p className={mutedText}>
                Empresas habilitadas: <strong>{dryRunResult.companiesEnabled}</strong> · Evaluados: <strong>{dryRunResult.evaluated}</strong> · Calificarían: <strong>{dryRunResult.sent}</strong> · Omitidos: <strong>{dryRunResult.skipped}</strong> · Errores: <strong>{dryRunResult.errors}</strong> (0 correos enviados).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDryRunResult(null)}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-400 cursor-pointer"
            aria-label="Cerrar resultado"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <div className={`${cardCls} p-10 text-center text-sm ${mutedText}`}>
          Cargando Centro de Mailings…
        </div>
      ) : subTab === 'automations' ? (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <UsersThree size={18} weight="duotone" className="text-indigo-400" />
              <h2 className={`text-sm font-black uppercase tracking-wider ${headingText}`}>
                Mailings a Participantes ({participantAutos.length})
              </h2>
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {participantAutos.map(renderAutomationCard)}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Buildings size={18} weight="duotone" className="text-cyan-500" />
              <h2 className={`text-sm font-black uppercase tracking-wider ${headingText}`}>
                Mailings Ejecutivos a RR. HH. ({hrAutos.length})
              </h2>
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {hrAutos.map(renderAutomationCard)}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} weight="duotone" className="text-emerald-500" />
              <h2 className={`text-sm font-black uppercase tracking-wider ${headingText}`}>
                Transaccionales Críticos (Siempre activos)
              </h2>
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {criticalAutos.map((c) => (
                <div key={c.key} className={`${cardCls} p-4 flex items-start justify-between gap-3 opacity-85`}>
                  <div>
                    <h3 className={`text-sm font-bold ${headingText}`}>{c.title_es}</h3>
                    <p className={`text-xs mt-1 ${mutedText}`}>{c.description_es}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500 shrink-0">
                    <LockKey size={12} weight="bold" />
                    Fijo ON
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : subTab === 'companies' ? (
        <div className={`${cardCls} p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className={`text-sm font-bold ${headingText}`}>Reglas específicas por empresa</h2>
              <p className={`text-xs ${mutedText}`}>
                Si un flujo está apagado globalmente puedes encenderlo solo para un piloto (ej. Telefónica México), o apagarlo para un cliente puntual.
              </p>
            </div>
            <select
              aria-label="Seleccionar empresa"
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
                isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-white'
              }`}
            >
              {data.companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.slug})</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className={`border-b ${isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800 text-slate-400'}`}>
                  <th className="py-2.5 pr-4">Automatización</th>
                  <th className="py-2.5 px-2">Audiencia</th>
                  <th className="py-2.5 px-2">Global</th>
                  <th className="py-2.5 pl-2">Regla para esta empresa</th>
                </tr>
              </thead>
              <tbody>
                {[...participantAutos, ...hrAutos].map((auto) => {
                  const mode = overrideLookup.get(`${selectedCompanyId}:${auto.key}`) || 'inherit'
                  const busy = busyKey === `${selectedCompanyId}:${auto.key}`
                  return (
                    <tr key={auto.key} className={`border-b last:border-b-0 ${isLight ? 'border-slate-100' : 'border-slate-800/70'}`}>
                      <td className={`py-3 pr-4 font-semibold ${headingText}`}>{auto.title_es}</td>
                      <td className={`py-3 px-2 ${mutedText}`}>{auto.audience === 'hr' ? 'RR. HH.' : 'Participante'}</td>
                      <td className="py-3 px-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          auto.is_enabled ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'
                        }`}>
                          {auto.is_enabled ? 'ON' : 'OFF'}
                        </span>
                      </td>
                      <td className="py-3 pl-2">
                        <select
                          aria-label={`Regla ${auto.key}`}
                          disabled={!selectedCompanyId || busy}
                          value={mode}
                          onChange={(e) => handleOverrideChange(selectedCompanyId, auto.key, e.target.value)}
                          className={`rounded-lg px-2.5 py-1.5 text-xs border font-semibold ${
                            isLight ? 'bg-white border-slate-300 text-slate-700' : 'bg-slate-950 border-slate-700 text-slate-200'
                          }`}
                        >
                          <option value="inherit">Heredar global ({auto.is_enabled ? 'ON' : 'OFF'})</option>
                          <option value="on">Forzar ON</option>
                          <option value="off">Forzar OFF</option>
                        </select>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className={`${cardCls} p-5`}>
          <h2 className={`text-sm font-bold mb-3 ${headingText}`}>Últimas 30 corridas y pruebas (sin PII)</h2>
          {data.recentRuns.length === 0 ? (
            <p className={`text-xs ${mutedText}`}>Aún no hay ejecuciones registradas.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className={`border-b ${isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800 text-slate-400'}`}>
                    <th className="py-2 pr-3">Fecha</th>
                    <th className="py-2 px-2">Flujo</th>
                    <th className="py-2 px-2">Origen</th>
                    <th className="py-2 px-2">Modo</th>
                    <th className="py-2 px-2 text-right">Eval.</th>
                    <th className="py-2 px-2 text-right">Env.</th>
                    <th className="py-2 px-2 text-right">Omit.</th>
                    <th className="py-2 pl-2 text-right">Err.</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentRuns.map((r) => (
                    <tr key={r.id} className={`border-b last:border-b-0 ${isLight ? 'border-slate-100' : 'border-slate-800/70'}`}>
                      <td className={`py-2.5 pr-3 whitespace-nowrap ${mutedText}`}>{fmtDateTime(r.created_at)}</td>
                      <td className={`py-2.5 px-2 font-mono text-[11px] ${headingText}`}>{r.automation_key}</td>
                      <td className={`py-2.5 px-2 ${mutedText}`}>{r.trigger_source}</td>
                      <td className="py-2.5 px-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.dry_run ? 'bg-indigo-500/15 text-indigo-400' : 'bg-emerald-500/15 text-emerald-500'
                        }`}>
                          {r.dry_run ? 'Simulación' : 'Real'}
                        </span>
                      </td>
                      <td className={`py-2.5 px-2 text-right ${mutedText}`}>{r.evaluated_count}</td>
                      <td className={`py-2.5 px-2 text-right font-bold ${headingText}`}>{r.sent_count}</td>
                      <td className={`py-2.5 px-2 text-right ${mutedText}`}>{r.skipped_count}</td>
                      <td className={`py-2.5 pl-2 text-right ${r.error_count > 0 ? 'text-rose-500 font-bold' : mutedText}`}>{r.error_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal de Vista Previa + Envío de Prueba */}
      {previewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Vista previa ${previewModal.auto.title_es}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        >
          <div className={`${isLight ? 'bg-white text-slate-900' : 'bg-slate-900 text-white border border-slate-700'} rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl`}>
            <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <div className="min-w-0">
                <h3 className="text-sm font-bold truncate">{previewModal.auto.title_es}</h3>
                {previewModal.preview?.subject && (
                  <p className={`text-xs truncate ${mutedText}`}>Asunto: {previewModal.preview.subject}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => fetchPreview(previewModal.auto, 'es')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${previewLocale === 'es' ? 'bg-indigo-600 text-white' : isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-800 text-slate-300'}`}
                >
                  ES
                </button>
                <button
                  type="button"
                  onClick={() => fetchPreview(previewModal.auto, 'en')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${previewLocale === 'en' ? 'bg-indigo-600 text-white' : isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-800 text-slate-300'}`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  aria-label="Cerrar vista previa"
                  className="p-1.5 rounded-lg hover:bg-slate-500/20 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 min-h-[340px]">
              {previewLoading || !previewModal.preview ? (
                <div className="h-full flex items-center justify-center p-10 text-sm text-slate-500">
                  Generando vista previa…
                </div>
              ) : (
                <iframe
                  title={`Preview ${previewModal.auto.key}`}
                  sandbox=""
                  srcDoc={previewModal.preview.html}
                  className="w-full h-[460px] border-0 bg-white"
                />
              )}
            </div>

            <div className={`px-5 py-3.5 border-t flex flex-wrap items-center gap-2 ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950'}`}>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="correo@dominio.com"
                className={`flex-1 min-w-[200px] rounded-xl px-3 py-2 text-xs border ${
                  isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-slate-900 border-slate-700 text-white'
                }`}
              />
              <button
                type="button"
                disabled={testSending || !testEmail.trim() || previewLoading}
                onClick={handleSendTest}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition cursor-pointer disabled:opacity-60"
              >
                <PaperPlaneTilt size={14} weight="duotone" />
                {testSending ? 'Enviando…' : 'Enviarme prueba'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
