// Wizard interactivo MaxDiff (24 pantallas · 1 pantalla por vista · botones >= 48px · auto-guardado local).
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  MinusCircle,
  SpinnerGap,
} from '@phosphor-icons/react'

function getDraftKey(userId) {
  return `elvia_ikigai_v2_draft_${userId || 'anon'}`
}

export default function IkigaiWizard({
  instrument,
  userId,
  submitting = false,
  onCancel,
  onSubmit,
  onSubStepChange,
}) {
  const { t } = useTranslation('career')
  const screens = Array.isArray(instrument?.screens) ? instrument.screens : []
  const totalScreens = screens.length

  const [answersMap, setAnswersMap] = useState(() => {
    try {
      const raw = localStorage.getItem(getDraftKey(userId))
      const parsed = raw ? JSON.parse(raw) : null
      if (parsed?.answersMap && typeof parsed.answersMap === 'object') {
        return parsed.answersMap
      }
    } catch {
      // ignorar errores de almacenamiento
    }
    return {}
  })

  const [currentIndex, setCurrentIndex] = useState(() => {
    try {
      const raw = localStorage.getItem(getDraftKey(userId))
      const parsed = raw ? JSON.parse(raw) : null
      if (typeof parsed?.currentIndex === 'number' && parsed.currentIndex >= 0 && parsed.currentIndex < totalScreens) {
        return parsed.currentIndex
      }
    } catch {
      // ignorar
    }
    return 0
  })

  const [startedAt] = useState(() => Date.now())
  const currentScreen = screens[currentIndex] || null

  // Persistir borrador automáticamente
  useEffect(() => {
    if (!totalScreens) return
    try {
      localStorage.setItem(
        getDraftKey(userId),
        JSON.stringify({ answersMap, currentIndex, updatedAt: Date.now() })
      )
    } catch {
      // ignorar
    }
  }, [answersMap, currentIndex, userId, totalScreens])

  // Informar sub-paso al header de PillarFocusSheet
  useEffect(() => {
    if (!onSubStepChange) return undefined
    if (currentScreen) {
      onSubStepChange({
        current: currentIndex + 1,
        total: totalScreens,
        label: currentScreen.blockTitle,
      })
    }
    return () => {
      onSubStepChange(null)
    }
  }, [currentIndex, totalScreens, currentScreen, onSubStepChange])

  if (!currentScreen) return null

  const currentAnswer = answersMap[currentScreen.id] || { mostOptionId: '', leastOptionId: '' }
  const screenReady =
    Boolean(currentAnswer.mostOptionId) &&
    Boolean(currentAnswer.leastOptionId) &&
    currentAnswer.mostOptionId !== currentAnswer.leastOptionId

  const completedCount = screens.filter((s) => {
    const a = answersMap[s.id]
    return a?.mostOptionId && a?.leastOptionId && a.mostOptionId !== a.leastOptionId
  }).length

  const selectRole = (optionId, role) => {
    setAnswersMap((prev) => {
      const curr = prev[currentScreen.id] || { mostOptionId: '', leastOptionId: '' }
      if (role === 'most') {
        const nextMost = curr.mostOptionId === optionId ? '' : optionId
        const nextLeast = curr.leastOptionId === optionId ? '' : curr.leastOptionId
        return {
          ...prev,
          [currentScreen.id]: { mostOptionId: nextMost, leastOptionId: nextLeast },
        }
      }
      const nextLeast = curr.leastOptionId === optionId ? '' : optionId
      const nextMost = curr.mostOptionId === optionId ? '' : curr.mostOptionId
      return {
        ...prev,
        [currentScreen.id]: { mostOptionId: nextMost, leastOptionId: nextLeast },
      }
    })
  }

  const handleFinish = async () => {
    if (submitting || completedCount < totalScreens) return
    const answers = screens.map((s) => ({
      screenId: s.id,
      mostOptionId: answersMap[s.id].mostOptionId,
      leastOptionId: answersMap[s.id].leastOptionId,
    }))
    const durationSeconds = Math.max(1, Math.min(7200, Math.round((Date.now() - startedAt) / 1000)))
    const ok = await onSubmit({ answers, durationSeconds })
    if (ok) {
      try {
        localStorage.removeItem(getDraftKey(userId))
      } catch {
        // ignorar
      }
    }
  }

  const progressPct = Math.round(((currentIndex + 1) / Math.max(1, totalScreens)) * 100)

  return (
    <div className="space-y-5 bg-[#FAF9F6] border border-slate-200 rounded-2xl p-4 sm:p-6">
      {/* Cabecera de progreso explícita */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#007A7D] bg-[#EBF8F8] border border-[#99E2E4] px-3 py-1 rounded-full">
            {t('ikigaiV2.wizard.blockBadge', {
              order: currentScreen.blockOrder || 1,
              title: currentScreen.blockTitle,
              defaultValue: `Bloque ${currentScreen.blockOrder || 1} de 4 · ${currentScreen.blockTitle}`,
            })}
          </span>
          <span
            data-testid="ikigai-wizard-counter"
            className="text-sm font-bold text-[#0B1F36] tabular-nums"
          >
            {t('ikigaiV2.wizard.counter', {
              current: currentIndex + 1,
              total: totalScreens,
              defaultValue: `${currentIndex + 1} / ${totalScreens}`,
            })}
          </span>
        </div>

        <div className="h-2 w-full bg-slate-200/80 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#00B4B8] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <p className="text-xs text-slate-500">
          {t(
            'ikigaiV2.wizard.instruction',
            'Elige 1 opción "Más conmigo" y 1 opción "Menos conmigo" en esta pantalla.'
          )}
        </p>
      </div>

      {/* Prompt de la pantalla */}
      <h4 className="text-base sm:text-lg font-bold text-[#0B1F36] leading-snug">
        {currentScreen.prompt}
      </h4>

      {/* Grid 2x2 de opciones */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {currentScreen.options.map((opt) => {
          const isMost = currentAnswer.mostOptionId === opt.id
          const isLeast = currentAnswer.leastOptionId === opt.id

          return (
            <div
              key={opt.id}
              data-testid={`ikigai-option-${opt.id}`}
              className={`rounded-xl border p-4 bg-white flex flex-col justify-between gap-4 transition-colors ${
                isMost
                  ? 'border-[#00B4B8] bg-[#F4F8FB] shadow-sm'
                  : isLeast
                    ? 'border-[#0B1F36]/40 bg-slate-50/70'
                    : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <p className="text-sm text-[#0B1F36] leading-relaxed font-medium">
                {opt.label}
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => selectRole(opt.id, 'most')}
                  aria-pressed={isMost}
                  className={`min-h-[48px] px-2.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isMost
                      ? 'bg-[#007A7D] text-white border-[#007A7D]'
                      : 'bg-white text-[#007A7D] border-slate-200 hover:border-[#00B4B8] hover:bg-[#EBF8F8]/60'
                  }`}
                >
                  <CheckCircle size={15} weight={isMost ? 'fill' : 'regular'} />
                  <span>{t('ikigaiV2.wizard.mostBtn', 'Más conmigo')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => selectRole(opt.id, 'least')}
                  aria-pressed={isLeast}
                  className={`min-h-[48px] px-2.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isLeast
                      ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-[#0B1F36]/50 hover:bg-slate-50'
                  }`}
                >
                  <MinusCircle size={15} weight={isLeast ? 'fill' : 'regular'} />
                  <span>{t('ikigaiV2.wizard.leastBtn', 'Menos conmigo')}</span>
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Navegación del wizard */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0 || submitting}
            className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#0B1F36] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>{t('ikigaiV2.wizard.prevBtn', 'Anterior')}</span>
          </button>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="min-h-[48px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-[#0B1F36] hover:bg-slate-100 cursor-pointer"
            >
              {t('ikigaiV2.wizard.exitBtn', 'Salir por ahora')}
            </button>
          )}
        </div>

        {currentIndex < totalScreens - 1 ? (
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.min(totalScreens - 1, i + 1))}
            disabled={!screenReady || submitting}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0B1F36] hover:bg-[#132E4E] text-white text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <span>{t('ikigaiV2.wizard.nextBtn', 'Siguiente')}</span>
            <ArrowRight size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleFinish}
            disabled={!screenReady || completedCount < totalScreens || submitting}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#007A7D] hover:bg-[#006366] text-white text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            {submitting ? (
              <>
                <SpinnerGap size={16} className="animate-spin" />
                <span>{t('ikigaiV2.wizard.submitting', 'Calculando tu Ikigai…')}</span>
              </>
            ) : (
              <>
                <CheckCircle size={16} weight="fill" />
                <span>{t('ikigaiV2.wizard.finishBtn', 'Calcular mi Ikigai')}</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  )
}
