// pages/PlanSemanalBrechas.jsx — Menú "Brechas y Horario":
// Centraliza horario semanal, horas recomendadas según brechas de Competencias 2.0,
// "Mi Semana" accionable y checklist 30d por competencia.
import { useState, useEffect, useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import {
  CalendarCheck, Clock, Target, ArrowRight, CheckCircle, SlidersHorizontal, ArrowsClockwise,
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
  const [showInlineAssessment, setShowInlineAssessment] = useState(false)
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
      // mantener estado previo si falla recarga puntual
    } finally {
      setLoadingComp(false)
    }
  }, [refreshJpData])

  const openInlineAssessment = useCallback(() => {
    setShowInlineAssessment(true)
    setTimeout(() => {
      assessmentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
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
  const closureSummary = summarizeGapClosures(scores, actionProgress)
  const recHours = computeRecommendedWeeklyHours(scores)
  const configuredHours = Object.values(semanaData?.bloques || {}).filter(Boolean).length * 2
  const hoursUnit = t('competencies.results.recommendedHours.hoursUnit', 'h/sem')

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Cabecera ejecutiva */}
      <header className="bg-[#0B1F36] text-white rounded-2xl p-6 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00B4B8]">
              <CalendarCheck size={15} weight="duotone" />
              {t('weeklyHub.eyebrow', 'Seguimiento · Brechas y Horario')}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-white">
              {t('weeklyHub.title', 'Tu plan semanal de cierre de brechas y búsqueda')}
            </h1>
            <p className="text-sm text-white/80 max-w-2xl leading-relaxed">
              {t('weeklyHub.subtitle', 'Combina las horas recomendadas para cerrar tus brechas de Competencias 2.0 con tus bloques semanales de búsqueda activa.')}
            </p>
          </div>
        </div>

        {/* Métricas sugeridas vs configuradas */}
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

      {/* Mi Semana accionable */}
      <WeeklyFocusCard
        embeddedInSchedule
        refreshKey={refreshKey}
        onSelectCompetency={(compId) => {
          const found = scores.find((s) => s.id === compId)
          if (found) setSelectedComp(found)
        }}
        onOpenAssessment={openInlineAssessment}
      />

      {/* Planes de acción por brecha */}
      <section className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EBF8F8] border border-[#00B4B8]/25 flex items-center justify-center shrink-0">
              <Target size={18} weight="duotone" className="text-[#007A7D]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-[#0B1F36]">
                {t('weeklyHub.gapsTitle', 'Planes de acción por competencia (30 días)')}
              </h2>
              <p className="text-xs text-[#64748B]">
                {t('weeklyHub.gapsSubtitle', 'Abre cualquier competencia para marcar acciones completadas, agregar evidencias o practicar preguntas STAR.')}
              </p>
              {sortedScores.length > 0 && closureSummary.gapCompetencies > 0 && (
                <p className="text-xs font-semibold text-[#007A7D] mt-1 tabular-nums">
                  {t('weeklyHub.closureSummary', {
                    closed: closureSummary.closedGaps,
                    total: closureSummary.gapCompetencies,
                    gain: closureSummary.avgProjectedGain.toFixed(1),
                    defaultValue: `${closureSummary.closedGaps}/${closureSummary.gapCompetencies} brechas cerradas · avance proyectado prom. +${closureSummary.avgProjectedGain.toFixed(1)} pts`,
                  })}
                </p>
              )}
            </div>
          </div>

          {sortedScores.length > 0 && (
            <button
              type="button"
              onClick={() => (showInlineAssessment ? setShowInlineAssessment(false) : openInlineAssessment())}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#EBF8F8] text-xs font-semibold text-[#0B1F36] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <ArrowsClockwise size={14} weight="bold" className="text-[#007A7D]" />
              {showInlineAssessment
                ? t('weeklyHub.hideAssessmentCta', 'Ocultar evaluación')
                : t('weeklyHub.reassessHereCta', 'Re-evaluar aquí')}
            </button>
          )}
        </div>

        {loadingComp ? (
          <div className="h-24 rounded-xl bg-[#FAF9F6] animate-pulse" />
        ) : sortedScores.length === 0 ? (
          <div className="rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/10 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#0B1F36]">
                {t('weeklyHub.noAssessmentTitle', 'Aún no has completado Competencias 2.0')}
              </p>
              <p className="text-xs text-[#4A5B6D] mt-0.5">
                {t('weeklyHub.noAssessmentBody', 'Realiza tu evaluación objetiva aquí mismo para personalizar tus brechas y horas recomendadas.')}
              </p>
            </div>
            <button
              type="button"
              onClick={openInlineAssessment}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1F36] hover:bg-[#133252] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              {t('weeklyHub.evalHereCta', 'Evaluar Competencias 2.0 aquí')}
              <ArrowRight size={14} weight="bold" />
            </button>
          </div>
        ) : (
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
                      {closure.projectedGain > 0 && (
                        <p className="text-[11px] font-semibold text-[#007A7D] mt-0.5 tabular-nums">
                          {t('weeklyHub.projectedGainChip', {
                            score: closure.projectedScore.toFixed(1),
                            gain: closure.projectedGain.toFixed(1),
                            defaultValue: `→ ${closure.projectedScore.toFixed(1)}/10 (+${closure.projectedGain.toFixed(1)})`,
                          })}
                        </p>
                      )}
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
        )}

        {showInlineAssessment && (
          <div ref={assessmentSectionRef} className="pt-4 mt-2 border-t border-[#0B1F36]/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0B1F36]">
                {t('weeklyHub.inlineAssessmentTitle', 'Evaluación Competencias 2.0 (sin salir de Brechas y Horario)')}
              </h3>
              <button
                type="button"
                onClick={() => setShowInlineAssessment(false)}
                className="text-xs font-semibold text-[#64748B] hover:text-[#0B1F36] px-2.5 py-1 rounded-lg hover:bg-[#FAF9F6] cursor-pointer"
              >
                {t('weeklyHub.hideAssessmentCta', 'Ocultar evaluación')}
              </button>
            </div>
            <CompetenciesSection
              data={jpData?.autoconocimiento || {}}
              perfilData={jpData?.perfil || {}}
              userId={user?.id}
              canOpenWeeklyHub={false}
              onAssessmentComplete={async () => {
                await reloadAssessment()
                setShowInlineAssessment(false)
              }}
            />
          </div>
        )}
      </section>

      {/* Horario semanal editable */}
      <section className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-2.5 pb-3 border-b border-[#0B1F36]/10">
          <div className="w-9 h-9 rounded-xl bg-[#F4F8FB] border border-[#0B1F36]/10 flex items-center justify-center shrink-0">
            <SlidersHorizontal size={18} weight="duotone" className="text-[#0B1F36]" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#0B1F36]">
              {t('weeklyHub.scheduleTitle', 'Configura tu horario semanal')}
            </h2>
            <p className="text-xs text-[#64748B]">
              {t('weeklyHub.scheduleSubtitle', 'Selecciona tus bloques de 2 horas disponibles y ELVIA actualizará automáticamente tu rutina de Mi Semana.')}
            </p>
          </div>
        </div>
        <PilarSemana
          data={semanaData}
          onChange={handleSemanaChange}
          onSave={handleSemanaSave}
          justSaved={justSaved}
          refreshKey={refreshKey}
          hideEmbeddedWeeklyPlan
        />
      </section>

      {selectedComp && (
        <CompetencyDetailModal
          competency={selectedComp}
          assessmentId={assessment?.id || null}
          actionProgress={actionProgress}
          onToggleAction={handleToggleAction}
          bandLabel={assessment?.bandMeta?.label || ''}
          onRequestReassessment={openInlineAssessment}
          onClose={() => setSelectedComp(null)}
        />
      )}
    </div>
  )
}
