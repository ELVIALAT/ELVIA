// features/career-project/components/DashboardResumen.jsx
// Hub minimalista de 6 cajas (DESIGN.md: 85% #FAF9F6/#FFFFFF, 12% #0B1F36, 3% #00B4B8/#007A7D).
// Cero texto redundante en reposo; descripción "Qué harás" + "Resultado" al pasar el cursor o tocar "?".
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  Check,
  Folders,
  Lock,
  Question,
  X,
} from '@phosphor-icons/react'
import { PILARES } from '../constants'
import { calcularPorPilar } from '../../../utils/progresoLaboral'

const ESTIMATED_MINUTES = {
  perfil: 4,
  autoconocimiento: 8,
  recursos: 4,
  semana: 2,
  oferta: 6,
  documentos: 3,
}

const DEFAULT_GUIDES = {
  perfil: {
    what: 'Define tu identidad, compensación actual e industrias objetivo.',
    result: 'Calibra el nivel exacto de tus competencias y salario.',
  },
  autoconocimiento: {
    what: 'Combina tus hard skills con una prueba situacional WEF 2027.',
    result: 'Detecta brechas reales y genera preguntas STAR.',
  },
  recursos: {
    what: 'Organiza tu colchón líquido, ingresos y gastos en 3 pasos.',
    result: 'Calcula tu oxígeno financiero (Runway) en privacidad.',
  },
  semana: {
    what: 'Elige tus días y bloques de 2 horas para tu búsqueda.',
    result: 'Arma tu rutina semanal equilibrando brechas y vacantes.',
  },
  oferta: {
    what: 'Responde 4 preguntas clave de propósito y posicionamiento.',
    result: 'Crea la base de tu CV Harvard y LinkedIn® Pro.',
  },
  documentos: {
    what: 'Sube tu CV actual o crea tu versión Harvard compatible ATS.',
    result: 'Deja listo tu CV maestro para comparar con vacantes.',
  },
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
  const [pinnedId, setPinnedId] = useState(null)

  const porPilar = calcularPorPilar(data || {}, perfil)
  const completedCount = PILARES.filter((p) => (porPilar[p.id] || 0) >= 100).length
  const recommendedPilarId = PILARES.find((p) => (porPilar[p.id] || 0) < 100)?.id || null

  const togglePin = (e, id) => {
    e.stopPropagation()
    setPinnedId((prev) => (prev === id ? null : id))
  }

  return (
    <section aria-label={t('dashboard.pillarsTitle', '6 Pilares del proyecto')} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#64748B]">
          {t('hub.guideHint', 'Pasa el cursor sobre cualquier tarjeta o toca "?" para ver qué construirás en esa sección.')}
        </p>
        <span className="text-xs font-semibold text-[#007A7D] tabular-nums">
          {t('hub.completedSummary', {
            done: completedCount,
            total: PILARES.length,
            defaultValue: `${completedCount} de ${PILARES.length} pilares completos`,
          })}
        </span>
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
          const isPinned = pinnedId === p.id
          const stepNum = String(idx + 1).padStart(2, '0')
          const estMin = ESTIMATED_MINUTES[p.id] || 4
          const fallbackGuide = DEFAULT_GUIDES[p.id] || { what: '', result: '' }
          const guideWhat = t(`hub.guides.${p.id}.what`, fallbackGuide.what)
          const guideResult = t(`hub.guides.${p.id}.result`, fallbackGuide.result)

          const ctaLabel = isComplete
            ? t('hub.cta.review', 'Revisar')
            : isStarted
            ? t('hub.cta.continue', 'Continuar')
            : t('hub.cta.start', 'Comenzar')

          const railColor = isComplete ? '#007A7D' : isRecommended ? '#00B4B8' : '#0B1F36'

          return (
            <article
              key={p.id}
              data-pilar={p.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(p.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(p.id)
                }
              }}
              className={`group relative overflow-hidden rounded-2xl bg-white p-5 min-h-[224px] flex flex-col justify-between cursor-pointer select-none transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4B8] ${
                isFocused
                  ? 'border border-[#0B1F36] ring-2 ring-[#00B4B8]/30 shadow-md'
                  : isRecommended
                  ? 'border border-[#0B1F36]/30 shadow-sm hover:shadow-md'
                  : 'border border-[#0B1F36]/10 hover:border-[#0B1F36]/25 hover:shadow-sm'
              }`}
            >
              {/* Acento quirúrgico superior solo para el siguiente paso recomendado */}
              {isRecommended && (
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#00B4B8]" aria-hidden="true" />
              )}

              {/* Fila superior minimalista: número, icono fino y botón ? */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      isRecommended || isComplete ? 'text-[#007A7D]' : 'text-[#64748B]'
                    }`}
                  >
                    {stepNum}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/10 flex items-center justify-center text-[#0B1F36] shrink-0">
                    <Icon size={18} weight="duotone" />
                  </div>
                </div>

                <button
                  type="button"
                  data-help-toggle={p.id}
                  onClick={(e) => togglePin(e, p.id)}
                  aria-label={t('hub.helpButtonAria', {
                    title: t(`pillars.${p.id}.label`, p.label),
                    defaultValue: `Ver qué harás en ${t(`pillars.${p.id}.label`, p.label)}`,
                  })}
                  aria-pressed={isPinned}
                  className={`relative z-20 min-w-[38px] min-h-[38px] w-9 h-9 rounded-full border flex items-center justify-center text-xs font-bold transition-colors cursor-pointer ${
                    isPinned
                      ? 'bg-white text-[#0B1F36] border-white shadow-xs'
                      : 'bg-[#FAF9F6] text-[#4A5B6D] border-[#0B1F36]/15 hover:border-[#00B4B8] hover:text-[#007A7D] group-hover:bg-white/15 group-hover:border-white/30 group-hover:text-white'
                  }`}
                >
                  {isPinned ? <X size={14} weight="bold" /> : <Question size={16} weight="bold" />}
                </button>
              </div>

              {/* Centro limpio (cero texto redundante en reposo) */}
              <div className="my-4">
                <h2 className="text-[17px] font-bold text-[#0B1F36] tracking-tight leading-snug">
                  {t(`pillars.${p.id}.label`, p.label)}
                </h2>
                <div className="mt-1.5 min-h-[20px]">
                  {isComplete ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007A7D]">
                      <Check size={14} weight="bold" />
                      {t('hub.status.completed', 'Completado')}
                    </span>
                  ) : isRecommended ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007A7D]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#00B4B8] shrink-0" />
                      {t('hub.recommendedWithTime', {
                        minutes: estMin,
                        defaultValue: `Siguiente paso · ~${estMin} min`,
                      })}
                    </span>
                  ) : isStarted ? (
                    <span className="text-xs font-medium text-[#007A7D] tabular-nums">
                      {t('hub.inProgressWithTime', {
                        pct: v,
                        minutes: estMin,
                        defaultValue: `En progreso ${v}% · ~${estMin} min`,
                      })}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-[#64748B]">
                      {t('hub.pendingWithTime', {
                        minutes: estMin,
                        defaultValue: `Pendiente · ~${estMin} min`,
                      })}
                    </span>
                  )}
                </div>
              </div>

              {/* Riel inferior limpio */}
              <div className="space-y-2.5">
                <div className="h-[2px] bg-[#0B1F36]/10 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${v}%`, background: railColor }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#64748B] tabular-nums font-medium">{v}%</span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold transition-transform group-hover:translate-x-0.5 ${
                      isRecommended || isComplete ? 'text-[#007A7D]' : 'text-[#0B1F36]'
                    }`}
                  >
                    <span>{ctaLabel}</span>
                    <ArrowRight size={13} weight="bold" />
                  </span>
                </div>
              </div>

              {/* Capa de descripción sin compresión (hover en desktop o pin con ?) */}
              <div
                data-help-panel={p.id}
                className={`absolute inset-0 z-10 bg-[#0B1F36] text-white p-5 flex flex-col justify-between gap-2.5 transition-opacity duration-200 ${
                  isPinned
                    ? 'opacity-100 pointer-events-auto'
                    : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto'
                }`}
              >
                <div className="pr-11">
                  <span className="text-[11px] font-semibold text-[#00B4B8] tabular-nums">
                    {stepNum} · {t('hub.estimatedTime', { minutes: estMin, defaultValue: `~${estMin} min` })}
                  </span>
                  <h3 className="text-base font-bold text-white mt-0.5 leading-snug">
                    {t(`pillars.${p.id}.label`, p.label)}
                  </h3>
                </div>

                <div className="space-y-2 text-xs leading-[1.45]">
                  <p className="text-white/90">
                    <strong className="font-semibold text-white">{t('hub.guideWhatLabel', 'Qué harás:')}</strong>{' '}
                    {guideWhat}
                  </p>
                  <p className="text-[#9EE7E9]">
                    <strong className="font-semibold">{t('hub.guideResultLabel', 'Resultado:')}</strong>{' '}
                    {guideResult}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-white/15 text-xs shrink-0">
                  <span className="text-white/70">{t('hub.clickToOpen', 'Clic para abrir')}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#00B4B8]">
                    <span>{ctaLabel}</span>
                    <ArrowRight size={13} weight="bold" />
                  </span>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {/* Franja inferior transversal: Mis Documentos */}
      {pct === 100 ? (
        <Link
          to="/mis-cvs"
          className="min-h-[48px] flex items-center justify-between bg-[#0B1F36] hover:bg-[#133256] rounded-xl px-5 py-3.5 transition-colors shadow-xs"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Folders size={18} weight="duotone" className="text-[#00B4B8] shrink-0" />
            <span className="text-sm font-semibold text-white">{t('dashboard.myDocs', 'Mis Documentos')}</span>
            <span className="text-xs text-white/75 hidden sm:inline truncate">
              {t('dashboard.myDocsUnlockedSub', '· Tu CV Inicial y materiales de candidatura')}
            </span>
          </div>
          <ArrowRight size={16} weight="bold" className="text-[#00B4B8] shrink-0" />
        </Link>
      ) : (
        <div
          title={t('dashboard.myDocsLockedTitle', 'Completa tu perfil al 100% para acceder a Mis Documentos')}
          className="min-h-[48px] flex items-center justify-between bg-white border border-[#0B1F36]/10 rounded-xl px-5 py-3.5"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Lock size={17} weight="duotone" className="text-[#64748B] shrink-0" />
            <div className="min-w-0">
              <span className="text-sm font-semibold text-[#0B1F36]">{t('dashboard.myDocs', 'Mis Documentos')}</span>
              <span className="text-xs text-[#64748B] ml-2 hidden sm:inline">
                {t('dashboard.myDocsLockedSub', '· Disponible cuando tu perfil esté al 100%')}
              </span>
            </div>
          </div>
          <span className="text-xs font-medium text-[#64748B] tabular-nums shrink-0">
            {t('hub.remainingPct', {
              pct: Math.max(0, 100 - (Number(pct) || 0)),
              defaultValue: `${Math.max(0, 100 - (Number(pct) || 0))}% restante`,
            })}
          </span>
        </div>
      )}
    </section>
  )
}
