// Modal de Detalle por Competencia con checklist persistente de 30 días, micro-guía, Mentor IA y puente a /entrevista
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import {
  X, ArrowRight, MicrophoneStage, CheckCircle, Circle,
  Target, BookOpen, ChatCircle,
} from '@phosphor-icons/react'
import { formatGap, getLevelBadgeStyle } from './bandUtils'
import { COMPETENCY_GUIDE_MAP, getCompetencyGuides } from './competencyGuides'
import { computeGapClosure } from './gapClosure'

export default function CompetencyDetailModal({
  competency,
  assessmentId = null,
  actionProgress = [],
  onToggleAction,
  bandLabel = '',
  targetRole = '',
  onRequestReassessment = null,
  readOnlyAutoconocimiento = false,
  stayInHub = false,
  onClose,
}) {
  const { t, i18n } = useTranslation('career')
  const navigate = useNavigate()
  const [savingKey, setSavingKey] = useState(null)
  const [notesByKey, setNotesByKey] = useState({})
  const [showInlineGuide, setShowInlineGuide] = useState(false)

  useEffect(() => {
    setShowInlineGuide(false)
  }, [competency?.id])

  useEffect(() => {
    if (!competency) return
    const initNotes = {}
    for (const row of Array.isArray(actionProgress) ? actionProgress : []) {
      if (row.competency_id === competency.id && row.evidence_note) {
        initNotes[row.action_key] = row.evidence_note
      }
    }
    setNotesByKey(initNotes)
  }, [competency, actionProgress])

  useEffect(() => {
    if (!competency) return
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [competency, onClose])

  if (!competency) return null

  const badge = getLevelBadgeStyle(competency.level)
  const closure = computeGapClosure(competency, actionProgress)
  const actions = Array.isArray(competency.actions30Days) ? competency.actions30Days : []
  const starQuestions = Array.isArray(competency.starQuestions) ? competency.starQuestions : []
  const guideId = COMPETENCY_GUIDE_MAP[competency.id] || 'guide-analytical-systems'
  const inlineGuide = getCompetencyGuides(i18n.language).find((g) => g.id === guideId) || null

  const getProgressRow = (actionKey) => (
    (Array.isArray(actionProgress) ? actionProgress : []).find(
      (r) => r.competency_id === competency.id && r.action_key === actionKey
    )
  )

  const handleToggle = async (actionKey, nextCompleted, noteOverride = undefined) => {
    if (!assessmentId || !onToggleAction || savingKey) return
    setSavingKey(actionKey)
    try {
      await onToggleAction({
        assessmentId,
        competencyId: competency.id,
        actionKey,
        completed: nextCompleted,
        evidenceNote: noteOverride !== undefined ? noteOverride : (notesByKey[actionKey] || null),
      })
    } catch (err) {
      toast.error(err.message || t('competencies.errors.actionSave', 'No pudimos guardar el avance.'))
    } finally {
      setSavingKey(null)
    }
  }

  const starDone = Boolean(getProgressRow('star_sim')?.completed)

  const handlePracticeInterview = () => {
    const questionsText = starQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')
    const domainLabel = competency.category === 'ai_data'
      ? t('competencies.categories.ai_data', 'AI & Data Readiness')
      : t('competencies.categories.cognitive_human', 'Power Skill Humana')
    const brief = [
      `${t('competencies.modal.prefillHeader', 'Práctica focalizada de competencia')}: ${competency.name}`,
      `${t('competencies.modal.prefillBand', 'Banda evaluada')}: ${bandLabel} (${domainLabel})`,
      `${t('competencies.modal.prefillScore', 'Puntaje')}: ${Number(competency.score).toFixed(1)}/10 vs ${Number(competency.expected).toFixed(1)}/10 (${formatGap(competency.gap)})`,
      competency.definition ? `${t('competencies.modal.prefillFocus', 'Foco')}: ${competency.definition}` : '',
      questionsText ? `${t('competencies.modal.prefillQuestions', 'Preguntas STAR recomendadas')}:\n${questionsText}` : '',
    ].filter(Boolean).join('\n\n')

    sessionStorage.setItem(
      'entrevista_prefill',
      JSON.stringify({
        empresa: '',
        cargo: targetRole || bandLabel || competency.name,
        descripcion: brief,
        assessmentId,
        competencyId: competency.id,
      })
    )
    onClose?.()
    const qp = new URLSearchParams()
    if (competency.id) qp.set('competency', competency.id)
    if (assessmentId) qp.set('assessment', assessmentId)
    const qs = qp.toString()
    navigate(qs ? `/entrevista?${qs}` : '/entrevista')
  }

  const handleOpenGuide = () => {
    if (stayInHub) {
      setShowInlineGuide((v) => !v)
      return
    }
    onClose?.()
    navigate(`/biblioteca?guide=${encodeURIComponent(guideId)}`)
  }

  const handleOpenMentor = () => {
    const prompt = t('competencies.modal.mentorPrompt', {
      name: competency.name,
      score: Number(competency.score).toFixed(1),
      expected: Number(competency.expected).toFixed(1),
      defaultValue: `Actúa como mentor ejecutivo de carrera. Hagamos un sparring de 3 turnos para fortalecer "${competency.name}" (puntaje ${Number(competency.score).toFixed(1)}/10 vs ${Number(competency.expected).toFixed(1)}/10). Plantéame un dilema realista para resolver ahora.`,
    })
    onClose?.()
    window.dispatchEvent(new CustomEvent('elvia:open-mentor', { detail: { prompt } }))
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1F36]/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="competency-modal-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.() }}
    >
      <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Cabecera */}
        <div className="sticky top-0 z-10 bg-[#FFFFFF] border-b border-[#0B1F36]/10 px-5 sm:px-6 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F4F8FB] text-[#0B1F36] border border-[#0B1F36]/10">
                {competency.category === 'ai_data'
                  ? t('competencies.categories.ai_data', 'AI & Data Readiness')
                  : t('competencies.categories.cognitive_human', 'Power Skill Humana')}
              </span>
              {competency.wefRef && (
                <span className="text-[11px] text-[#64748B]">{competency.wefRef}</span>
              )}
            </div>
            <h3 id="competency-modal-title" className="text-lg font-semibold text-[#0B1F36] leading-snug">
              {competency.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('competencies.modal.close', 'Cerrar')}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#0B1F36]/10 text-[#4A5B6D] hover:bg-[#FAF9F6] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="px-5 sm:px-6 py-5 space-y-5">
          {/* Métricas */}
          <div className="grid grid-cols-3 gap-3 bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-xl p-4">
            <div>
              <p className="text-[11px] text-[#64748B]">{t('competencies.table.score', 'Puntaje')}</p>
              <p className="text-xl font-bold text-[#0B1F36] tabular-nums">{Number(competency.score).toFixed(1)} <span className="text-xs font-normal text-[#64748B]">/ 10</span></p>
            </div>
            <div>
              <p className="text-[11px] text-[#64748B]">{t('competencies.table.expected', 'Esperado')}</p>
              <p className="text-xl font-bold text-[#007A7D] tabular-nums">{Number(competency.expected).toFixed(1)} <span className="text-xs font-normal text-[#64748B]">/ 10</span></p>
            </div>
            <div>
              <p className="text-[11px] text-[#64748B]">{t('competencies.table.gap', 'Brecha')}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border tabular-nums ${badge.bg} ${badge.text} ${badge.border}`}>
                  {formatGap(competency.gap)} · {t(`competencies.levels.${competency.level}`, competency.level)}
                </span>
              </div>
            </div>
          </div>

          {/* Avance de cierre (0/4 -> 4/4) y proyección */}
          <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0B1F36]">
                {t('competencies.modal.closureProgressLabel', {
                  done: closure.completedCount,
                  total: closure.totalActions,
                  pct: closure.pct,
                  defaultValue: `Avance de cierre: ${closure.completedCount}/${closure.totalActions} (${closure.pct}%)`,
                })}
              </span>
              {closure.projectedGain > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EBF8F8] text-[#007A7D] border border-[#00B4B8]/30 tabular-nums">
                  {t('competencies.modal.projectedScoreLabel', {
                    gain: closure.projectedGain.toFixed(1),
                    score: closure.projectedScore.toFixed(1),
                    defaultValue: `+${closure.projectedGain.toFixed(1)} pts → ${closure.projectedScore.toFixed(1)}/10`,
                  })}
                </span>
              )}
            </div>
            <div className="w-full h-2 bg-[#0B1F36]/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${closure.completedCount >= 4 ? 'bg-emerald-500' : 'bg-[#00B4B8]'}`}
                style={{ width: `${closure.pct}%` }}
              />
            </div>

            {closure.completedCount >= 4 && (
              <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/90 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-emerald-900">
                    {t('competencies.modal.planCompleteTitle', 'Plan 4/4 completado')}
                  </p>
                  <p className="text-[11.5px] text-emerald-800 mt-0.5">
                    {t('competencies.modal.planCompleteDesc', 'Confirma el cierre y re-evalúa esta competencia sin salir de Brechas y Horario.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (onRequestReassessment) {
                      onRequestReassessment(competency)
                    } else {
                      toast.success(t('competencies.modal.closureConfirmedToast', 'Cierre de brecha registrado.'))
                    }
                    onClose?.()
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                >
                  {t('competencies.modal.confirmClosureCta', 'Confirmar cierre y re-evaluar aquí')}
                </button>
              </div>
            )}
          </div>

          {/* Definición e interpretación */}
          <div className="space-y-2">
            {competency.definition && (
              <p className="text-xs text-[#64748B] leading-relaxed">{competency.definition}</p>
            )}
            <div className="bg-[#F4F8FB] border-l-2 border-[#00B4B8] rounded-r-xl px-4 py-3">
              <p className="text-xs font-semibold text-[#0B1F36] mb-1">
                {t('competencies.modal.interpretationTitle', 'Lectura ejecutiva')}
              </p>
              <p className="text-sm text-[#4A5B6D] leading-relaxed">
                {competency.interpretation}
              </p>
            </div>
          </div>

          {readOnlyAutoconocimiento ? (
            <div className="rounded-xl border border-[#00B4B8]/30 bg-[#EBF8F8]/60 px-4 py-3 text-xs text-[#0B1F36] leading-relaxed">
              {t('competencies.modal.autoconocimientoNote', 'Esta vista resume tu resultado diagnóstico. El plan de acción de 30 días, guías y seguimiento detallado viven en la sección Brechas y Horario.')}
            </div>
          ) : (
            <>
          {/* Checklist interactivo 30 días + Hito STAR */}
          {actions.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#0B1F36] flex items-center gap-2">
                  <Target size={16} className="text-[#007A7D]" weight="duotone" />
                  {t('competencies.modal.actionsTitle', 'Checklist de acciones (próximos 30 días)')}
                </h4>
              </div>
              <ul className="space-y-2">
                {actions.map((act, idx) => {
                  const key = `action_${idx}`
                  const row = getProgressRow(key)
                  const done = Boolean(row?.completed)
                  return (
                    <li
                      key={key}
                      className={`rounded-xl border px-3.5 py-2.5 transition-colors ${
                        done ? 'bg-[#EBF8F8]/60 border-[#00B4B8]/30' : 'bg-[#FAF9F6] border-[#0B1F36]/10'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={done}
                          aria-label={act}
                          disabled={!assessmentId || savingKey === key}
                          onClick={() => handleToggle(key, !done)}
                          className="min-h-[36px] min-w-[36px] -ml-1 -mt-1 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {done
                            ? <CheckCircle size={20} className="text-[#007A7D]" weight="fill" />
                            : <Circle size={20} className="text-[#64748B] hover:text-[#0B1F36]" />}
                        </button>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <span className={`text-sm block ${done ? 'line-through text-[#64748B]' : 'text-[#0B1F36]'}`}>
                            {act}
                          </span>
                          {assessmentId && (
                            <input
                              type="text"
                              maxLength={400}
                              value={notesByKey[key] ?? ''}
                              onChange={(e) => setNotesByKey((prev) => ({ ...prev, [key]: e.target.value }))}
                              onBlur={() => {
                                if ((row?.evidence_note || '') !== (notesByKey[key] || '')) {
                                  handleToggle(key, done, notesByKey[key] || '')
                                }
                              }}
                              placeholder={t('competencies.modal.evidencePlaceholder', 'Evidencia o nota personal breve (opcional)...')}
                              className="w-full text-xs bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-lg px-2.5 py-1.5 text-[#4A5B6D] focus:outline-none focus:border-[#00B4B8]"
                            />
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
                {/* Hito automático: Práctica en Simulador de Entrevistas */}
                <li
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 ${
                    starDone ? 'bg-[#EBF8F8]/60 border-[#00B4B8]/30' : 'bg-[#FAF9F6] border-[#0B1F36]/10'
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={starDone}
                    aria-label={t('competencies.modal.starMilestone', 'Completar práctica STAR en Simulador de Entrevistas')}
                    disabled={!assessmentId || savingKey === 'star_sim'}
                    onClick={() => handleToggle('star_sim', !starDone)}
                    className="min-h-[36px] min-w-[36px] -ml-1 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {starDone
                      ? <CheckCircle size={20} className="text-[#007A7D]" weight="fill" />
                      : <Circle size={20} className="text-[#64748B] hover:text-[#0B1F36]" />}
                  </button>
                  <span className={`text-sm ${starDone ? 'line-through text-[#64748B]' : 'text-[#0B1F36]'}`}>
                    {t('competencies.modal.starMilestone', 'Completar práctica STAR en Simulador de Entrevistas')}
                  </span>
                </li>
              </ul>
            </div>
          )}

          {/* Recursos internos ELVIA (Guía 5 min inline en hub + Mentor IA) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleOpenGuide}
              className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                showInlineGuide && stayInHub
                  ? 'bg-[#007A7D] text-white border-[#007A7D]'
                  : 'border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#EBF8F8] text-[#0B1F36]'
              }`}
            >
              <BookOpen size={16} weight="duotone" className={showInlineGuide && stayInHub ? 'text-white' : 'text-[#007A7D]'} />
              {showInlineGuide && stayInHub
                ? t('competencies.modal.hideGuideCta', 'Ocultar micro-guía')
                : t('competencies.modal.readGuideCta', 'Leer micro-guía (5 min)')}
            </button>
            <button
              type="button"
              onClick={handleOpenMentor}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#EBF8F8] text-xs font-semibold text-[#0B1F36] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ChatCircle size={16} weight="duotone" className="text-[#007A7D]" />
              {t('competencies.modal.mentorCta', 'Sparring con Mentor IA')}
            </button>
          </div>

          {/* Micro-guía desplegable inline dentro de Brechas y Horario (sin sacar al usuario) */}
          {stayInHub && showInlineGuide && inlineGuide && (
            <div className="rounded-xl border border-[#00B4B8]/30 bg-[#FAF9F6] p-4 space-y-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#007A7D]">{inlineGuide.fecha} · {inlineGuide.tiempo_lectura} min</p>
                <h5 className="text-sm font-bold text-[#0B1F36] mt-0.5">{inlineGuide.titulo}</h5>
                <p className="text-xs text-[#4A5B6D] mt-1">{inlineGuide.descripcion}</p>
              </div>
              <div className="space-y-2 text-xs text-[#0B1F36] leading-relaxed">
                {(inlineGuide.secciones || []).map((sec, idx) => {
                  if (sec.t === 'h2') return <p key={idx} className="font-bold text-[#0B1F36] pt-1">{sec.v}</p>
                  if (sec.t === 'intro') return <p key={idx} className="text-[#4A5B6D]">{sec.v}</p>
                  if (sec.t === 'ul' || sec.t === 'ol') {
                    return (
                      <ul key={idx} className="space-y-1 pl-4 list-disc text-[#4A5B6D]">
                        {(sec.v || []).map((li, j) => <li key={j}>{li}</li>)}
                      </ul>
                    )
                  }
                  if (sec.t === 'tip') {
                    return (
                      <div key={idx} className="rounded-lg bg-[#EBF8F8] border border-[#00B4B8]/30 p-3 text-[#0B1F36]">
                        <p className="font-bold text-[#007A7D] mb-0.5">{sec.title}</p>
                        <p>{sec.v}</p>
                      </div>
                    )
                  }
                  return null
                })}
              </div>
            </div>
          )}

          {/* Preguntas STAR */}
          {starQuestions.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-[#0B1F36] mb-2.5 flex items-center gap-2">
                <MicrophoneStage size={16} className="text-[#0B1F36]" weight="duotone" />
                {t('competencies.modal.starTitle', '3 preguntas de entrevista STAR para esta competencia')}
              </h4>
              <ol className="space-y-2">
                {starQuestions.map((q, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#0B1F36] bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl px-3.5 py-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#0B1F36] text-white text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{q}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-[#FAF9F6] border-t border-[#0B1F36]/10 px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-xl border border-[#0B1F36]/15 bg-[#FFFFFF] text-[#4A5B6D] hover:bg-[#F4F8FB] font-medium text-sm transition-colors cursor-pointer"
          >
            {t('competencies.modal.close', 'Cerrar')}
          </button>
          {!readOnlyAutoconocimiento && !stayInHub && (
            <button
              type="button"
              onClick={handlePracticeInterview}
              className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0B1F36] hover:bg-[#031D48] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <MicrophoneStage size={17} weight="duotone" />
              {t('competencies.modal.practiceCta', 'Practicar en Simulador de Entrevistas')}
              <ArrowRight size={15} weight="bold" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
