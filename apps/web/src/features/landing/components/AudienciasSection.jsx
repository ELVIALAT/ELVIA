// features/landing/components/AudienciasSection.jsx
// Sección 7: Dos líneas institucionales (Empresas B2B RRHH y Universidades — sin B2C).
import { Buildings, GraduationCap, CheckCircle, ArrowRight } from '@phosphor-icons/react'

const CARD_META = [
  { Icon: Buildings, highlight: true },
  { Icon: GraduationCap, highlight: false },
]

export default function AudienciasSection({ t, onSelectTipo }) {
  const a = t.audiencias

  const handleCta = (idx) => {
    const tipo = t.contacto.tipos[idx]?.value
    if (tipo && onSelectTipo) onSelectTipo(tipo)
    document.getElementById('contacto-comercial')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section id="para-quien" className="bg-[#F5F8FC] py-16 sm:py-22 border-y border-slate-200/80 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-14">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#0891B2]">
            {a.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B1F36] tracking-tight mt-2">
            {a.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            {a.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {a.cards.map((card, idx) => {
            const { Icon, highlight } = CARD_META[idx] || CARD_META[0]
            return (
              <div
                key={idx}
                className={`rounded-3xl p-7 sm:p-8 flex flex-col justify-between border transition-shadow ${
                  highlight
                    ? 'bg-[#0B1F36] text-white border-[#14B8C4]/50 shadow-xl'
                    : 'bg-white text-slate-900 border-slate-200 shadow-sm hover:shadow-md'
                }`}
              >
                <div className="space-y-4">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full ${
                      highlight
                        ? 'bg-[#14B8C4]/20 text-[#5eead4] border border-[#14B8C4]/40'
                        : 'bg-[#F5F8FC] text-[#0891B2] border border-slate-200'
                    }`}
                  >
                    <Icon size={14} weight="duotone" />
                    {card.badge}
                  </span>

                  <h3 className={`text-2xl font-extrabold tracking-tight ${highlight ? 'text-white' : 'text-[#0B1F36]'}`}>
                    {card.title}
                  </h3>
                  <p className={`text-sm leading-relaxed ${highlight ? 'text-slate-300' : 'text-slate-600'}`}>
                    {card.desc}
                  </p>

                  <ul className="space-y-2.5 pt-2">
                    {card.bullets.map((b, bi) => (
                      <li
                        key={bi}
                        className={`flex items-start gap-2.5 text-sm ${highlight ? 'text-slate-200' : 'text-slate-700'}`}
                      >
                        <CheckCircle
                          size={17}
                          weight="fill"
                          className={highlight ? 'text-[#14B8C4] shrink-0 mt-0.5' : 'text-[#059669] shrink-0 mt-0.5'}
                        />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleCta(idx)}
                  className={`mt-8 w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    highlight
                      ? 'bg-[#14B8C4] text-[#0B1F36] hover:bg-[#22d3ee]'
                      : 'bg-[#0B1F36] text-white hover:bg-[#123254]'
                  }`}
                >
                  {card.cta}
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
