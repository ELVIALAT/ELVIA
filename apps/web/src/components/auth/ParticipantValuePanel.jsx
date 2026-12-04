import {
  ChatsCircle,
  Compass,
  FileText,
  ShieldCheck,
  Sparkle,
} from '@phosphor-icons/react'
import { Trans, useTranslation } from 'react-i18next'

const NAVY = '#0B1F36'
const CYAN = '#14B8C4'

const PILLARS = [
  { key: 'strategy', icon: Compass },
  { key: 'documents', icon: FileText },
  { key: 'interviews', icon: ChatsCircle },
]

export default function ParticipantValuePanel({ orgName = null, accentColor = CYAN }) {
  const { t } = useTranslation('auth')

  return (
    <aside
      className="relative overflow-hidden rounded-3xl p-7 sm:p-10 text-white shadow-xl"
      style={{ background: `linear-gradient(155deg, ${NAVY} 0%, #102B48 100%)` }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            `radial-gradient(55% 45% at 90% 10%, ${CYAN}35 0%, transparent 70%),` +
            `radial-gradient(45% 40% at 10% 95%, ${accentColor}26 0%, transparent 70%)`,
        }}
      />

      <div className="relative z-10 flex flex-col justify-between gap-7">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#5eead4]">
            <Sparkle size={13} weight="duotone" />
            <span>{t('panel.eyebrow')}</span>
          </div>

          <h2
            className="text-2xl sm:text-3xl font-extrabold leading-tight text-white"
            style={{ color: '#ffffff' }}
          >
            {orgName
              ? t('panel.orgTitle', { org: orgName })
              : t('panel.genericTitle')}
          </h2>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {t('panel.subtitle')}
          </p>
        </div>

        <div className="space-y-3">
          {PILLARS.map((item) => {
            const Icon = item.icon
            const title = t(`panel.pillars.${item.key}.title`)
            const desc = t(`panel.pillars.${item.key}.desc`)
            return (
              <div
                key={item.key}
                className="flex items-start gap-3.5 rounded-2xl border border-white/12 bg-white/[0.06] p-4"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#14B8C4]/20 border border-[#14B8C4]/35 text-[#5eead4] shrink-0">
                  <Icon size={18} weight="duotone" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white" style={{ color: '#ffffff' }}>
                    {title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">{desc}</p>
                </div>
              </div>
            )
          })}
        </div>

        <div className="border-t border-white/15 pt-4 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
          <ShieldCheck size={17} weight="duotone" className="text-[#5eead4] shrink-0 mt-0.5" />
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
