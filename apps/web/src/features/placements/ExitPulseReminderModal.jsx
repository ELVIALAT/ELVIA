// Pop-up automático semanal para promover la encuesta única anónima Indicador ELVIA (/pulso-empresa)
// Se muestra solo a participantes B2B elegibles a partir de su día 7 activo, si aún no respondieron.
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChartBar, ShieldCheck, ArrowRight, X } from '@phosphor-icons/react'
import { useAuth } from '../../context/AuthContext'
import { useProfile } from '../../context/ProfileContext'
import { exitPulseApi } from './exitPulseApi'

const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000
const SUPPRESSED_PATHS = ['/pulso-empresa', '/entrevista', '/cv-desde-cero', '/cv-vs-job', '/proyecto-laboral']

export default function ExitPulseReminderModal() {
  const { t } = useTranslation('modules')
  const { user, session } = useAuth()
  const { isAdmin, isCompanyAdmin, perfilCargado, onboardingPendiente } = useProfile()
  const location = useLocation()
  const navigate = useNavigate()

  const [open, setOpen] = useState(false)
  const [companyName, setCompanyName] = useState('')

  useEffect(() => {
    const token = session?.access_token
    if (
      !user?.id ||
      !token ||
      !perfilCargado ||
      isAdmin ||
      isCompanyAdmin ||
      onboardingPendiente ||
      SUPPRESSED_PATHS.includes(location.pathname)
    ) {
      setOpen(false)
      return undefined
    }

    const snoozeKey = `elvia_exit_pulse_snooze_${user.id}`
    try {
      const snoozedUntil = Number(localStorage.getItem(snoozeKey) || 0)
      if (snoozedUntil > Date.now()) return undefined
    } catch {
      // localStorage no disponible
    }

    let alive = true
    exitPulseApi.getStatus(token)
      .then((res) => {
        if (!alive) return
        if (res?.eligible && !res?.submitted && Number(res?.daysActive || 0) >= 7) {
          setCompanyName(res.companyName || '')
          setOpen(true)
        }
      })
      .catch(() => {})

    return () => { alive = false }
  }, [user?.id, session?.access_token, perfilCargado, isAdmin, isCompanyAdmin, onboardingPendiente, location.pathname])

  if (!open) return null

  const handleSnooze = () => {
    if (user?.id) {
      try {
        localStorage.setItem(`elvia_exit_pulse_snooze_${user.id}`, String(Date.now() + SNOOZE_MS))
      } catch {
        // localStorage no disponible
      }
    }
    setOpen(false)
  }

  const handleGo = () => {
    setOpen(false)
    navigate('/pulso-empresa')
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-pulse-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1F36]/55"
      onClick={(e) => { if (e.target === e.currentTarget) handleSnooze() }}
    >
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#0B1F36]/15 shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-[#0B1F36] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00B4B8]">
              <ChartBar size={14} weight="duotone" />
              {t('exitPulse.popup.eyebrow', 'Indicador ELVIA · 2 min')}
            </span>
            <h2 id="exit-pulse-popup-title" className="text-base sm:text-lg font-bold leading-snug text-white">
              {t('exitPulse.popup.title', 'Tu experiencia ayuda a mejorar futuras salidas')}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleSnooze}
            aria-label={t('exitPulse.popup.close', 'Cerrar')}
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-[#4A5B6D] leading-relaxed">
            {t('exitPulse.popup.body', {
              company: companyName || '',
              defaultValue: 'Ya cumpliste una semana en tu programa. Comparte en una única encuesta breve cómo viviste tu salida laboral.',
            })}
          </p>

          <div className="rounded-xl bg-[#EBF8F8] border border-[#00B4B8]/25 px-3.5 py-2.5 flex items-start gap-2.5">
            <ShieldCheck size={18} weight="duotone" className="text-[#007A7D] shrink-0 mt-0.5" />
            <p className="text-xs text-[#0B1F36] leading-relaxed">
              {t('exitPulse.popup.anonNote', '100% anónimo y se responde una sola vez: tu empresa nunca ve respuestas individuales.')}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleGo}
              className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0B1F36] hover:bg-[#132C4E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {t('exitPulse.popup.cta', 'Responder Indicador ELVIA')}
              <ArrowRight size={15} weight="bold" />
            </button>
            <button
              type="button"
              onClick={handleSnooze}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#F4F8FB] text-xs font-semibold text-[#4A5B6D] transition-colors cursor-pointer"
            >
              {t('exitPulse.popup.later', 'Recordármelo luego')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
