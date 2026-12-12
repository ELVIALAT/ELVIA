// features/career-project/components/PillarFocusSheet.jsx
// Hoja flotante enfocada (desktop: max-w-3xl, móvil: 100dvh full-screen) con 3 zonas fijas:
// Header fijo ("<- Volver al tablero", título, sub-paso y estado guardado),
// Cuerpo enfocado con scroll interno único y Footer fijo ("Anterior" / "Guardar y continuar ->").
import { useEffect, useRef, useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  SpinnerGap,
  Trophy,
  WarningCircle,
  X,
} from '@phosphor-icons/react'

export default function PillarFocusSheet({
  open,
  pilar,
  pilarIndex = 0,
  totalPilares = 6,
  pctPilar = 0,
  prevPilar = null,
  nextPilar = null,
  subStepInfo = null, // null | { current, total, label }
  saving = false,
  saved = false,
  hasUnsavedChanges = false,
  completionBanner = null, // null | { currentPilarLabel, nextPilarLabel, nextPilarId, reporteGenerado }
  onDismissCompletion,
  onClose,
  onNavigate,
  onSaveAndContinue,
  children,
}) {
  const { t } = useTranslation('career')
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const bodyRef = useRef(null)

  // Reiniciar confirmación de descarte y scroll superior al cambiar de pilar
  useEffect(() => {
    setConfirmDiscard(false)
    if (bodyRef.current) bodyRef.current.scrollTop = 0
  }, [open, pilar?.id])

  const requestClose = useCallback(() => {
    if (hasUnsavedChanges) {
      setConfirmDiscard(true)
      return
    }
    onClose?.()
  }, [hasUnsavedChanges, onClose])

  // Escape para cerrar (con confirmación si hay cambios sin guardar)
  useEffect(() => {
    if (!open) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (document.querySelectorAll('[role="dialog"]').length > 1) return
        e.preventDefault()
        if (confirmDiscard) {
          setConfirmDiscard(false)
        } else {
          requestClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, confirmDiscard, requestClose])

  // Bloqueo limpio de scroll del fondo mientras la hoja está abierta
  useEffect(() => {
    if (!open) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!open || !pilar) return null

  const Icon = pilar.icon
  const stepNum = String(pilarIndex + 1).padStart(2, '0')
  const totalStr = String(totalPilares).padStart(2, '0')
  const isComplete = pctPilar >= 100

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pillar-focus-sheet-title"
      className="fixed inset-0 z-50 flex items-center justify-center sm:p-4 lg:p-6 bg-[#0B1F36]/55 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose()
      }}
    >
      <div
        className="relative w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-3xl bg-white sm:rounded-3xl shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden"
        style={{ fontFamily: "'Elms Sans', sans-serif" }}
      >
        {/* 1. HEADER FIJO */}
        <header className="shrink-0 bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5">
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <button
              type="button"
              onClick={requestClose}
              className="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 -ml-2 rounded-xl text-xs sm:text-sm font-bold text-[#0B1F36] hover:bg-[#F4F8FB] transition-colors cursor-pointer"
            >
              <ArrowLeft size={16} weight="bold" />
              <span>{t('sheet.backToHub', 'Volver al tablero')}</span>
            </button>

            <div className="flex items-center gap-2">
              {/* Indicador de guardado */}
              {saving ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
                  <SpinnerGap size={13} className="animate-spin text-[#00B4B8]" />
                  <span>{t('sheet.saving', 'Guardando...')}</span>
                </span>
              ) : hasUnsavedChanges ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                  <span>{t('sheet.unsaved', 'Sin guardar')}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                  <CheckCircle size={13} weight="fill" />
                  <span>{saved ? t('sheet.saved', 'Guardado') : t('sheet.synced', 'Al día')}</span>
                </span>
              )}

              <button
                type="button"
                onClick={requestClose}
                aria-label={t('sheet.closeAria', 'Cerrar hoja de enfoque')}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-[#0B1F36] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0B1F36] text-white flex items-center justify-center shrink-0">
                {Icon && <Icon size={20} weight="duotone" className="text-[#00B4B8]" />}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black text-[#007A7D] tabular-nums">
                    {t('sheet.stepCounter', { current: stepNum, total: totalStr, defaultValue: `Pilar ${stepNum} de ${totalStr}` })}
                  </span>
                  {subStepInfo?.total > 1 && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#EBF8F8] text-[#007A7D] border border-[#00B4B8]/25">
                      {t('sheet.subStepBadge', {
                        current: subStepInfo.current,
                        total: subStepInfo.total,
                        label: subStepInfo.label,
                        defaultValue: `Paso ${subStepInfo.current} de ${subStepInfo.total} · ${subStepInfo.label}`,
                      })}
                    </span>
                  )}
                </div>
                <h2 id="pillar-focus-sheet-title" className="text-lg sm:text-xl font-extrabold text-[#0B1F36] truncate">
                  {t(`pillars.${pilar.id}.label`, pilar.label)}
                </h2>
              </div>
            </div>

            <span
              className={`text-xs font-black px-3 py-1 rounded-full tabular-nums border ${
                isComplete
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-[#F4F8FB] text-[#0B1F36] border-slate-200'
              }`}
            >
              {pctPilar}%
            </span>
          </div>
        </header>

        {/* Confirmación si hay cambios sin guardar */}
        {confirmDiscard && (
          <div
            role="alert"
            className="shrink-0 bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-amber-900">
              <WarningCircle size={18} weight="fill" className="text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm font-semibold leading-snug">
                {t('sheet.unsavedPrompt', 'Tienes cambios recientes sin guardar. ¿Quieres salir al tablero de todos modos?')}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold text-[#0B1F36] hover:bg-amber-100/50 cursor-pointer"
              >
                {t('sheet.keepEditing', 'Seguir editando')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDiscard(false)
                  onClose?.()
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0B1F36] text-xs font-bold text-white hover:bg-[#133256] cursor-pointer"
              >
                {t('sheet.discardAndClose', 'Salir al tablero')}
              </button>
            </div>
          </div>
        )}

        {/* Banner de celebración al completar un pilar (1 clic para continuar o volver) */}
        {completionBanner && (
          <div className="shrink-0 bg-emerald-50 border-b border-emerald-200 px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Trophy size={17} weight="fill" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-emerald-950">
                  {t('sheet.completedBannerTitle', {
                    label: completionBanner.currentPilarLabel,
                    defaultValue: `${completionBanner.currentPilarLabel} completado al 100%`,
                  })}
                </p>
                {completionBanner.reporteGenerado && (
                  <p className="text-xs text-emerald-800 mt-0.5">
                    {t('page.modals.unlocked.reportGenerated', {
                      report: completionBanner.reporteGenerado,
                      defaultValue: `Tu ${completionBanner.reporteGenerado} fue generado en Mis Documentos.`,
                    })}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onDismissCompletion?.()
                  onClose?.()
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-emerald-300 text-xs font-bold text-emerald-900 hover:bg-emerald-100/60 cursor-pointer"
              >
                {t('sheet.backToHub', 'Volver al tablero')}
              </button>
              {completionBanner.nextPilarId && (
                <button
                  type="button"
                  onClick={() => {
                    const targetId = completionBanner.nextPilarId
                    onDismissCompletion?.()
                    onNavigate?.(targetId)
                  }}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white cursor-pointer"
                >
                  <span>
                    {t('sheet.continueNextStep', {
                      label: completionBanner.nextPilarLabel,
                      defaultValue: `Seguir al paso siguiente ->`,
                    })}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* 2. CUERPO CENTRAL CON SCROLL ÚNICO */}
        <div ref={bodyRef} className="flex-1 overflow-y-auto px-4 sm:px-7 py-6 bg-[#FAF9F6]/60">
          {children}
        </div>

        {/* 3. FOOTER FIJO */}
        <footer className="shrink-0 bg-white border-t border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={!prevPilar}
            onClick={() => prevPilar && onNavigate?.(prevPilar.id)}
            className="min-h-[48px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-[#0B1F36] hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArrowLeft size={15} weight="bold" />
            <span>{t('sheet.previous', 'Anterior')}</span>
          </button>

          <button
            type="button"
            onClick={requestClose}
            className="hidden sm:inline-flex min-h-[48px] items-center px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-[#0B1F36] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {t('sheet.backToHub', 'Volver al tablero')}
          </button>

          {nextPilar ? (
            <button
              type="button"
              onClick={() => {
                if (onSaveAndContinue) {
                  onSaveAndContinue(nextPilar.id)
                } else {
                  onNavigate?.(nextPilar.id)
                }
              }}
              className="min-h-[48px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1F36] hover:bg-[#133256] text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer shadow-xs"
            >
              <span>
                {t('sheet.saveAndContinue', 'Guardar y continuar')}
              </span>
              <ArrowRight size={15} weight="bold" className="text-[#00B4B8]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={requestClose}
              className="min-h-[48px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#007A7D] hover:bg-[#006467] text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer shadow-xs"
            >
              <CheckCircle size={16} weight="fill" />
              <span>{t('sheet.finishAndReturn', 'Volver al tablero')}</span>
            </button>
          )}
        </footer>
      </div>
    </div>
  )
}
