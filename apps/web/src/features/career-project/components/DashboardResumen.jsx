// features/career-project/components/DashboardResumen.jsx
// Hub de 6 cajas (2x3 en desktop, 1 columna en móvil) para /proyecto-laboral.
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  CheckCircle,
  Clock,
  Folders,
  Lock,
} from '@phosphor-icons/react'
import { PILARES } from '../constants'
import { calcularPorPilar } from '../../../utils/progresoLaboral'
import { calcularResumenFinanciero, normalizeFinanzas } from '../../finance/calculos'

const ESTIMATED_MINUTES = {
  perfil: 4,
  autoconocimiento: 8,
  recursos: 4,
  semana: 2,
  oferta: 6,
  documentos: 3,
}

function buildPillarSummary(pilarId, data, perfil, t) {
  if (pilarId === 'perfil') {
    const dp = data?.perfil || {}
    const roles = Array.isArray(dp.niveles_cargo) ? dp.niveles_cargo.filter(Boolean) : []
    const areas = Array.isArray(dp.areas) ? dp.areas.filter(Boolean) : []
    const nombre = [perfil?.nombre1, perfil?.apellido1].filter(Boolean).join(' ')
    if (roles.length > 0 && areas.length > 0) {
      return `${roles[0]} · ${areas[0]}`
    }
    if (nombre && perfil?.pais) {
      return `${nombre} · ${perfil.pais}`
    }
    return t('hub.summaries.perfilEmpty', 'Define tu identidad, compensación y rol objetivo')
  }

  if (pilarId === 'autoconocimiento') {
    const auto = data?.autoconocimiento || {}
    const comp = auto.competencias_v2
    const hardCount = Array.isArray(auto.hard_skills) ? auto.hard_skills.length : 0
    if (comp?.completed_at && comp?.overall_fit_pct != null) {
      return t('hub.summaries.competenciesDone', {
        fit: comp.overall_fit_pct,
        hard: hardCount,
        defaultValue: `Ajuste WEF ${comp.overall_fit_pct}% · ${hardCount} hard skills`,
      })
    }
    if (hardCount > 0) {
      return t('hub.summaries.competenciesPartial', {
        hard: hardCount,
        defaultValue: `${hardCount} hard skills registradas · Falta evaluación WEF`,
      })
    }
    return t('hub.summaries.competenciesEmpty', 'Hard skills + evaluación objetiva de Power Skills e IA')
  }

  if (pilarId === 'recursos') {
    const finRaw = data?.finanzas
    if (finRaw?.optOut) {
      return t('hub.summaries.financesOptOut', 'Omitido por privacidad · Editable cuando lo desees')
    }
    if (finRaw?.completado) {
      const normalized = normalizeFinanzas(finRaw, data?.recursos, perfil?.pais_prestaciones || perfil?.pais || '')
      const res = calcularResumenFinanciero(normalized)
      if (res.flujoPositivoNormal) {
        return t('hub.summaries.financesPositive', 'Flujo positivo mensual confirmado')
      }
      if (res.runwayNormalMeses !== null) {
        return t('hub.summaries.financesRunway', {
          months: res.runwayNormalMeses,
          defaultValue: `Runway estimado: ${res.runwayNormalMeses} meses de oxígeno`,
        })
      }
    }
    return t('hub.summaries.recursosEmpty', 'Calcula tu runway, P&L personal y reserva segura')
  }

  if (pilarId === 'semana') {
    const sem = data?.semana || {}
    const blocks = Object.values(sem.bloques || {}).filter(Boolean).length
    const hours = blocks * 2
    if (hours > 0) {
      return t('hub.summaries.semanaDone', {
        hours,
        blocks,
        defaultValue: `${hours} h/sem comprometidas (${blocks} bloques)`,
      })
    }
    return t('hub.summaries.semanaEmpty', 'Define tus bloques semanales de búsqueda y brechas')
  }

  if (pilarId === 'oferta') {
    const oferta = String(data?.oferta?.oferta_valor || '').trim()
    if (oferta.length >= 20) {
      return oferta
    }
    return t('hub.summaries.ofertaEmpty', 'Estructura tu Ikigai y oferta diferencial para tu CV')
  }

  if (pilarId === 'documentos') {
    if (perfil?.cv_path) {
      return perfil.cv_filename || t('hub.summaries.docsDone', 'CV Inicial guardado en Mis Documentos')
    }
    return t('hub.summaries.docsEmpty', 'Sube o crea tu CV inicial en formato Harvard ATS')
  }

  return ''
}

export default function DashboardResumen({
  data,
  pct,
  onSelect,
  perfil,
  activePilar,
  sheetOpen = false,
}) {
  const { t } = useTranslation('career')
  const porPilar = calcularPorPilar(data || {}, perfil)

  const horasSem = Object.values((data?.semana?.bloques) || {}).filter(Boolean).length * 2
  const req = PILARES.filter((p) => p.id !== 'documentos')
  const finData = data?.finanzas
  const hasFinance = Boolean(finData && (finData.completado || finData.optOut || (finData.egresosFijos?.length > 0)))
  const costoMensual = (() => {
    if (hasFinance) {
      const f = normalizeFinanzas(finData, data?.recursos, perfil?.pais_prestaciones || perfil?.pais || '')
      const res = calcularResumenFinanciero(f)
      return res.totalEgresosNormal || 0
    }
    return (data?.recursos?.recursos || []).filter((r) => r.tengo).reduce((s, r) => s + (Number(r.costo) || 0), 0)
  })()
  const finCurrency = finData?.moneda || 'USD'
  const numIndustrias = (data?.perfil?.industrias_deseadas || []).length
  const totalReq = req.reduce((s, p) => s + porPilar[p.id] * p.weight, 0) / 100
  const maxReq = req.reduce((s, p) => s + p.weight, 0)
  const calidadCv = Math.round(totalReq / maxReq * 100)

  const estadoTxt =
    pct === 100 ? t('dashboard.status.complete', 'Estratega Completo') :
    pct >= 70   ? t('dashboard.status.veryAdvanced', 'Muy avanzado') :
    pct >= 40   ? t('dashboard.status.inProgress', 'En progreso') :
    pct > 0     ? t('dashboard.status.started', 'Iniciado') :
                  t('dashboard.status.notStarted', 'Sin inicio')

  const recommendedPilarId = PILARES.find((p) => (porPilar[p.id] || 0) < 100)?.id || null

  return (
    <section aria-label={t('dashboard.pillarsTitle', '6 Pilares del proyecto')} className="space-y-5">
      {/* Tira compacta de métricas ejecutivas */}
      <div className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3.5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-[#EBF8F8] text-[#007A7D] border border-[#00B4B8]/25">
              {estadoTxt}
            </span>
            <span className="text-xs text-slate-600 font-medium">
              {calidadCv >= 100
                ? t('dashboard.qualityComplete', 'Perfil al 100% — tu CV tendrá la máxima calidad. Genera tu CV Inicial cuando estés listo.')
                : t('hub.cvReadinessShort', {
                    pct: calidadCv,
                    defaultValue: `Insumo para tu CV: ${calidadCv}% de profundidad`,
                  })}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
            <div className="bg-[#FAF9F6] border border-slate-200/80 rounded-xl px-3 py-1.5">
              <p className="text-[11px] font-semibold text-slate-500">{t('dashboard.kpis.hoursPerWeek', 'Horas / sem')}</p>
              <p className="text-sm font-extrabold text-[#0B1F36] tabular-nums">{horasSem}h</p>
            </div>
            <div className="bg-[#FAF9F6] border border-slate-200/80 rounded-xl px-3 py-1.5">
              <p className="text-[11px] font-semibold text-slate-500">{t('dashboard.kpis.initialCv', 'CV Inicial')}</p>
              <p className={`text-sm font-extrabold ${perfil?.cv_path ? 'text-emerald-700' : 'text-amber-700'}`}>
                {perfil?.cv_path ? t('dashboard.kpis.cvGenerated', '✓ Generado') : t('dashboard.kpis.cvPending', 'Pendiente')}
              </p>
            </div>
            <div className="bg-[#FAF9F6] border border-slate-200/80 rounded-xl px-3 py-1.5">
              <p className="text-[11px] font-semibold text-slate-500">{t('dashboard.kpis.monthlyCost', 'Costo mensual')}</p>
              <p className="text-sm font-extrabold text-[#0B1F36] tabular-nums">
                {costoMensual > 0 ? `$${costoMensual.toLocaleString()} ${finCurrency}` : '$0'}
              </p>
            </div>
            <div className="bg-[#FAF9F6] border border-slate-200/80 rounded-xl px-3 py-1.5">
              <p className="text-[11px] font-semibold text-slate-500">{t('dashboard.kpis.industries', 'Industrias')}</p>
              <p className="text-sm font-extrabold text-[#0B1F36] tabular-nums">{numIndustrias}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Grilla 2x3 en desktop (1 columna en móvil) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {PILARES.map((p, idx) => {
          const Icon = p.icon
          const v = porPilar[p.id] || 0
          const isComplete = v >= 100
          const isStarted = v > 0 && v < 100
          const isRecommended = p.id === recommendedPilarId
          const isFocused = sheetOpen && activePilar === p.id
          const isDocs = p.id === 'documentos'
          const stepNum = String(idx + 1).padStart(2, '0')
          const estMin = ESTIMATED_MINUTES[p.id] || 4
          const summary = buildPillarSummary(p.id, data, perfil, t)

          const ctaLabel = isComplete
            ? t('hub.cta.review', 'Revisar')
            : isStarted
            ? t('hub.cta.continue', 'Continuar')
            : t('hub.cta.start', 'Comenzar')

          const statusBadge = isComplete
            ? {
                text: t('hub.status.completed', 'Completado'),
                cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
              }
            : isStarted
            ? {
                text: t('hub.status.inProgress', { pct: v, defaultValue: `En progreso ${v}%` }),
                cls: 'bg-[#EBF8F8] text-[#007A7D] border-[#00B4B8]/30',
              }
            : {
                text: t('hub.status.pending', 'Pendiente'),
                cls: 'bg-slate-100 text-slate-600 border-slate-200',
              }

          return (
            <button
              key={p.id}
              type="button"
              data-pilar={p.id}
              onClick={() => onSelect(p.id)}
              className={`group relative text-left flex flex-col justify-between rounded-2xl p-5 min-h-[196px] border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4B8] ${
                isFocused
                  ? 'bg-[#EBF8F8]/60 border-[#00B4B8] ring-2 ring-[#00B4B8]/30 shadow-md'
                  : isRecommended
                  ? 'bg-white border-2 border-[#00B4B8] shadow-sm hover:shadow-md'
                  : isComplete
                  ? 'bg-white border-emerald-200 hover:border-emerald-300 hover:shadow-sm'
                  : 'bg-white border-slate-200 hover:border-[#00B4B8]/60 hover:shadow-sm'
              }`}
            >
              <div>
                {/* Header de tarjeta: Número, Icono y Estado */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-xs font-black tabular-nums px-2 py-0.5 rounded-md ${
                        isRecommended
                          ? 'bg-[#00B4B8] text-white'
                          : isComplete
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#0B1F36] text-white'
                      }`}
                    >
                      {stepNum}
                    </span>
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isComplete
                          ? 'bg-emerald-50 text-emerald-700'
                          : isRecommended
                          ? 'bg-[#EBF8F8] text-[#007A7D]'
                          : 'bg-slate-100 text-[#0B1F36]'
                      }`}
                    >
                      <Icon size={17} weight={isComplete || isRecommended ? 'fill' : 'duotone'} />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {isRecommended && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#0B1F36] text-white">
                        {t('hub.recommendedBadge', 'Siguiente paso')}
                      </span>
                    )}
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusBadge.cls}`}>
                      {statusBadge.text}
                    </span>
                  </div>
                </div>

                {/* Título + Tiempo estimado */}
                <div className="flex items-baseline justify-between gap-2 mb-1.5">
                  <h2 className="text-base font-extrabold text-[#0B1F36] leading-snug">
                    {t(`pillars.${p.id}.label`, p.label)}
                  </h2>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 shrink-0">
                    <Clock size={12} weight="bold" />
                    {t('hub.estimatedTime', { minutes: estMin, defaultValue: `~${estMin} min` })}
                  </span>
                </div>

                {/* Resumen de 1 línea */}
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 min-h-[34px]">
                  {summary}
                </p>

                {p.clave && !isDocs && (
                  <p className="mt-1.5 text-[11px] font-bold text-[#007A7D]">
                    {t('dashboard.keyForCvBadge', '★ Clave para tu CV')}
                  </p>
                )}
              </div>

              {/* Barra de progreso + CTA inferior */}
              <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5">
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isComplete ? 'bg-emerald-600' : 'bg-[#00B4B8]'
                    }`}
                    style={{ width: `${v}%` }}
                  />
                </div>

                <div className="flex items-center justify-between min-h-[24px]">
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    {v}%
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-extrabold transition-transform group-hover:translate-x-0.5 ${
                      isRecommended
                        ? 'text-[#007A7D]'
                        : isComplete
                        ? 'text-emerald-700'
                        : 'text-[#0B1F36]'
                    }`}
                  >
                    {isComplete && <CheckCircle size={14} weight="fill" />}
                    <span>{ctaLabel}</span>
                    <ArrowRight size={13} weight="bold" />
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Botón transversal: Mis Documentos */}
      {pct === 100 ? (
        <Link
          to="/mis-cvs"
          className="min-h-[48px] flex items-center justify-between bg-[#0B1F36] hover:bg-[#133256] rounded-2xl px-5 py-3.5 transition-colors shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <Folders size={18} weight="fill" className="text-[#00B4B8]" />
            <span className="text-sm font-bold text-white">{t('dashboard.myDocs', 'Mis Documentos')}</span>
            <span className="text-xs text-slate-300 hidden sm:inline">
              {t('dashboard.myDocsUnlockedSub', '· Tu CV Inicial y materiales de candidatura')}
            </span>
          </div>
          <ArrowRight size={16} weight="bold" className="text-white" />
        </Link>
      ) : (
        <div
          title={t('dashboard.myDocsLockedTitle', 'Completa tu perfil al 100% para acceder a Mis Documentos')}
          className="min-h-[48px] flex items-center justify-between bg-white border border-slate-200 rounded-2xl px-5 py-3.5 opacity-80"
        >
          <div className="flex items-center gap-2.5">
            <Lock size={17} weight="bold" className="text-slate-400" />
            <span className="text-sm font-bold text-slate-600">{t('dashboard.myDocs', 'Mis Documentos')}</span>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {t('dashboard.myDocsLockedSub', '· Disponible cuando tu perfil esté al 100%')}
            </span>
          </div>
          <Lock size={14} className="text-slate-400" />
        </div>
      )}
    </section>
  )
}
