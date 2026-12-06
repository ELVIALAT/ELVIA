// features/landing/components/SeguridadSection.jsx
// Bloque 4 consolidado (id="seguridad"): Confidencialidad en lenguaje humano ejecutivo
// (cero jerga "tenant", "PostgreSQL RLS" o "TOTP" en la vista principal)
// + ficha técnica desplegable bajo demanda para TI, Seguridad y Legal.
import { useState } from 'react'
import { Buildings, CaretDown, LockKey, ShieldCheck } from '@phosphor-icons/react'

const CARD_ICONS = [Buildings, LockKey, ShieldCheck]

export default function SeguridadSection({ t, edition = 'editorial' }) {
  const [specsOpen, setSpecsOpen] = useState(false)
  const s = t.seguridad
  const isExecutive = edition === 'executive'

  return (
    <section
      id="seguridad"
      className={`py-12 sm:py-16 lg:py-20 scroll-mt-20 ${
        isExecutive
          ? 'bg-[#0B1F36] text-white'
          : 'bg-white text-[#0B1F36] border-y border-[#0B1F36]/[0.08]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-8 sm:mb-11">
          <p className={`text-xs sm:text-[13px] font-medium ${isExecutive ? 'text-[#00B4B8]' : 'text-[#007A7D]'}`}>
            {s.eyebrow}
          </p>
          <h2
            className={`text-2xl sm:text-[2.35rem] font-semibold tracking-[-0.035em] leading-[1.13] mt-2 ${
              isExecutive ? 'text-white' : 'text-[#0B1F36]'
            }`}
          >
            <span>{s.titleLead} </span>
            <em className={`italic font-normal ${isExecutive ? 'text-[#00B4B8]' : 'text-[#007A7D]'}`}>
              {s.titleAccent}
            </em>
          </h2>
          <p className={`text-sm sm:text-base mt-2.5 leading-relaxed ${isExecutive ? 'text-white/80' : 'text-[#4A5B6D]'}`}>
            {s.subtitle}
          </p>
        </div>

        {/* 3 compromisos claros (compactos horizontales en móvil, 3 columnas en md+) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
          {s.cards.map((card, idx) => {
            const Icon = CARD_ICONS[idx] || ShieldCheck
            return (
              <div
                key={idx}
                className={`rounded-2xl p-4 sm:p-6 flex items-start md:flex-col gap-3.5 border ${
                  isExecutive
                    ? 'bg-white/[0.04] border-white/12'
                    : 'bg-[#FAF9F6] border-[#0B1F36]/[0.08]'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    isExecutive
                      ? 'bg-white/[0.06] border-white/12 text-[#00B4B8]'
                      : 'bg-white border-[#0B1F36]/[0.08] text-[#007A7D]'
                  }`}
                >
                  <Icon size={20} weight="regular" />
                </div>
                <div className="space-y-1 min-w-0">
                  <h3
                    className={`text-sm sm:text-base font-semibold leading-snug tracking-[-0.015em] ${
                      isExecutive ? 'text-white' : 'text-[#0B1F36]'
                    }`}
                  >
                    {card.title}
                  </h3>
                  <p className={`text-xs sm:text-sm leading-relaxed ${isExecutive ? 'text-white/75' : 'text-[#4A5B6D]'}`}>
                    {card.desc}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        {/* Botón desplegable para TI, Seguridad de la Información y Legal (min-h-[48px]) */}
        <div className="mt-7 flex flex-col items-center">
          <button
            type="button"
            aria-expanded={specsOpen}
            onClick={() => setSpecsOpen((prev) => !prev)}
            className={`min-h-[48px] px-5 rounded-full text-xs sm:text-sm font-semibold border transition-colors inline-flex items-center justify-center gap-2 ${
              isExecutive
                ? 'bg-white/[0.06] border-white/18 text-white hover:bg-white/10'
                : 'bg-[#FAF9F6] border-[#0B1F36]/14 text-[#0B1F36] hover:bg-[#F4F8FB]'
            }`}
          >
            <span>{specsOpen ? s.techToggleClose : s.techToggleOpen}</span>
            <CaretDown
              size={15}
              weight="bold"
              className={`transition-transform ${specsOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {specsOpen && (
            <div
              data-testid="security-tech-specs"
              className={`w-full max-w-4xl mt-5 rounded-2xl p-5 sm:p-6 border space-y-4 ${
                isExecutive
                  ? 'bg-white/[0.05] border-white/15 text-white'
                  : 'bg-[#FAF9F6] border-[#0B1F36]/10 text-[#0B1F36]'
              }`}
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {s.techSpecs.items.map((spec, idx) => (
                  <div key={idx} className="space-y-1">
                    <p className={`text-xs font-semibold ${isExecutive ? 'text-[#00B4B8]' : 'text-[#007A7D]'}`}>
                      {spec.label}
                    </p>
                    <p className={`text-xs leading-relaxed ${isExecutive ? 'text-white/80' : 'text-[#4A5B6D]'}`}>
                      {spec.detail}
                    </p>
                  </div>
                ))}
              </div>

              <div
                className={`pt-3.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs ${
                  isExecutive ? 'border-white/12 text-white/80' : 'border-[#0B1F36]/[0.08] text-[#4A5B6D]'
                }`}
              >
                <span className="font-medium">{s.techSpecs.frameworksLabel}</span>
                <span className={`font-semibold ${isExecutive ? 'text-white' : 'text-[#0B1F36]'}`}>
                  {s.techSpecs.frameworks}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
