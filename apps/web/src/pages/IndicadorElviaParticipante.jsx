import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { ChartBar, CheckCircle, ShieldCheck } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { exitPulseApi } from '../features/placements/exitPulseApi'
import ExitPulseForm from '../features/placements/ExitPulseForm'

export default function IndicadorElviaParticipante() {
  const { t } = useTranslation('modules')
  const { session } = useAuth()
  const token = session?.access_token

  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!token) {
      setLoading(false)
      return
    }
    let alive = true
    exitPulseApi.getStatus(token)
      .then((res) => {
        if (!alive) return
        setStatus(res)
        setSubmitted(Boolean(res?.submitted))
      })
      .catch(() => {
        if (alive) toast.error(t('exitPulse.errors.load'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => { alive = false }
  }, [token, t])

  const handleSubmit = async (payload) => {
    if (!token || submitting) return
    setSubmitting(true)
    try {
      await exitPulseApi.submitPulse(token, payload)
      setSubmitted(true)
      toast.success(t('exitPulse.submittedToast'))
    } catch (err) {
      toast.error(err.message || t('exitPulse.errors.submit'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="rounded-2xl bg-white border border-[#0B1F36]/10 p-8 text-center text-sm text-[#4A5B6D]">
          {t('exitPulse.loading')}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-7 sm:py-10 space-y-6">
      <header className="rounded-3xl bg-[#0B1F36] text-white p-6 sm:p-8 space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#5EEAD4]">
          <ChartBar size={18} weight="duotone" />
          <span>{t('exitPulse.hero.eyebrow')}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em]">
          {t('exitPulse.hero.title')}
        </h1>
        <p className="text-sm text-white/80 leading-relaxed max-w-2xl">
          {t('exitPulse.hero.subtitle')}
        </p>
      </header>

      {!status?.eligible ? (
        <div className="rounded-2xl bg-white border border-[#0B1F36]/12 p-7 text-center space-y-3">
          <ShieldCheck size={32} weight="duotone" className="mx-auto text-[#007A7D]" />
          <h2 className="text-lg font-semibold text-[#0B1F36]">{t('exitPulse.notEligible.title')}</h2>
          <p className="text-sm text-[#4A5B6D] max-w-md mx-auto">{t('exitPulse.notEligible.desc')}</p>
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#0B1F36] text-white text-sm font-semibold"
          >
            {t('exitPulse.backDashboard')}
          </Link>
        </div>
      ) : submitted ? (
        <div className="rounded-2xl bg-white border border-emerald-200 p-8 text-center space-y-3">
          <CheckCircle size={36} weight="fill" className="mx-auto text-emerald-600" />
          <h2 className="text-xl font-bold text-[#0B1F36]">{t('exitPulse.completed.title')}</h2>
          <p className="text-sm text-[#4A5B6D] max-w-lg mx-auto">{t('exitPulse.completed.desc')}</p>
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#0B1F36] text-white text-sm font-semibold"
          >
            {t('exitPulse.backDashboard')}
          </Link>
        </div>
      ) : (
        <ExitPulseForm
          companyName={status.companyName}
          onSubmit={handleSubmit}
          busy={submitting}
        />
      )}
    </div>
  )
}
