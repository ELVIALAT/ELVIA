// pages/PlanSemanalBrechas.jsx — Hub Ejecutivo "Brechas y Horario":
// 3 tarjetas serenas con hojas flotantes (role="dialog") para evitar muros de cajas
// y mantener al candidato enfocado sin sacarlo de su espacio semanal.
import { useState, useEffect, useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import {
  CalendarCheck, Clock, Target, ArrowRight, CheckCircle, SlidersHorizontal,
  ArrowsClockwise, X,
} from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { competenciesApi } from '../features/competencies/api'
import {
  computeRecommendedWeeklyHours,
  formatGap,
  getLevelBadgeStyle,
} from '../features/competencies/bandUtils'
import { computeGapClosure, summarizeGapClosures } from '../features/competencies/gapClosure'
import WeeklyFocusCard from '../features/competencies/WeeklyFocusCard'
import CompetencyDetailModal from '../features/competencies/CompetencyDetailModal'
import CompetenciesSection from '../features/competencies/CompetenciesSection'
import PilarSemana from '../features/career-project/components/PilarSemana'
import { careerProjectApi } from '../features/career-project/api'
import FeatureLocked from '../components/common/FeatureLocked'

function HubSheet({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      className="fixed inset-0 z-40 bg-[#0B1F36]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl border border-[#0B1F36]/10 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#0B1F36]/10 bg-[#FAF9F6]">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#0B1F36]">{title}</h2>
            {subtitle && <p className="text-xs text-[#4A5B6D] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#0B1F36]/10 text-[#4A5B6D] hover:bg-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X size={18} weight="bold" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {children}
        </div>
      </div>
    </div>
  )
}

export default function PlanSemanalBrechas() {
  const { t, i18n } = useTranslation('career')
  const { user } = useAuth()
  const { jpData, refreshJpData, featuresDesbloqueadas } = useProfile()

  const [assessment, setAssessment] = useState(null)
  const [actionProgress, setActionProgress] = useState([])
  const [loadingComp, setLoadingComp] = useState(true)
  const [selectedComp, setSelectedComp] = useState(null)
  const [semanaData, setSemanaData] = useState(() => jpData?.semana || {})
  const [justSaved, setJustSaved] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [activeSheet, setActiveSheet] = useState(null) // 'focus' | 'gaps' | 'schedule' | 'assessment' | null
  const assessmentSectionRef = useRef(null)

  useEffect(() => {
    if (jpData?.semana) setSemanaData(jpData.semana)
  }, [jpData?.semana])

  useEffect(() => {
    if (featuresDesbloqueadas === false) {
      setLoadingComp(false)
      return undefined
    }
    let active = true
    setLoadingComp(true)
    competenciesApi.getLatest()
      .then((res) => {
        if (!active) return
        setAssessment(res?.assessment || null)
        setActionProgress(Array.isArray(res?.actionProgress) ? res.actionProgress : [])
      })
      .catch(() => {
        if (active) setAssessment(null)
      })
      .finally(() => {
        if (active) setLoadingComp(false)
      })
    return () => { active = false }
  }, [i18n.language, featuresDesbloqueadas])

  const reloadAssessment = useCallback(async () => {
    setLoadingComp(true)
    try {
      const res = await competenciesApi.getLatest()
      setAssessment(res?.assessment || null)
      setActionProgress(Array.isArray(res?.actionProgress) ? res.actionProgress : [])
      await refreshJpData?.()
      setRefreshKey((k) => k + 1)
    } catch {
      // mantener estado previo
    } finally {
      setLoadingComp(false)
    }
  }, [refreshJpData])

  const openInlineAssessment = useCallback(() => {
    setActiveSheet('assessment')
  }, [])

  const handleToggleAction = useCallback(async (payload) => {
    const res = await competenciesApi.toggleAction(payload)
    const row = res?.progress || res
    if (row) {
      setActionProgress((prev) => {
        const filtered = prev.filter(
          (r) => !(r.competency_id === row.competency_id && r.action_key === row.action_key)
        )
        return [...filtered, row]
      })
    }
    setRefreshKey((k) => k + 1)
  }, [])

  const saveSemana = useCallback(async (nextSemana) => {
    if (!user?.id) return false
    const merged = { ...(jpData || {}), semana: nextSemana }
    try {
      sessionStorage.setItem(`jsp_${user.id}`, JSON.stringify(merged))
    } catch {
      // storage no crítico
    }
    const { error } = await careerProjectApi.saveJobSearchProfile(user.id, merged)
    if (error) {
      toast.error(t('page.errors.saveFailed', 'Error al guardar. Intenta nuevamente.'))
      return false
    }
    await refreshJpData()
    setRefreshKey((k) => k + 1)
    return true
  }, [user?.id, jpData, refreshJpData, t])

  const handleSemanaChange = useCallback((nextSemana) => {
    setSemanaData(nextSemana)
    saveSemana(nextSemana)
  }, [saveSemana])

  const handleSemanaSave = useCallback(async (finalSemana) => {
    setSemanaData(finalSemana)
    const ok = await saveSemana(finalSemana)
    if (ok) {
      setJustSaved(true)
      setTimeout(() => setJustSaved(false), 2500)
    }
  }, [saveSemana])

  if (featuresDesbloqueadas === false) {
    return (
      <FeatureLocked
        titulo={t('weeklyHub.locked.title', 'Desbloquea Brechas y Horario')}
        descripcion={t('weeklyHub.locked.description', 'Completa tu sección de Autoconocimiento al 100% para habilitar este tablero semanal.')}
        icono={<CalendarCheck size={40} className="text-on-surface-variant/60" />}
      />
    )
  }

  const scores = Array.isArray(assessment?.scores) ? assessment.scores : []
  const sortedScores = [...scores].sort(
    (a, b) => Number(a.gap) - Number(b.gap) || Number(a.score) - Number(b.score)
  )
  const topGaps = sortedScores.slice(0, 3)
  const closureSummary = summarizeGapClosures(scores, actionProgress)
  const recHours = computeRecommendedWeeklyHours(scores)
  const activeBlockKeys = Object.entries(semanaData?.bloques || {}).filter(([, v]) => Boolean(v)).map(([k]) => k)
  const configuredHours = activeBlockKeys.length * 2
  const hoursUnit = t('competencies.results.recommendedHours.hoursUnit', 'h/sem')
  const previewBlocks = activeBlockKeys.slice(0, 3).map((k) => k.replace('_', ' · '))

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Cabecera ejecutiva serena */}
      <header className="bg-[#0B1F36] text-white rounded-2xl p-6 sm:p-7 space-y-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00B4B8]">
            <CalendarCheck size={15} weight="duotone" />
            {t('weeklyHub.eyebrow', 'Seguimiento · Brechas y Horario')}
          </span>
          <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-white">
            {t('weeklyHub.title', 'Tu plan semanal de cierre de brechas y búsqueda')}
          </h1>
          <p className="text-sm text-white/80 max-w-2xl leading-relaxed">
            {t('weeklyHub.subtitle', 'Gestiona tu semana, tus brechas y tu horario en un solo lugar, sin saltar entre pantallas.')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="rounded-xl bg-[#132C4E] border border-white/10 p-3.5">
            <p className="text-[11px] text-white/70">
              {t('competencies.results.recommendedHours.gapLabel', 'Horas recomendadas · Brechas')}
            </p>
            <p className="text-xl font-bold text-[#00B4B8] tabular-nums mt-0.5">
              {scores.length > 0 ? `${recHours.gapHours} ${hoursUnit}` : `4–6 ${hoursUnit}`}
            </p>
          </div>
          <div className="rounded-xl bg-[#132C4E] border border-white/10 p-3.5">
            <p className="text-[11px] text-white/70">
              {t('competencies.results.recommendedHours.searchLabel', 'Horas recomendadas · Búsqueda')}
            </p>
            <p className="text-xl font-bold text-white tabular-nums mt-0.5">
              {scores.length > 0 ? `${recHours.searchHours} ${hoursUnit}` : `10–12 ${hoursUnit}`}
            </p>
          </div>
          <div className="rounded-xl bg-[#132C4E] border border-white/10 p-3.5">
            <p className="text-[11px] text-white/70">
              {t('weeklyHub.configuredLabel', 'Horario configurado actual')}
            </p>
            <p className="text-xl font-bold text-white tabular-nums mt-0.5 flex items-center gap-2">
              <Clock size={18} weight="duotone" className="text-[#00B4B8]" />
              {configuredHours} {hoursUnit}
            </p>
          </div>
        </div>
      </header>

      {/* Hub de 3 tarjetas limpias */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Tarjeta 1: Enfoque de Esta Semana */}
        <section className="bg-white border border-[#0B1F36]/10 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#00B4B8]/60 transition-colors">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#EBF8F8] text-[#007A7D] flex items-center justify-center shrink-0">
                <CalendarCheck size={20} weight="duotone" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#0B1F36]">
                  {t('weeklyHub.cards.focusTitle', 'Enfoque de Esta Semana')}
                </h2>
                <p className="text-xs text-[#64748B]">
                  {t('weeklyHub.cards.focusSubtitle', 'Próximos 3 bloques y check-ins')}
                </p>
              </div>
            </div>

            {previewBlocks.length > 0 ? (
              <ul className="space-y-1.5">
                {previewBlocks.map((label) => (
                  <li key={label} className="text-xs font-medium text-[#0B1F36] bg-[#FAF9F6] border border-[#0B1F36]/8 rounded-lg px-3 py-2 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00B4B8] shrink-0" />
                    <span className="truncate">{label}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#64748B] bg-[#FAF9F6] border border-[#0B1F36]/8 rounded-lg px-3 py-3 leading-relaxed">
                {t('weeklyHub.cards.focusEmpty', 'Configura tu horario para ver tus bloques semanales aquí.')}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setActiveSheet('focus')}
            className="min-h-[44px] w-full px-4 py-2 rounded-xl bg-[#0B1F36] hover:bg-[#133252] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {t('weeklyHub.cards.focusCta', 'Ver semana completa')}
            <ArrowRight size={14} weight="bold" />
          </button>
        </section>

        {/* Tarjeta 2: Mis Brechas y Plan 30 Días */}
        <section className="bg-white border border-[#0B1F36]/10 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#00B4B8]/60 transition-colors">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#F4F8FB] text-[#0B1F36] flex items-center justify-center shrink-0">
                <Target size={20} weight="duotone" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#0B1F36]">
                  {t('weeklyHub.cards.gapsTitle', 'Mis Brechas y Plan 30 Días')}
                </h2>
                <p className="text-xs text-[#64748B]">
                  {loadingComp
                    ? '…'
                    : sortedScores.length > 0
                      ? t('weeklyHub.closureSummaryShort', {
                          closed: closureSummary.closedGaps,
                          total: Math.max(closureSummary.gapCompetencies, 1),
                          defaultValue: `${closureSummary.closedGaps}/${closureSummary.gapCompetencies} brechas cerradas`,
                        })
                      : t('weeklyHub.noAssessmentTitle', 'Aún sin evaluación')}
                </p>
              </div>
            </div>

            {topGaps.length > 0 ? (
              <ul className="space-y-1.5">
                {topGaps.map((item) => {
                  const closure = computeGapClosure(item, actionProgress)
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedComp(item)}
                        className="w-full text-left text-xs bg-[#FAF9F6] hover:bg-[#EBF8F8] border border-[#0B1F36]/8 rounded-lg px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <span className="font-medium text-[#0B1F36] truncate">{item.name}</span>
                        <span className="text-[11px] font-bold text-[#007A7D] tabular-nums shrink-0">{closure.completedCount}/4</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-xs text-[#64748B] bg-[#FAF9F6] border border-[#0B1F36]/8 rounded-lg px-3 py-3 leading-relaxed">
                {t('weeklyHub.noAssessmentBody', 'Realiza tu evaluación objetiva aquí mismo para personalizar tus brechas y horas recomendadas.')}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => (sortedScores.length > 0 ? setActiveSheet('gaps') : openInlineAssessment())}
            className="min-h-[44px] w-full px-4 py-2 rounded-xl border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#EBF8F8] text-[#0B1F36] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {sortedScores.length > 0
              ? t('weeklyHub.cards.gapsCta', 'Gestionar brechas y micro-guías')
              : t('weeklyHub.evalHereCta', 'Evaluar Competencias 2.0 aquí')}
            <ArrowRight size={14} weight="bold" />
          </button>
        </section>

        {/* Tarjeta 3: Mi Horario Semanal */}
        <section className="bg-white border border-[#0B1F36]/10 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#00B4B8]/60 transition-colors">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/10 text-[#0B1F36] flex items-center justify-center shrink-0">
                <SlidersHorizontal size={20} weight="duotone" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#0B1F36]">
                  {t('weeklyHub.cards.scheduleTitle', 'Mi Horario Semanal')}
                </h2>
                <p className="text-xs text-[#64748B]">
                  {configuredHours} {hoursUnit} ({activeBlockKeys.length} bloques)
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/8 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#4A5B6D]">
                <span>{t('weeklyHub.configuredLabel', 'Configurado')}</span>
                <strong className="text-[#0B1F36] tabular-nums">{configuredHours} {hoursUnit}</strong>
              </div>
              <div className="flex items-center justify-between text-[#4A5B6D]">
                <span>{t('weeklyHub.cards.recommendedTotal', 'Meta sugerida')}</span>
                <strong className="text-[#007A7D] tabular-nums">
                  {scores.length > 0 ? `${recHours.totalHours} ${hoursUnit}` : `14–18 ${hoursUnit}`}
                </strong>
              </div>
              <div className="h-1.5 bg-[#0B1F36]/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#00B4B8] rounded-full transition-all"
                  style={{ width: `${Math.min(100, Math.round((configuredHours / Math.max(recHours.totalHours || 16, 1)) * 100))}%` }}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSheet('schedule')}
            className="min-h-[44px] w-full px-4 py-2 rounded-xl border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#EBF8F8] text-[#0B1F36] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {t('weeklyHub.cards.scheduleCta', 'Ajustar horario')}
            <ArrowRight size={14} weight="bold" />
          </button>
        </section>
      </div>

      {/* Sheet 1: Semana Completa accionable */}
      {activeSheet === 'focus' && (
        <HubSheet
          title={t('weeklyHub.cards.focusTitle', 'Enfoque de Esta Semana')}
          subtitle={t('weeklyHub.cards.focusSubtitle', 'Marca tus bloques completados y enfoca tus brechas prioritarias sin salir de aquí.')}
          onClose={() => setActiveSheet(null)}
        >
          <WeeklyFocusCard
            embeddedInSchedule
            refreshKey={refreshKey}
            onSelectCompetency={(compId) => {
              const found = scores.find((s) => s.id === compId)
              if (found) setSelectedComp(found)
            }}
            onOpenAssessment={openInlineAssessment}
          />
        </HubSheet>
      )}

      {/* Sheet 2: Mis Brechas y Plan 30 Días */}
      {activeSheet === 'gaps' && (
        <HubSheet
          title={t('weeklyHub.gapsTitle', 'Planes de acción por competencia (30 días)')}
          subtitle={t('weeklyHub.gapsSubtitle', 'Abre cualquier competencia para marcar acciones y leer su micro-guía aquí mismo.')}
          onClose={() => setActiveSheet(null)}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {sortedScores.length > 0 && closureSummary.gapCompetencies > 0 && (
                <p className="text-xs font-semibold text-[#007A7D] tabular-nums">
                  {t('weeklyHub.closureSummary', {
                    closed: closureSummary.closedGaps,
                    total: closureSummary.gapCompetencies,
                    gain: closureSummary.avgProjectedGain.toFixed(1),
                    defaultValue: `${closureSummary.closedGaps}/${closureSummary.gapCompetencies} brechas cerradas · avance proyectado prom. +${closureSummary.avgProjectedGain.toFixed(1)} pts`,
                  })}
                </p>
              )}
              <button
                type="button"
                onClick={openInlineAssessment}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#EBF8F8] text-xs font-semibold text-[#0B1F36] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowsClockwise size={14} weight="bold" className="text-[#007A7D]" />
                {t('weeklyHub.reassessHereCta', 'Re-evaluar aquí')}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sortedScores.map((item) => {
                const badge = getLevelBadgeStyle(item.level)
                const closure = computeGapClosure(item, actionProgress)
                const compClosed = closure.completedCount >= 4
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedComp(item)}
                    className={`text-left rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 cursor-pointer ${
                      compClosed
                        ? 'border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50/70'
                        : 'border-[#0B1F36]/10 bg-[#FAF9F6] hover:bg-[#F4F8FB] hover:border-[#00B4B8]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0B1F36] leading-snug">{item.name}</p>
                        <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                          {Number(item.score).toFixed(1)}/10 vs {Number(item.expected).toFixed(1)}/10 ({formatGap(item.gap)})
                        </p>
                      </div>
                      {compClosed ? (
                        <span className="shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border bg-emerald-100 text-emerald-800 border-emerald-200">
                          {t('weeklyHub.gapClosedBadge', 'Cerrada (4/4)')}
                        </span>
                      ) : (
                        <span className={`shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badge.bg} ${badge.text} ${badge.border}`}>
                          {t(`competencies.levels.${item.level}`, item.level)}
                        </span>
                      )}
                    </div>
                    <div className="w-full h-1.5 bg-[#0B1F36]/10 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${compClosed ? 'bg-emerald-500' : 'bg-[#00B4B8]'}`}
                        style={{ width: `${closure.pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-[#0B1F36]/10">
                      <span className={`inline-flex items-center gap-1 font-medium tabular-nums ${compClosed ? 'text-emerald-700' : 'text-[#007A7D]'}`}>
                        <CheckCircle size={14} weight={compClosed ? 'fill' : 'duotone'} />
                        {closure.completedCount}/4
                      </span>
                      <span className="text-[#0B1F36] font-semibold inline-flex items-center gap-1">
                        {t('competencies.table.detailsBtn', 'Detalles')}
                        <ArrowRight size={12} weight="bold" />
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </HubSheet>
      )}

      {/* Sheet 3: Ajustar Horario Semanal */}
      {activeSheet === 'schedule' && (
        <HubSheet
          title={t('weeklyHub.scheduleTitle', 'Configura tu horario semanal')}
          subtitle={t('weeklyHub.scheduleSubtitle', 'Selecciona tus bloques de 2 horas disponibles y ELVIA actualizará automáticamente tu rutina.')}
          onClose={() => setActiveSheet(null)}
        >
          <PilarSemana
            data={semanaData}
            onChange={handleSemanaChange}
            onSave={handleSemanaSave}
            justSaved={justSaved}
            refreshKey={refreshKey}
            hideEmbeddedWeeklyPlan
          />
        </HubSheet>
      )}

      {/* Sheet 4: Evaluación Inline sin salir */}
      {activeSheet === 'assessment' && (
        <HubSheet
          title={t('weeklyHub.inlineAssessmentTitle', 'Evaluación Competencias 2.0')}
          onClose={() => setActiveSheet(null)}
        >
          <div ref={assessmentSectionRef}>
            <CompetenciesSection
              data={jpData?.autoconocimiento || {}}
              perfilData={jpData?.perfil || {}}
              userId={user?.id}
              canOpenWeeklyHub={false}
              onAssessmentComplete={async () => {
                await reloadAssessment()
                setActiveSheet('gaps')
              }}
            />
          </div>
        </HubSheet>
      )}

      {selectedComp && (
        <CompetencyDetailModal
          competency={selectedComp}
          assessmentId={assessment?.id || null}
          actionProgress={actionProgress}
          onToggleAction={handleToggleAction}
          bandLabel={assessment?.bandMeta?.label || ''}
          onRequestReassessment={openInlineAssessment}
          stayInHub
          onClose={() => setSelectedComp(null)}
        />
      )}
    </div>
  )
}
