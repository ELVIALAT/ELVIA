// features/landing/components/ComunidadSection.jsx
// Pilar transversal: "Creamos Comunidad" — siguiente gran evolución del ecosistema ELVIA®.
import { UsersFour, Handshake, PresentationChart, Sparkle } from '@phosphor-icons/react'

const PILLAR_ICONS = [UsersFour, Handshake, PresentationChart]

export default function ComunidadSection({ t }) {
  const c = t.comunidad

  return (
    <section id="comunidad" className="relative overflow-hidden bg-gradient-to-br from-[#0B1F36] via-[#0d2a47] to-[#0B1F36] text-white py-16 sm:py-20 scroll-mt-20">
      <div
        className="pointer-events-none absolute -right-24 top-0 w-96 h-96 rounded-full opacity-20 blur-[110px]"
        style={{ background: 'radial-gradient(circle, #14B8C4 0%, transparent 70%)' }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center space-y-3 mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#14B8C4]/15 border border-[#14B8C4]/40 text-[#5eead4] text-xs font-bold uppercase tracking-wider">
            <Sparkle size={13} weight="fill" className="text-[#14B8C4]" />
            <span>{c.eyebrow}</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            {c.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {c.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {c.pillars.map((p, idx) => {
            const Icon = PILLAR_ICONS[idx] || UsersFour
            return (
              <div
                key={idx}
                className="rounded-2xl bg-white/8 backdrop-blur-sm border border-white/15 p-6 space-y-3 hover:border-[#14B8C4]/50 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-[#14B8C4]/20 border border-[#14B8C4]/40 flex items-center justify-center text-[#5eead4]">
                  <Icon size={21} weight="duotone" />
                </div>
                <h3 className="text-base font-bold text-white">{p.title}</h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{p.desc}</p>
              </div>
            )
          })}
        </div>

        <div className="mt-8 text-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-xs font-semibold text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {c.badgeStatus}
          </span>
        </div>
      </div>
    </section>
  )
}
