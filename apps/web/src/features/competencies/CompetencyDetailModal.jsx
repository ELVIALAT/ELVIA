// Modal de Detalle por Competencia con acciones 30 días, preguntas STAR y puente directo a /entrevista
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { X, ArrowRight, MicrophoneStage, CheckCircle, Target } from '@phosphor-icons/react'
import { formatGap, getLevelBadgeStyle } from './bandUtils'

export default function CompetencyDetailModal({
  competency,
  bandLabel = '',
  targetRole = '',
  onClose,
}) {
  const { t } = useTranslation('career')
  const navigate = useNavigate()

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
  const actions = Array.isArray(competency.actions30Days) ? competency.actions30Days : []
  const starQuestions = Array.isArray(competency.starQuestions) ? competency.starQuestions : []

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
      })
    )
    onClose?.()
    navigate('/entrevista')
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

          {/* Plan 30 días */}
          {actions.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-[#0B1F36] mb-2.5 flex items-center gap-2">
                <Target size={16} className="text-[#007A7D]" weight="duotone" />
                {t('competencies.modal.actionsTitle', 'Acciones recomendadas (próximos 30 días)')}
              </h4>
              <ul className="space-y-2">
                {actions.map((act, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#4A5B6D] bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-xl px-3.5 py-2.5">
                    <CheckCircle size={16} className="text-[#007A7D] shrink-0 mt-0.5" weight="duotone" />
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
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
          <button
            type="button"
            onClick={handlePracticeInterview}
            className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0B1F36] hover:bg-[#031D48] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <MicrophoneStage size={17} weight="duotone" />
            {t('competencies.modal.practiceCta', 'Practicar en Simulador de Entrevistas')}
            <ArrowRight size={15} weight="bold" />
          </button>
        </div>
      </div>
    </div>
  )
}
