import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChartBar, ShieldCheck } from '@phosphor-icons/react'
import { exitPulseApi } from './exitPulseApi'

const SNOOZE_KEY_LEGACY = 'elvia_exit_pulse_snooze'
const SNOOZE_MS = 14 * 86400000

function getSnoozeKey(userId) {
  return userId ? `elvia_exit_pulse_snooze_${userId}` : SNOOZE_KEY_LEGACY
}

function isSnoozed(userId) {
  try {
    const now = Date.now()
    const scoped = Number(localStorage.getItem(getSnoozeKey(userId)) || 0)
    const legacy = Number(localStorage.getItem(SNOOZE_KEY_LEGACY) || 0)
    return (Number.isFinite(scoped) && scoped > now) || (Number.isFinite(legacy) && legacy > now)
  } catch {
    return false
  }
}

export default function ExitPulsePrompt({ token, userId = null }) {
  const { t } = useTranslation('modules')
  const [snoozed, setSnoozed] = useState(() => isSnoozed(userId))
  const [status, setStatus] = useState(null)

  useEffect(() => {
    setSnoozed(isSnoozed(userId))
  }, [userId])

  useEffect(() => {
    if (!token || snoozed) return
    let alive = true
    exitPulseApi.getStatus(token)
      .then((res) => {
        if (alive) setStatus(res)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [token, snoozed])

  if (snoozed || !status?.eligible || status?.submitted || (status.daysActive ?? 0) < 7) {
    return null
  }

  const handleDismiss = () => {
    try {
      localStorage.setItem(getSnoozeKey(userId), String(Date.now() + SNOOZE_MS))
    } catch {
      // Ignorar errores de almacenamiento
    }
    setSnoozed(true)
  }

  return (
    <aside
      aria-label={t('exitPulse.prompt.aria')}
      className="rounded-2xl border border-[#007A7D]/25 bg-gradient-to-r from-[#F4F8FB] via-white to-[#FAF9F6] p-5 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0B1F36] text-[#5EEAD4] flex items-center justify-center shrink-0">
            <ChartBar size={20} weight="duotone" />
          </div>
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#007A7D]">
              <ShieldCheck size={14} weight="duotone" />
              <span>{t('exitPulse.prompt.eyebrow')}</span>
            </p>
            <p className="text-sm font-bold text-[#0B1F36] mt-0.5">
              {t('exitPulse.prompt.title', { company: status.companyName || t('exitPulse.defaultCompany') })}
            </p>
            <p className="text-xs text-[#4A5B6D] mt-0.5">
              {t('exitPulse.prompt.subtitle')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[42px] px-3.5 rounded-xl text-xs font-semibold text-[#4A5B6D] hover:bg-slate-100 cursor-pointer"
          >
            {t('exitPulse.prompt.later')}
          </button>
          <Link
            to="/pulso-empresa"
            className="min-h-[42px] inline-flex items-center justify-center px-4 rounded-xl bg-[#007A7D] text-white text-xs font-semibold hover:bg-[#006366] transition-colors"
          >
            {t('exitPulse.prompt.cta')}
          </Link>
        </div>
      </div>
    </aside>
  )
}
