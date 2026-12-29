import { Trans, useTranslation } from 'react-i18next'
import {
  IconAutoconocimiento,
  IconCvHarvard,
  IconEntrevista,
  IconPrivacidad,
} from '../icons/ElviaIcons'

const CYAN = '#00B4B8'

const PILLARS = [
  { key: 'strategy', icon: IconAutoconocimiento },
  { key: 'documents', icon: IconCvHarvard },
  { key: 'interviews', icon: IconEntrevista },
]

export default function ParticipantValuePanel({ orgName = null, accentColor = CYAN }) {
  const { t } = useTranslation('auth')

  return (
    <aside className="relative overflow-hidden rounded-[36px] bg-[#0B1F36] p-7 sm:p-10 text-white shadow-[0_24px_60px_-24px_rgba(11,31,54,0.45)]">
      {/* Acentos geométricos sutiles de línea (cero orbes blur-3xl) */}
      <span
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute top-6 right-7 w-5 h-5 rounded-full border border-white/25"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute bottom-7 left-7 w-2.5 h-2.5 rounded-full bg-[#00B4B8]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 right-0 h-1"
        style={{ backgroundColor: accentColor || CYAN }}
      />

      <div className="relative z-10 flex flex-col justify-between gap-7">
        <div className="flex items-start justify-between gap-5">
          <div className="space-y-3 min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.08] border border-white/15 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#5EEAD4]">
              <IconAutoconocimiento size={14} accent="#5EEAD4" />
              <span>{t('panel.eyebrow')}</span>
            </div>

            <h2
              className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] leading-tight text-white"
              style={{ color: '#ffffff' }}
            >
              {orgName
                ? t('panel.orgTitle', { org: orgName })
                : t('panel.genericTitle')}
            </h2>

            <p className="text-sm sm:text-base text-white/75 leading-relaxed">
              {t('panel.subtitle')}
            </p>
          </div>

          <img
            src="/landing-v3/hero-editorial-v3.svg"
            alt=""
            aria-hidden="true"
            className="hidden sm:block w-36 shrink-0 select-none"
          />
        </div>

        <div className="space-y-3">
          {PILLARS.map((item) => {
            const Icon = item.icon
            const title = t(`panel.pillars.${item.key}.title`)
            const desc = t(`panel.pillars.${item.key}.desc`)
            return (
              <div
                key={item.key}
                className="flex items-start gap-3.5 rounded-[22px] border border-white/12 bg-white/[0.06] p-4"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#00B4B8]/15 border border-[#00B4B8]/30 text-white shrink-0">
                  <Icon size={20} accent="#5EEAD4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white" style={{ color: '#ffffff' }}>
                    {title}
                  </h3>
                  <p className="mt-0.5 text-xs text-white/75 leading-relaxed">{desc}</p>
                </div>
              </div>
            )
          })}
        </div>

        <div className="border-t border-white/12 pt-4 flex items-start gap-2.5 text-xs text-white/75 leading-relaxed">
          <IconPrivacidad size={18} accent="#5EEAD4" className="text-white shrink-0 mt-0.5" />
          <span>
            <Trans
              i18nKey="auth:panel.privacy"
              components={{ b: <strong className="text-white" /> }}
            />
          </span>
        </div>
      </div>
    </aside>
  )
}
