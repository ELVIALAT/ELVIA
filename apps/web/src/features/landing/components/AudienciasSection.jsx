// features/landing/components/AudienciasSection.jsx
// Sección 7: Pipeline de 3 líneas (Empresas B2B · Universidades · Profesionales B2C).
import { Buildings, GraduationCap, UserCircle, CheckCircle, ArrowRight } from '@phosphor-icons/react'

const CARD_META = [
  { Icon: Buildings, accent: '#0891B2', highlight: true },
  { Icon: GraduationCap, accent: '#059669', highlight: false },
  { Icon: UserCircle, accent: '#0B1F36', highlight: false },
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {a.cards.map((card, idx) => {
            const { Icon, highlight } = CARD_META[idx] || CARD_META[0]
            return (
              <div
                key={idx}
                className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between border transition-shadow ${
                  highlight
                    ? 'bg-[#0B1F36] text-white border-[#14B8C4]/50 shadow-xl'
                    : 'bg-white text-slate-900 border-slate-200 shadow-sm hover:shadow-md'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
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
                  </div>

                  <h3 className={`text-xl font-extrabold tracking-tight ${highlight ? 'text-white' : 'text-[#0B1F36]'}`}>
                    {card.title}
                  </h3>
                  <p className={`text-sm leading-relaxed ${highlight ? 'text-slate-300' : 'text-slate-600'}`}>
                    {card.desc}
                  </p>

                  <ul className="space-y-2.5 pt-2">
                    {card.bullets.map((b, bi) => (
                      <li
                        key={bi}
                        className={`flex items-start gap-2 text-xs sm:text-sm ${highlight ? 'text-slate-200' : 'text-slate-700'}`}
                      >
                        <CheckCircle
                          size={16}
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
                  className={`mt-7 w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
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
