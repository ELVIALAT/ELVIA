// Modal accesible de advertencia antes de cierre automático de sesión por inactividad.
// Sigue DESIGN.md ("Calma Ejecutiva y Claridad Humana") con variantes clara y oscura (Admin).
import { useTranslation } from 'react-i18next'
import { SignOut, Timer } from '@phosphor-icons/react'
import '../../i18n'

export default function SessionTimeoutModal({
  open = false,
  secondsLeft = 60,
  totalWarningSeconds = 60,
  onContinue,
  onLogout,
  dark = false,
}) {
  const { t } = useTranslation('common')
  if (!open) return null

  const clampedSeconds = Math.max(1, Number(secondsLeft) || 1)
  const pct = Math.min(100, Math.max(0, Math.round((clampedSeconds / Math.max(1, totalWarningSeconds)) * 100)))
  const isUrgent = clampedSeconds <= 15

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#0B1F36]/65 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-timeout-title"
      aria-describedby="session-timeout-desc"
    >
      <div
        className={`w-full max-w-md rounded-2xl border p-6 sm:p-7 shadow-2xl transition-colors ${
          dark
            ? 'bg-[#111827] border-slate-700 text-white'
            : 'bg-white border-slate-200 text-[#0B1F36]'
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                isUrgent
                  ? 'bg-amber-500/15 text-amber-500'
                  : dark
                    ? 'bg-[#00B4B8]/15 text-[#00B4B8]'
                    : 'bg-[#F4F8FB] text-[#00B4B8]'
              }`}
            >
              <Timer size={24} weight="duotone" aria-hidden="true" />
            </div>
            <div>
              <h2 id="session-timeout-title" className="text-lg font-bold tracking-tight">
                {t('sessionTimeout.title')}
              </h2>
              <p className={`text-sm mt-0.5 ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                {t('sessionTimeout.subtitle')}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center justify-center min-w-[3.25rem] px-2.5 py-1 rounded-full text-sm font-bold tabular-nums shrink-0 ${
              isUrgent
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : dark
                  ? 'bg-slate-800 text-[#00B4B8]'
                  : 'bg-[#F4F8FB] text-[#0B1F36]'
            }`}
          >
            {clampedSeconds}s
          </span>
        </div>

        <p
          id="session-timeout-desc"
          className={`mt-4 text-sm font-medium ${dark ? 'text-slate-200' : 'text-slate-700'}`}
        >
          {clampedSeconds === 1
            ? t('sessionTimeout.countdownSingular')
            : t('sessionTimeout.countdown', { seconds: clampedSeconds })}
        </p>

        <div
          className={`mt-3 h-2 w-full rounded-full overflow-hidden ${
            dark ? 'bg-slate-800' : 'bg-slate-100'
          }`}
          aria-hidden="true"
        >
          <div
            className={`h-full rounded-full transition-all duration-700 ease-linear ${
              isUrgent ? 'bg-amber-500' : 'bg-[#00B4B8]'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onLogout}
            className={`min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 border transition-colors cursor-pointer ${
              dark
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#0B1F36]'
            }`}
          >
            <SignOut size={16} weight="bold" aria-hidden="true" />
            {t('sessionTimeout.logoutButton')}
          </button>

          <button
            type="button"
            autoFocus
            onClick={onContinue}
            className={`min-h-[48px] px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
              dark
                ? 'bg-[#00B4B8] text-[#0B1F36] hover:bg-[#00C8CC]'
                : 'bg-[#0B1F36] text-white hover:bg-[#132F4F]'
            }`}
          >
            {t('sessionTimeout.continueButton')}
          </button>
        </div>
      </div>
    </div>
  )
}
