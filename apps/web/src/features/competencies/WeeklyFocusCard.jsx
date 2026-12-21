// features/competencies/WeeklyFocusCard.jsx
// Tarjeta "Mi Semana" en Dashboard: transforma Horario Semanal + Brechas de Competencias 2.0
// en bloques accionables con checkboxes persistentes y accesos directos (Guía 5m, STAR, Mentor IA).
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import {
  CalendarCheck, CheckCircle, Circle, BookOpen,
  MicrophoneStage, ChatCircle, ArrowRight, SlidersHorizontal,
} from '@phosphor-icons/react'
import { competenciesApi } from './api'

export default function WeeklyFocusCard({
  embeddedInSchedule = false,
  refreshKey = 0,
  onSelectCompetency = null,
  onOpenAssessment = null,
} = {}) {
  const { t, i18n } = useTranslation('dashboard')
  const navigate = useNavigate()
  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [updatingKey, setUpdatingKey] = useState(null)

  useEffect(() => {
    let active = true
    competenciesApi.getWeeklyPlan()
      .then((res) => { if (active) setPlan(res) })
      .catch(() => { if (active) setPlan(null) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [i18n.language, refreshKey])

  const handleToggleSlot = async (slot) => {
    if (!plan || updatingKey) return
    const nextCompleted = !slot.completed
    setUpdatingKey(slot.slotKey)

    // Optimistic update
    setPlan((prev) => {
      if (!prev) return prev
      const nextSlots = prev.slots.map((s) => (
        s.slotKey === slot.slotKey ? { ...s, completed: nextCompleted } : s
      ))
      return {
        ...prev,
        slots: nextSlots,
        completedCount: nextSlots.filter((s) => s.completed).length,
      }
    })

    try {
      await competenciesApi.toggleWeeklyCheck({
        weekKey: plan.weekKey,
        slotKey: slot.slotKey,
        category: slot.category,
        competencyId: slot.competencyId || null,
        completed: nextCompleted,
      })
    } catch (err) {
      // Revertir en caso de error
      setPlan((prev) => {
        if (!prev) return prev
        const nextSlots = prev.slots.map((s) => (
          s.slotKey === slot.slotKey ? { ...s, completed: !nextCompleted } : s
        ))
        return {
          ...prev,
          slots: nextSlots,
          completedCount: nextSlots.filter((s) => s.completed).length,
        }
      })
      toast.error(err.message || t('weeklyFocus.toggleError', 'No pudimos actualizar tu bloque.'))
    } finally {
      setUpdatingKey(null)
    }
  }

  const handleOpenStar = (slot) => {
    const qs = Array.isArray(slot.starQuestions) ? slot.starQuestions : []
    const qText = qs.map((q, i) => `${i + 1}. ${q}`).join('\n')
    sessionStorage.setItem('entrevista_prefill', JSON.stringify({
      empresa: '',
      cargo: slot.title,
      descripcion: [slot.actionText, qText].filter(Boolean).join('\n\n'),
      assessmentId: plan?.assessmentId || null,
      competencyId: slot.competencyId || null,
    }))
    const qp = new URLSearchParams()
    if (slot.competencyId) qp.set('competency', slot.competencyId)
    if (plan?.assessmentId) qp.set('assessment', plan.assessmentId)
    const queryStr = qp.toString()
    navigate(queryStr ? `/entrevista?${queryStr}` : '/entrevista')
  }

  const handleOpenMentor = (slot) => {
    window.dispatchEvent(new CustomEvent('elvia:open-mentor', {
      detail: { prompt: slot.mentorPrompt || slot.actionText },
    }))
  }

  if (loading) {
    return (
      <section className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-2xl p-5 sm:p-6">
        <div className="h-5 w-48 bg-slate-100 rounded animate-pulse mb-3" />
        <div className="h-16 bg-[#FAF9F6] rounded-xl animate-pulse" />
      </section>
    )
  }

  if (!plan || !Array.isArray(plan.slots) || plan.slots.length === 0) {
    return null
  }

  const pct = plan.totalCount > 0 ? Math.round((plan.completedCount / plan.totalCount) * 100) : 0

  return (
    <section
      className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-2xl p-5 sm:p-6 space-y-4 overflow-x-clip"
      aria-labelledby="weekly-focus-heading"
    >
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#0B1F36]/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EBF8F8] border border-[#00B4B8]/25 flex items-center justify-center shrink-0">
            <CalendarCheck size={20} weight="duotone" className="text-[#007A7D]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EBF8F8] text-[#007A7D]">
                {plan.weekKey}
              </span>
              <span className="text-xs font-semibold text-[#0B1F36] tabular-nums">
                {t('weeklyFocus.progressCounter', {
                  done: plan.completedCount,
                  total: plan.totalCount,
                  defaultValue: `${plan.completedCount}/${plan.totalCount} bloques completados`,
                })}
              </span>
            </div>
            <h2 id="weekly-focus-heading" className="text-base sm:text-lg font-semibold text-[#0B1F36] mt-1">
              {t('weeklyFocus.title', 'Mi Semana de Enfoque y Cierre de Brechas')}
            </h2>
            <p className="text-xs text-[#64748B]">
              {plan.hasConfiguredSchedule
                ? t('weeklyFocus.configuredSub', {
                    hours: plan.totalHoursConfigured,
                    defaultValue: `Basado en tu Horario Semanal (${plan.totalHoursConfigured} h/semana) y tu evaluación Competencias 2.0.`,
                  })
                : t('weeklyFocus.suggestedSub', 'Rutina sugerida de arranque — personaliza tus días y horarios en Proyecto Laboral.')}
            </p>
          </div>
        </div>

        {!embeddedInSchedule && (
          <Link
            to="/plan-semanal"
            className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#F4F8FB] text-xs font-semibold text-[#0B1F36] inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <SlidersHorizontal size={15} weight="duotone" className="text-[#007A7D]" />
            {t('weeklyFocus.editSchedule', 'Editar horario semanal')}
          </Link>
        )}
      </div>

      {/* Barra de progreso */}
      <div className="h-1.5 bg-[#0B1F36]/10 rounded-full overflow-hidden">
        <div
          className="h-full bg-[#00B4B8] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Lista de bloques */}
      <div className="space-y-2.5">
        {plan.slots.map((slot) => {
          const isGap = slot.category === 'gap_focus'
          const badgeLabel = isGap
            ? t('weeklyFocus.badges.gap_focus', 'Foco de Brecha')
            : slot.category === 'cv_linkedin'
              ? t('weeklyFocus.badges.cv_linkedin', 'CV y LinkedIn® Pro')
              : t('weeklyFocus.badges.job_search', 'Vacantes y Red')

          return (
            <div
              key={slot.slotKey}
              className={`rounded-xl border p-3.5 sm:p-4 transition-colors ${
                slot.completed
                  ? 'bg-[#FAF9F6] border-[#00B4B8]/30'
                  : 'bg-[#FFFFFF] border-[#0B1F36]/10'
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={slot.completed}
                  aria-label={slot.title}
                  disabled={updatingKey === slot.slotKey}
                  onClick={() => handleToggleSlot(slot)}
                  className="min-h-[44px] min-w-[44px] -m-1.5 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {slot.completed
                    ? <CheckCircle size={22} weight="fill" className="text-[#007A7D]" />
                    : <Circle size={22} weight="regular" className="text-[#64748B] hover:text-[#0B1F36]" />}
                </button>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      isGap
                        ? 'bg-[#EBF8F8] text-[#007A7D] border border-[#00B4B8]/25'
                        : 'bg-[#F4F8FB] text-[#0B1F36] border border-[#0B1F36]/10'
                    }`}>
                      {badgeLabel}
                    </span>
                    <span className="text-xs font-medium text-[#64748B] tabular-nums">
                      {slot.dayLabel || slot.day} · {slot.time}
                    </span>
                  </div>

                  <p className={`text-sm font-semibold ${slot.completed ? 'line-through text-[#64748B]' : 'text-[#0B1F36]'}`}>
                    {slot.title}
                  </p>
                  <p className="text-xs text-[#4A5B6D] leading-relaxed">{slot.actionText}</p>

                  {/* Acciones contextuales */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {slot.guideId && (
                      <Link
                        to={`/biblioteca?guide=${encodeURIComponent(slot.guideId)}`}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#EBF8F8] text-xs font-medium text-[#0B1F36] inline-flex items-center gap-1.5"
                      >
                        <BookOpen size={14} weight="duotone" className="text-[#007A7D]" />
                        {t('weeklyFocus.guideCta', 'Guía 5 min')}
                      </Link>
                    )}
                    {isGap && slot.competencyId && (
                      <>
                        {embeddedInSchedule && onSelectCompetency && (
                          <button
                            type="button"
                            onClick={() => onSelectCompetency(slot.competencyId)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#00B4B8]/40 bg-[#EBF8F8] hover:bg-[#d8f3f3] text-xs font-semibold text-[#007A7D] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {t('weeklyFocus.viewGapPlanCta', 'Ver plan de brecha')}
                            <ArrowRight size={13} weight="bold" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenStar(slot)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#F4F8FB] text-xs font-medium text-[#0B1F36] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MicrophoneStage size={14} weight="duotone" className="text-[#0B1F36]" />
                          {t('weeklyFocus.starCta', 'Simulador STAR')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenMentor(slot)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#EBF8F8] text-xs font-medium text-[#0B1F36] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ChatCircle size={14} weight="duotone" className="text-[#007A7D]" />
                          {t('weeklyFocus.mentorCta', 'Sparring Mentor IA')}
                        </button>
                      </>
                    )}
                    {(!isGap || !slot.competencyId) && slot.route && (
                      embeddedInSchedule && onOpenAssessment && slot.route === '/proyecto-laboral?pilar=autoconocimiento' ? (
                        <button
                          type="button"
                          onClick={() => onOpenAssessment()}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0B1F36]/15 bg-[#0B1F36] hover:bg-[#133252] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {t('weeklyFocus.openToolCta', 'Abrir herramienta')}
                          <ArrowRight size={13} weight="bold" />
                        </button>
                      ) : (
                        <Link
                          to={slot.route}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#F4F8FB] text-xs font-medium text-[#0B1F36] inline-flex items-center gap-1.5"
                        >
                          {t('weeklyFocus.openToolCta', 'Abrir herramienta')}
                          <ArrowRight size={13} weight="bold" />
                        </Link>
                      )
                    )}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
