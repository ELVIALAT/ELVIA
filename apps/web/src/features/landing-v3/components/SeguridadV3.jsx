// features/landing-v3/components/SeguridadV3.jsx
// Bloque 7 (#seguridad): Confidencialidad en lenguaje humano ejecutivo sobre #0B1F36,
// bordes redondeados amplios (rounded-[28px]/rounded-[32px]) y ficha técnica desplegable.
import { useState } from 'react'
import { CaretDown } from '@phosphor-icons/react'
import {
  IconCompania,
  IconPrivacidad,
  IconSeguridadIA,
} from '../../../components/icons/ElviaIcons'

const CARD_ICONS = [IconCompania, IconPrivacidad, IconSeguridadIA]

export default function SeguridadV3({ t }) {
  const [specsOpen, setSpecsOpen] = useState(false)
  const s = t.seguridad

  return (
    <section
      id="seguridad"
      className="py-14 sm:py-18 lg:py-20 scroll-mt-20 bg-[#0B1F36] text-white"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-8 sm:mb-11">
          <h2 className="text-3xl sm:text-[2.5rem] font-semibold tracking-[-0.03em] leading-[1.12] text-white">
            {`${s.titleLead} ${s.titleAccent}`}
          </h2>
          <p className="text-sm sm:text-base mt-3 leading-relaxed text-white/80">
            {s.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {s.cards.map((card, idx) => {
            const Icon = CARD_ICONS[idx] || IconSeguridadIA
            return (
              <div
                key={idx}
                className="rounded-[28px] p-5 sm:p-7 flex items-start md:flex-col gap-4 border bg-white/[0.05] border-white/12"
              >
                <div className="w-11 h-11 rounded-[16px] flex items-center justify-center shrink-0 border bg-white/[0.07] border-white/15 text-white">
                  <Icon size={22} accent="#5EEAD4" />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <h3 className="text-base sm:text-lg font-semibold leading-snug tracking-[-0.015em] text-white">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-white/75">
                    {card.desc}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-8 flex flex-col items-center">
          <button
            type="button"
            aria-expanded={specsOpen}
            onClick={() => setSpecsOpen((prev) => !prev)}
            className="min-h-[48px] px-6 rounded-full text-xs sm:text-sm font-semibold border transition-colors inline-flex items-center justify-center gap-2 bg-white/[0.06] border-white/20 text-white hover:bg-white/12 cursor-pointer"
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
              className="w-full max-w-4xl mt-5 rounded-[32px] p-6 sm:p-7 border space-y-4 bg-white/[0.05] border-white/15 text-white"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {s.techSpecs.items.map((spec, idx) => (
                  <div key={idx} className="space-y-1">
                    <p className="text-xs font-semibold text-[#00B4B8]">
                      {spec.label}
                    </p>
                    <p className="text-xs leading-relaxed text-white/80">
                      {spec.detail}
                    </p>
                  </div>
                ))}
              </div>

              <div className="pt-3.5 border-t border-white/12 flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
                <span className="font-medium">{s.techSpecs.frameworksLabel}</span>
                <span className="font-semibold text-white">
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
