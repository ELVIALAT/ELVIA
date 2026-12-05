// features/landing/components/ComunidadSection.jsx
// Pilar transversal luminoso y humano: "Creamos Comunidad" / "Building Community".
import { UsersFour, Handshake, PresentationChart } from '@phosphor-icons/react'

const PILLAR_ICONS = [UsersFour, Handshake, PresentationChart]

export default function ComunidadSection({ t, edition = 'editorial' }) {
  const c = t.comunidad
  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-[#F4F8FB]' : 'bg-white'

  return (
    <section
      id="comunidad"
      className={`${sectionBg} py-14 sm:py-20 border-t border-[#0B1F36]/[0.08] scroll-mt-20`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center space-y-3 mb-10 sm:mb-12">
          <p className="text-xs sm:text-[13px] font-semibold text-[#007A7D]">
            {c.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.16] text-[#0B1F36]">
            {c.title}
          </h2>
          <p className="text-sm sm:text-base text-[#4A5B6D] leading-relaxed">
            {c.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {c.pillars.map((p, idx) => {
            const Icon = PILLAR_ICONS[idx] || UsersFour
            return (
              <div
                key={idx}
                className="rounded-2xl bg-white border border-[#0B1F36]/10 p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/[0.08] flex items-center justify-center text-[#007A7D]">
                  <Icon size={20} weight="regular" />
                </div>
                <h3 className="text-base font-semibold text-[#0B1F36] tracking-[-0.015em]">
                  {p.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                  {p.desc}
                </p>
              </div>
            )
          })}
        </div>

        <div className="mt-8 text-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#EBF8F8] text-xs font-medium text-[#007A7D]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#007A7D]" aria-hidden="true" />
            <span>{c.badgeStatus}</span>
          </span>
        </div>
      </div>
    </section>
  )
}
