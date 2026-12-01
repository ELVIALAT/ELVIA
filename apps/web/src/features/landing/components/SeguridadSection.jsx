// features/landing/components/SeguridadSection.jsx
// Sección 8: Privacidad por diseño, aislamiento multi-tenant y cumplimiento por país (LFPDPPP, LGPD, GDPR).
import { ShieldCheck, LockKey, Database, ClockCountdown } from '@phosphor-icons/react'

const PILLAR_ICONS = [Database, ShieldCheck, LockKey, ClockCountdown]

export default function SeguridadSection({ t }) {
  const s = t.seguridad

  return (
    <section id="seguridad" className="bg-[#0B1F36] text-white py-16 sm:py-22 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-14">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#14B8C4]">
            {s.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight mt-2 text-white">
            {s.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
            {s.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {s.pillars.map((pillar, idx) => {
            const Icon = PILLAR_ICONS[idx] || ShieldCheck
            return (
              <div
                key={idx}
                className="rounded-2xl bg-white/5 border border-white/10 p-6 space-y-3 hover:border-[#14B8C4]/45 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-[#14B8C4]/15 border border-[#14B8C4]/30 flex items-center justify-center text-[#14B8C4]">
                  <Icon size={21} weight="duotone" />
                </div>
                <h3 className="text-base font-bold text-white leading-snug">{pillar.title}</h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{pillar.desc}</p>
              </div>
            )
          })}
        </div>

        {/* Badges de cumplimiento regional */}
        <div className="mt-10 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-center gap-3 flex-wrap">
          <span className="text-xs font-semibold text-slate-400">{s.regulationsLabel}</span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {s.regulations.map((reg) => (
              <span
                key={reg}
                className="px-3 py-1 rounded-full text-xs font-bold bg-white/10 border border-white/15 text-[#5eead4]"
              >
                {reg}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
