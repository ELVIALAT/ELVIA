import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  CheckCircle,
  Clock,
  DownloadSimple,
  FilePdf,
  MagnifyingGlass,
  RocketLaunch,
  ShieldCheck,
  Star,
  Trophy,
  X,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import KpiCard from '../shared/KpiCard'
import SectionHeading from '../shared/SectionHeading'
import { generarPdf } from '../../../utils/pdf'

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const OUTCOME_LABELS = {
  employment: 'Nuevo empleo',
  consulting: 'Consultoría',
  entrepreneurship: 'Emprendimiento',
}

function escapeCsvCell(val) {
  const raw = String(val ?? '').replace(/\r?\n/g, ' ')
  const isPlainNum = /^[+\-]?[\d\s()-]+$/.test(raw)
  const safe = (/^[=+\-@\t\r]/.test(raw) && !isPlainNum) ? `'${raw}` : raw
  return `"${safe.replace(/"/g, '""')}"`
}

export default function PlacementsTab({
  db,
  API_URL = DEFAULT_API_URL,
  theme = 'dark',
  refreshSignal = 0,
  onRefreshingChange,
  fmtDate = (v) => (v ? String(v).slice(0, 10) : '—'),
}) {
  const isLight = theme === 'light'
  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState({
    total: 0,
    avgDaysInProgram: null,
    interested90DaysCount: 0,
    avgSatisfaction: null,
    avgNps: null,
  })
  const [placements, setPlacements] = useState([])
  const [companies, setCompanies] = useState([])

  const [companyId, setCompanyId] = useState('')
  const [outcomeType, setOutcomeType] = useState('')
  const [only90Days, setOnly90Days] = useState('')
  const [search, setSearch] = useState('')

  // Reporte para cliente
  const [reportCompanyId, setReportCompanyId] = useState('')
  const [reportLoading, setReportLoading] = useState(false)
  const [clientReport, setClientReport] = useState(null)
  const reportRef = useRef(null)

  const getToken = useCallback(async () => {
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const loadData = useCallback(async () => {
    setLoading(true)
    onRefreshingChange?.(true)
    try {
      const token = await getToken()
      const params = new URLSearchParams()
      if (companyId) params.set('companyId', companyId)
      if (outcomeType) params.set('outcomeType', outcomeType)
      if (only90Days) params.set('interested90Days', only90Days)
      if (search.trim()) params.set('search', search.trim())
      const qs = params.toString()

      const res = await fetch(`${API_URL}/api/admin/placements${qs ? `?${qs}` : ''}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'No se pudo cargar Recolocados')
      setSummary(data.summary || {})
      setPlacements(data.placements || [])
      if (Array.isArray(data.companies)) {
        setCompanies(data.companies)
        if (!reportCompanyId && data.companies.length > 0) {
          setReportCompanyId(data.companies[0].id)
        }
      }
    } catch (err) {
      toast.error(err.message || 'Error cargando Recolocados')
    } finally {
      setLoading(false)
      onRefreshingChange?.(false)
    }
  }, [API_URL, companyId, outcomeType, only90Days, search, getToken, onRefreshingChange, reportCompanyId])

  useEffect(() => {
    loadData()
  }, [loadData, refreshSignal])

  const openClientReport = async () => {
    const targetId = reportCompanyId || companyId
    if (!targetId) {
      toast.error('Selecciona una compañía para generar su reporte')
      return
    }
    setReportLoading(true)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/placements/client-report/${targetId}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'No se pudo generar el reporte para cliente')
      setClientReport(data)
    } catch (err) {
      toast.error(err.message || 'Error al generar reporte para cliente')
    } finally {
      setReportLoading(false)
    }
  }

  const downloadClientReportPdf = async () => {
    if (!reportRef.current || !clientReport) return
    const safeSlug = String(clientReport.company?.slug || 'cliente').replace(/[^a-zA-Z0-9_-]+/g, '_')
    await generarPdf(reportRef.current, {
      filename: `Reporte_Recolocacion_ELVIA_${safeSlug}.pdf`,
      format: 'a4',
      margin: 10,
    })
  }

  const downloadClientReportCsv = () => {
    if (!clientReport) return
    const m = clientReport.metrics || {}
    const rows = [
      ['Compañía', clientReport.company?.name || ''],
      ['Cupos contratados', m.seatCount ?? 0],
      ['Licencias activadas', m.activatedSeats ?? 0],
      ['Total recolocados', m.totalPlaced ?? 0],
      ['Tasa de recolocación (%)', m.placementRatePct ?? 'N/D'],
      ['Días promedio en ELVIA', m.avgDaysInProgram ?? 'N/D'],
      ['Satisfacción promedio (1-5)', m.avgSatisfaction ?? 'N/D'],
      ['Registros anónimos', m.anonymousCount ?? 0],
      [],
      ['Participantes que autorizaron compartir su nombre', 'Ruta', 'Días en programa', 'Mes'],
      ...(clientReport.authorizedParticipants || []).map((p) => [
        p.displayName,
        OUTCOME_LABELS[p.outcomeType] || p.outcomeType,
        p.daysInProgram ?? '',
        p.placedMonth || '',
      ]),
    ]
    const csv = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Reporte_Cliente_${clientReport.company?.slug || 'elvia'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const panelCls = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#111827] border-gray-800 text-white'
  const inputCls = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-900'
    : 'bg-slate-900 border-slate-700 text-white'

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Recolocados & Alumni 90Days"
        subtitle="Seguimiento de colocaciones, tiempos del programa y reportes ejecutivos para clientes"
        icon={Trophy}
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Compañía para reporte de cliente"
            value={reportCompanyId}
            onChange={(e) => setReportCompanyId(e.target.value)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold ${inputCls}`}
          >
            <option value="">Selecciona compañía...</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={openClientReport}
            disabled={reportLoading || !reportCompanyId}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            <FilePdf size={16} weight="bold" />
            <span>{reportLoading ? 'Generando...' : 'Generar Reporte para Cliente'}</span>
          </button>
        </div>
      </SectionHeading>

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <KpiCard
          label="Total Recolocados"
          value={summary.total ?? 0}
          sub="Registros confirmados"
          icon={Trophy}
          color="green"
        />
        <KpiCard
          label="Días Promedio"
          value={summary.avgDaysInProgram !== null && summary.avgDaysInProgram !== undefined ? `${summary.avgDaysInProgram} d` : '—'}
          sub="Alta hasta oferta"
          icon={Clock}
          color="cyan"
        />
        <KpiCard
          label="Interés 90Days"
          value={summary.interested90DaysCount ?? 0}
          sub="Leads Alumni activos"
          icon={RocketLaunch}
          color="purple"
        />
        <KpiCard
          label="Satisfacción / NPS"
          value={summary.avgSatisfaction !== null && summary.avgSatisfaction !== undefined ? `${summary.avgSatisfaction} / 5` : '—'}
          sub={summary.avgNps !== null && summary.avgNps !== undefined ? `NPS promedio: ${summary.avgNps}` : 'Sin encuestas aún'}
          icon={Star}
          color="amber"
        />
      </div>

      {/* Filtros */}
      <div className={`rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 ${panelCls}`}>
        <div className="relative">
          <MagnifyingGlass size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar participante, empresa o cargo..."
            className={`w-full rounded-xl border pl-9 pr-3 py-2 text-xs ${inputCls}`}
          />
        </div>

        <select
          aria-label="Filtrar por compañía patrocinadora"
          value={companyId}
          onChange={(e) => setCompanyId(e.target.value)}
          className={`rounded-xl border px-3 py-2 text-xs ${inputCls}`}
        >
          <option value="">Todas las compañías</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select
          aria-label="Filtrar por ruta"
          value={outcomeType}
          onChange={(e) => setOutcomeType(e.target.value)}
          className={`rounded-xl border px-3 py-2 text-xs ${inputCls}`}
        >
          <option value="">Todas las rutas</option>
          <option value="employment">Nuevo empleo</option>
          <option value="consulting">Consultoría</option>
          <option value="entrepreneurship">Emprendimiento</option>
        </select>

        <select
          aria-label="Filtrar por interés en 90Days"
          value={only90Days}
          onChange={(e) => setOnly90Days(e.target.value)}
          className={`rounded-xl border px-3 py-2 text-xs ${inputCls}`}
        >
          <option value="">90Days: Todos</option>
          <option value="true">Interesados en 90Days</option>
          <option value="false">Sin solicitud 90Days</option>
        </select>
      </div>

      {/* Tabla principal */}
      <div className={`rounded-2xl border overflow-hidden ${panelCls}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={isLight ? 'bg-slate-50 text-slate-600' : 'bg-slate-900/70 text-slate-400'}>
              <tr>
                <th className="px-4 py-3 font-bold uppercase tracking-wider">Participante</th>
                <th className="px-4 py-3 font-bold uppercase tracking-wider">Compañía origen</th>
                <th className="px-4 py-3 font-bold uppercase tracking-wider">Días</th>
                <th className="px-4 py-3 font-bold uppercase tracking-wider">Nuevo destino (interno)</th>
                <th className="px-4 py-3 font-bold uppercase tracking-wider">90Days</th>
                <th className="px-4 py-3 font-bold uppercase tracking-wider">Encuesta / Diploma</th>
              </tr>
            </thead>
            <tbody className={isLight ? 'divide-y divide-slate-100' : 'divide-y divide-slate-800'}>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Cargando registros de recolocación...
                  </td>
                </tr>
              ) : placements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No hay recolocaciones registradas con estos filtros.
                  </td>
                </tr>
              ) : placements.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{p.participant_name}</p>
                    <p className="text-[11px] text-slate-400">{p.participant_email || '—'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{p.company_name}</p>
                    <p className="text-[11px] text-slate-400">
                      {OUTCOME_LABELS[p.outcome_type] || p.outcome_type} · {p.share_name_with_hr ? 'Nombre autorizado HR' : 'Anónimo ante HR'}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-bold tabular-nums">
                    {Number.isFinite(p.days_in_program) ? `${p.days_in_program} d` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{p.new_role}</p>
                    <p className="text-[11px] text-slate-400">
                      {p.new_company} · {p.city} ({fmtDate(p.start_date)})
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {p.interested_in_90days ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 border border-teal-500/30 px-2.5 py-0.5 text-[11px] font-bold text-teal-400">
                        <RocketLaunch size={12} weight="fill" />
                        {p.ninety_days_promo_code || 'Solicitado'}
                      </span>
                    ) : (
                      <span className="text-slate-400">Pendiente</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="space-y-0.5">
                      <p className="text-[11px]">
                        {p.satisfaction_score ? `CSAT ${p.satisfaction_score}/5 · NPS ${p.nps_score ?? '—'}` : 'Encuesta pendiente'}
                      </p>
                      <p className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                        {p.diploma_sent_at && <CheckCircle size={12} className="text-emerald-400" weight="fill" />}
                        {p.diploma_sent_at ? 'Diploma enviado' : 'En plataforma'}
                      </p>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Reporte Privado para Cliente */}
      {clientReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reporte Ejecutivo para Cliente"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto"
        >
          <div className="w-full max-w-3xl rounded-3xl bg-white text-slate-900 shadow-2xl overflow-hidden my-6">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-100 border-b border-slate-200">
              <div className="flex items-center gap-2 text-xs font-bold text-teal-800">
                <ShieldCheck size={18} weight="duotone" />
                <span>{clientReport.privacyNotice}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={downloadClientReportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <DownloadSimple size={14} weight="bold" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={downloadClientReportPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1F36] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#132C4A] cursor-pointer"
                >
                  <FilePdf size={14} weight="bold" />
                  <span>Exportar PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setClientReport(null)}
                  aria-label="Cerrar reporte"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div ref={reportRef} className="p-6 sm:p-8 space-y-6 bg-white">
              <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-700">
                    ELVIA · REPORTE DE IMPACTO Y RECOLOCACIÓN
                  </p>
                  <h3 className="text-2xl font-bold text-[#0B1F36] mt-1">
                    {clientReport.company?.name}
                  </h3>
                </div>
                <p className="text-xs text-slate-500">
                  Emitido: {fmtDate(clientReport.generatedAt)}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#FAF9F6] border border-slate-200 p-4">
                  <p className="text-[11px] font-semibold text-slate-500">Recolocados</p>
                  <p className="text-2xl font-bold text-[#0B1F36] mt-1">{clientReport.metrics?.totalPlaced ?? 0}</p>
                </div>
                <div className="rounded-xl bg-[#FAF9F6] border border-slate-200 p-4">
                  <p className="text-[11px] font-semibold text-slate-500">Tasa de éxito</p>
                  <p className="text-2xl font-bold text-teal-700 mt-1">
                    {clientReport.metrics?.placementRatePct !== null && clientReport.metrics?.placementRatePct !== undefined
                      ? `${clientReport.metrics.placementRatePct}%`
                      : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF9F6] border border-slate-200 p-4">
                  <p className="text-[11px] font-semibold text-slate-500">Días promedio</p>
                  <p className="text-2xl font-bold text-[#0B1F36] mt-1">
                    {clientReport.metrics?.avgDaysInProgram ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF9F6] border border-slate-200 p-4">
                  <p className="text-[11px] font-semibold text-slate-500">Satisfacción</p>
                  <p className="text-2xl font-bold text-[#0B1F36] mt-1">
                    {clientReport.metrics?.avgSatisfaction ? `${clientReport.metrics.avgSatisfaction}/5` : '—'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-bold text-[#0B1F36]">
                  Participantes que autorizaron compartir su nombre ({clientReport.authorizedParticipants?.length || 0})
                </h4>
                {clientReport.metrics?.anonymousCount > 0 && (
                  <p className="text-xs text-slate-500">
                    + {clientReport.metrics.anonymousCount} participante(s) adicionales contados de forma anónima dentro de las métricas agregadas.
                  </p>
                )}
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3.5 py-2 font-semibold">Nombre</th>
                        <th className="px-3.5 py-2 font-semibold">Ruta</th>
                        <th className="px-3.5 py-2 font-semibold">Días en ELVIA</th>
                        <th className="px-3.5 py-2 font-semibold">Mes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(clientReport.authorizedParticipants || []).length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3.5 py-4 text-center text-slate-400">
                            Solo registros agregados anónimos en esta cohorte.
                          </td>
                        </tr>
                      ) : clientReport.authorizedParticipants.map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-3.5 py-2 font-semibold text-[#0B1F36]">{row.displayName}</td>
                          <td className="px-3.5 py-2 text-slate-600">{OUTCOME_LABELS[row.outcomeType] || row.outcomeType}</td>
                          <td className="px-3.5 py-2 text-slate-700">{row.daysInProgram ?? '—'}</td>
                          <td className="px-3.5 py-2 text-slate-500">{row.placedMonth || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
