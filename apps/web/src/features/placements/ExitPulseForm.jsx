import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Lock, ShieldCheck, Star } from '@phosphor-icons/react'

const DIMENSIONS = [
  'exit_treatment_score',
  'leadership_score',
  'culture_score',
  'growth_score',
]

export default function ExitPulseForm({ companyName, onSubmit, busy }) {
  const { t } = useTranslation('modules')
  const [scores, setScores] = useState({
    exit_treatment_score: 0,
    leadership_score: 0,
    culture_score: 0,
    growth_score: 0,
  })
  const [enps, setEnps] = useState(null)
  const [praise, setPraise] = useState('')
  const [critical, setCritical] = useState('')
  const [validationErr, setValidationErr] = useState('')

  const handleFormSubmit = (e) => {
    e.preventDefault()
    const missingDim = DIMENSIONS.some((k) => !scores[k])
    if (missingDim || enps === null) {
      setValidationErr(t('exitPulse.form.validationError'))
      return
    }
    setValidationErr('')
    onSubmit({
      ...scores,
      enps_score: enps,
      praise_text: praise.trim() || null,
      critical_text: critical.trim() || null,
    })
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      className="rounded-2xl bg-white border border-[#0B1F36]/12 p-5 sm:p-8 space-y-6 shadow-sm"
    >
      <div className="rounded-xl bg-[#F4F8FB] border border-[#007A7D]/20 p-4 flex items-start gap-3">
        <ShieldCheck size={22} weight="duotone" className="text-[#007A7D] shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-[#0B1F36] leading-relaxed">
          <p className="font-semibold">{t('exitPulse.form.anonymityTitle')}</p>
          <p className="text-[#4A5B6D] mt-0.5">
            {t('exitPulse.form.anonymityDesc', { company: companyName || t('exitPulse.defaultCompany') })}
          </p>
        </div>
      </div>

      {/* 4 Dimensiones (1–5) */}
      <div className="space-y-4">
        {DIMENSIONS.map((key) => {
          const current = scores[key]
          const label = t(`exitPulse.dimensions.${key}`)
          return (
            <div key={key} className="rounded-xl border border-[#0B1F36]/10 bg-[#FAF9F6] p-4 space-y-2.5">
              <p className="text-sm font-semibold text-[#0B1F36]">{label} *</p>
              <div role="group" aria-label={label} className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((n) => {
                  const active = current === n
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setScores((s) => ({ ...s, [key]: n }))}
                      aria-pressed={active}
                      className={`min-h-[44px] min-w-[52px] px-3 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                          : 'bg-white text-[#0B1F36] border-[#0B1F36]/15 hover:border-[#007A7D]'
                      }`}
                    >
                      <Star size={14} weight={active ? 'fill' : 'regular'} className={active ? 'text-[#5EEAD4]' : 'text-[#007A7D]'} />
                      <span>{n}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* eNPS 0–10 */}
      <div className="rounded-xl border border-[#0B1F36]/10 bg-[#FAF9F6] p-4 space-y-2.5">
        <p className="text-sm font-semibold text-[#0B1F36]">
          {t('exitPulse.form.enpsQuestion', { company: companyName || t('exitPulse.defaultCompany') })} *
        </p>
        <div role="group" aria-label={t('exitPulse.form.enpsAria')} className="grid grid-cols-6 sm:grid-cols-11 gap-1.5">
          {Array.from({ length: 11 }, (_, idx) => {
            const active = enps === idx
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setEnps(idx)}
                aria-pressed={active}
                className={`min-h-[44px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#007A7D] text-white border-[#007A7D]'
                    : 'bg-white text-[#0B1F36] border-[#0B1F36]/15 hover:border-[#007A7D]'
                }`}
              >
                {idx}
              </button>
            )
          })}
        </div>
      </div>

      {/* Preguntas abiertas para síntesis anónima IA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#0B1F36]">{t('exitPulse.form.praiseLabel')}</span>
          <textarea
            rows={3}
            maxLength={600}
            value={praise}
            onChange={(e) => setPraise(e.target.value)}
            placeholder={t('exitPulse.form.praisePlaceholder')}
            className="w-full rounded-xl border border-[#0B1F36]/15 p-3 text-sm text-[#0B1F36] focus:border-[#007A7D] focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#0B1F36]">{t('exitPulse.form.criticalLabel')}</span>
          <textarea
            rows={3}
            maxLength={600}
            value={critical}
            onChange={(e) => setCritical(e.target.value)}
            placeholder={t('exitPulse.form.criticalPlaceholder')}
            className="w-full rounded-xl border border-[#0B1F36]/15 p-3 text-sm text-[#0B1F36] focus:border-[#007A7D] focus:outline-none"
          />
        </label>
      </div>

      {validationErr && (
        <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5">
          {validationErr}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
          <Lock size={14} />
          {t('exitPulse.form.noNamesStored')}
        </span>
        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] px-7 rounded-xl bg-[#007A7D] text-white text-sm font-semibold hover:bg-[#006366] disabled:opacity-50 transition-colors cursor-pointer"
        >
          {busy ? t('exitPulse.form.submitting') : t('exitPulse.form.submit')}
        </button>
      </div>
    </form>
  )
}
