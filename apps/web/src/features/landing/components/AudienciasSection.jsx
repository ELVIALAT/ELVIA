// features/landing/components/AudienciasSection.jsx
// Dos líneas institucionales equilibradas (Empresas RR. HH. y Universidades) con CTAs táctiles >= 48px.
import { Buildings, GraduationCap, CheckCircle, ArrowRight } from '@phosphor-icons/react'

const CARD_ICONS = [Buildings, GraduationCap]

export default function AudienciasSection({ t, onSelectTipo, edition = 'editorial' }) {
  const a = t.audiencias
  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-white' : 'bg-[#FAF9F6]'
  const btnRadius = isExecutive ? 'rounded-xl' : 'rounded-full'

  const handleCta = (idx) => {
    const tipo = t.contacto.tipos[idx]?.value
    if (tipo && onSelectTipo) onSelectTipo(tipo)
    document.getElementById('contacto-comercial')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section
      id="para-quien"
      className={`${sectionBg} py-14 sm:py-20 border-t border-[#0B1F36]/[0.08] scroll-mt-20`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-14">
          <p className="text-xs sm:text-[13px] font-semibold text-[#007A7D]">
            {a.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-4xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-[1.16] mt-2">
            {a.title}
          </h2>
          <p className="text-sm sm:text-base text-[#4A5B6D] mt-3 leading-relaxed">
            {a.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {a.cards.map((card, idx) => {
            const Icon = CARD_ICONS[idx] || Buildings
            const isNavyAnchor = isExecutive && idx === 0
            const hasTopArc = !isExecutive && idx === 0

            return (
              <div
                key={idx}
                className={`rounded-2xl p-6 sm:p-8 flex flex-col justify-between border ${
                  isNavyAnchor
                    ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                    : `bg-white text-[#0B1F36] border-[#0B1F36]/10 ${hasTopArc ? 'border-t-2 border-t-[#00B4B8]' : ''}`
                }`}
              >
                <div className="space-y-4">
                  <span
                    className={`inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-full ${
                      isNavyAnchor
                        ? 'bg-white/10 text-white border border-white/15'
                        : 'bg-[#FAF9F6] text-[#007A7D] border border-[#0B1F36]/[0.08]'
                    }`}
                  >
                    <Icon
                      size={15}
                      weight="regular"
                      className={isNavyAnchor ? 'text-[#00B4B8]' : 'text-[#007A7D]'}
                    />
                    <span>{card.badge}</span>
                  </span>

                  <h3 className={`text-xl sm:text-2xl font-semibold tracking-[-0.02em] leading-snug ${isNavyAnchor ? 'text-white' : 'text-[#0B1F36]'}`}>
                    {card.title}
                  </h3>
                  <p className={`text-sm leading-relaxed ${isNavyAnchor ? 'text-white/80' : 'text-[#4A5B6D]'}`}>
                    {card.desc}
                  </p>

                  <ul className="space-y-2.5 pt-2">
                    {card.bullets.map((b, bi) => (
                      <li
                        key={bi}
                        className={`flex items-start gap-2.5 text-sm ${isNavyAnchor ? 'text-white/90' : 'text-[#0B1F36]'}`}
                      >
                        <CheckCircle
                          size={17}
                          weight="regular"
                          className={isNavyAnchor ? 'text-[#00B4B8] shrink-0 mt-0.5' : 'text-[#007A7D] shrink-0 mt-0.5'}
                        />
                        <span className="leading-relaxed">{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleCta(idx)}
                  className={`mt-8 w-full min-h-[48px] px-6 ${btnRadius} text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                    isNavyAnchor
                      ? 'bg-white text-[#0B1F36] hover:bg-[#F4F8FB]'
                      : idx === 0
                        ? 'bg-[#0B1F36] text-white hover:bg-[#132C4A]'
                        : 'bg-white text-[#0B1F36] border border-[#0B1F36]/20 hover:border-[#0B1F36]/40 hover:bg-[#0B1F36]/[0.03]'
                  }`}
                >
                  <span>{card.cta}</span>
                  <ArrowRight size={15} weight="bold" />
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
