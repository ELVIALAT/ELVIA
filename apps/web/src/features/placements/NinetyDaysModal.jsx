import { useTranslation } from 'react-i18next'
import { CheckCircle, Compass, RocketLaunch, UsersThree, X } from '@phosphor-icons/react'

export default function NinetyDaysModal({
  open,
  onClose,
  newRole,
  newCompany,
  interestedIn90Days,
  promoCode,
  requesting,
  onActivateBenefit,
}) {
  const { t } = useTranslation('modules')
  if (!open) return null

  const pillars = [
    {
      Icon: Compass,
      badge: '01',
      title: t('placement.ninetyDays.pillars.plan.title'),
      desc: t('placement.ninetyDays.pillars.plan.desc'),
    },
    {
      Icon: UsersThree,
      badge: '02',
      title: t('placement.ninetyDays.pillars.allies.title'),
      desc: t('placement.ninetyDays.pillars.allies.desc'),
    },
    {
      Icon: RocketLaunch,
      badge: '03',
      title: t('placement.ninetyDays.pillars.followup.title'),
      desc: t('placement.ninetyDays.pillars.followup.desc'),
    },
  ]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="elvia-90days-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F36]/70 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-2xl rounded-3xl bg-white border border-[#0B1F36]/12 shadow-2xl overflow-hidden my-6">
        {/* Cabecera Azul Marino + Puente Turquesa */}
        <div className="bg-[#0B1F36] text-white px-6 py-6 sm:px-8 sm:py-7 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('placement.ninetyDays.closeAria')}
            className="absolute right-4 top-4 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={20} weight="bold" />
          </button>

          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5EEAD4]">
            {t('placement.ninetyDays.badge')}
          </p>
          <h2 id="elvia-90days-title" className="mt-2 text-xl sm:text-2xl font-bold tracking-[-0.025em] leading-snug pr-8">
            {t('placement.ninetyDays.headline', { role: newRole, company: newCompany })}
          </h2>
          <p className="mt-2.5 text-sm text-white/85 leading-relaxed">
            {t('placement.ninetyDays.leadMessage')}
          </p>
        </div>
        <div className="h-1 w-full bg-[#00B4B8]" />

        <div className="p-6 sm:p-8 space-y-6 bg-[#FAF9F6]">
          <p className="text-sm font-medium text-[#0B1F36] leading-relaxed bg-white border border-[#0B1F36]/10 rounded-2xl p-4">
            {t('placement.ninetyDays.bridgeCopy')}
          </p>

          {/* 3 pilares de onboarding 90Days */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {pillars.map(({ Icon, badge, title, desc }) => (
              <div
                key={badge}
                className="rounded-2xl bg-white border border-[#0B1F36]/10 p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#007A7D]">{badge}</span>
                  <Icon size={20} weight="duotone" className="text-[#0B1F36]" />
                </div>
                <h3 className="text-sm font-semibold text-[#0B1F36] leading-snug">
                  {title}
                </h3>
                <p className="text-xs text-[#4A5B6D] leading-relaxed">
                  {desc}
                </p>
              </div>
            ))}
          </div>

          {/* Oferta Preferencial Alumni */}
          <div className="rounded-2xl border border-[#007A7D]/25 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF8F8] text-[#007A7D] px-3 py-1 text-xs font-bold uppercase tracking-wider">
                {t('placement.ninetyDays.discountTag')}
              </span>
              <span className="text-xs font-semibold text-[#64748B]">
                {t('placement.ninetyDays.pricingPending')}
              </span>
            </div>

            {interestedIn90Days ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                  <CheckCircle size={18} weight="fill" />
                  <span>{t('placement.ninetyDays.activatedTitle')}</span>
                </div>
                <p className="text-xs text-emerald-900/85 leading-relaxed">
                  {t('placement.ninetyDays.activatedDesc')}
                </p>
                {promoCode && (
                  <p className="pt-1 text-xs font-mono font-bold text-[#0B1F36]">
                    {t('placement.ninetyDays.codeLabel')}: <span className="px-2 py-0.5 rounded bg-white border border-emerald-300">{promoCode}</span>
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                {t('placement.ninetyDays.offerDesc')}
              </p>
            )}
          </div>

          {/* Acciones */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 rounded-xl border border-[#0B1F36]/15 bg-white text-sm font-semibold text-[#4A5B6D] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {interestedIn90Days ? t('placement.ninetyDays.continueBtn') : t('placement.ninetyDays.laterBtn')}
            </button>
            {!interestedIn90Days && (
              <button
                type="button"
                onClick={onActivateBenefit}
                disabled={requesting}
                className="min-h-[48px] px-6 rounded-xl bg-[#007A7D] text-white text-sm font-semibold hover:bg-[#006366] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {requesting ? t('placement.ninetyDays.activatingCta') : t('placement.ninetyDays.activateCta')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
