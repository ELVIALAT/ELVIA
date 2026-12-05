// features/landing/components/SeguridadSection.jsx
// Privacidad por diseño, aislamiento multi-tenant y marcos normativos (luminoso en editorial; bloque institucional #0B1F36 en executive).
import { ShieldCheck, LockKey, Database, ClockCountdown } from '@phosphor-icons/react'

const PILLAR_ICONS = [Database, ShieldCheck, LockKey, ClockCountdown]

export default function SeguridadSection({ t, edition = 'editorial' }) {
  const s = t.seguridad
  const isExecutive = edition === 'executive'

  return (
    <section
      id="seguridad"
      className={`py-14 sm:py-20 scroll-mt-20 ${
        isExecutive
          ? 'bg-[#0B1F36] text-white'
          : 'bg-white text-[#0B1F36] border-y border-[#0B1F36]/[0.08]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-14">
          <p className={`text-xs sm:text-[13px] font-semibold ${isExecutive ? 'text-[#00B4B8]' : 'text-[#007A7D]'}`}>
            {s.eyebrow}
          </p>
          <h2 className={`text-2xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.16] mt-2 ${isExecutive ? 'text-white' : 'text-[#0B1F36]'}`}>
            {s.title}
          </h2>
          <p className={`text-sm sm:text-base mt-3 leading-relaxed ${isExecutive ? 'text-white/80' : 'text-[#4A5B6D]'}`}>
            {s.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {s.pillars.map((pillar, idx) => {
            const Icon = PILLAR_ICONS[idx] || ShieldCheck
            return (
              <div
                key={idx}
                className={`rounded-2xl p-5 sm:p-6 space-y-3 border ${
                  isExecutive
                    ? 'bg-white/[0.04] border-white/12'
                    : 'bg-[#FAF9F6] border-[#0B1F36]/[0.08]'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                    isExecutive
                      ? 'bg-white/[0.06] border-white/12 text-[#00B4B8]'
                      : 'bg-white border-[#0B1F36]/[0.08] text-[#007A7D]'
                  }`}
                >
                  <Icon size={20} weight="regular" />
                </div>
                <h3 className={`text-base font-semibold leading-snug tracking-[-0.015em] ${isExecutive ? 'text-white' : 'text-[#0B1F36]'}`}>
                  {pillar.title}
                </h3>
                <p className={`text-xs sm:text-sm leading-relaxed ${isExecutive ? 'text-white/75' : 'text-[#4A5B6D]'}`}>
                  {pillar.desc}
                </p>
              </div>
            )
          })}
        </div>

        <div
          className={`mt-10 pt-8 border-t flex flex-col sm:flex-row items-center justify-center gap-3 flex-wrap ${
            isExecutive ? 'border-white/12' : 'border-[#0B1F36]/[0.08]'
          }`}
        >
          <span className={`text-xs font-medium ${isExecutive ? 'text-white/70' : 'text-[#64748B]'}`}>
            {s.regulationsLabel}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {s.regulations.map((reg) => (
              <span
                key={reg}
                className={`px-3 py-1 rounded-full text-xs font-medium border ${
                  isExecutive
                    ? 'bg-white/[0.06] border-white/15 text-white'
                    : 'bg-[#FAF9F6] border-[#0B1F36]/10 text-[#0B1F36]'
                }`}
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
