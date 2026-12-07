// features/landing/components/ExperienciaComprobadaSection.jsx
// Bloque de Experiencia Comprobada y Alcance Hispanoamérica / Multilingüe:
// bento táctil 2x2 en móvil (4 columnas en desktop) con placeholders X y tarjeta dinámica al tocar.
import { useState } from 'react'
import {
  IconAutoconocimiento,
  IconBienestar,
  IconCompania,
  IconMetricas,
} from '../../../components/icons/ElviaIcons'

const METRIC_ICONS = {
  anios: IconMetricas,
  personas: IconAutoconocimiento,
  meses: IconBienestar,
  desde1: IconCompania,
}

export default function ExperienciaComprobadaSection({ t, edition = 'editorial', compact = false }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const exp = t.experiencia
  if (!exp) return null

  const metrics = exp.metrics || []
  const active = metrics[activeIndex] || metrics[0]
  const isExecutive = edition === 'executive'

  return (
    <section
      id="experiencia-elvia"
      className={`border-b border-[#0B1F36]/[0.08] ${compact ? 'py-7 sm:py-10' : 'py-10 sm:py-14'} ${
        isExecutive ? 'bg-white' : 'bg-[#FAF9F6]'
      }`}
    >
      <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${compact ? 'space-y-4 sm:space-y-5' : 'space-y-6'}`}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className={`space-y-1 ${compact ? 'max-w-none' : 'max-w-3xl'}`}>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
              {exp.eyebrow}
            </p>
            <h2 className={`font-semibold text-[#0B1F36] tracking-[-0.03em] leading-[1.15] ${compact ? 'text-lg sm:text-[1.55rem]' : 'text-xl sm:text-[1.85rem]'}`}>
              {exp.title}
            </h2>
          </div>
          <p className="text-xs font-medium text-[#007A7D] shrink-0">
            {exp.hint}
          </p>
        </div>

        <div
          data-testid="landing-experiencia-grid"
          className={`grid grid-cols-2 lg:grid-cols-4 ${compact ? 'gap-2.5 sm:gap-3' : 'gap-3 sm:gap-4'}`}
        >
          {metrics.map((metric, idx) => {
            const selected = idx === activeIndex
            const Icon = METRIC_ICONS[metric.id] || IconMetricas
            return (
              <button
                key={metric.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveIndex(idx)}
                className={`min-h-[48px] ${compact ? 'p-3 sm:p-4 gap-2' : 'p-4 sm:p-5 gap-3'} rounded-2xl border text-left transition-colors flex flex-col justify-between ${
                  selected
                    ? 'bg-[#EBF8F8] border-[#00B4B8] shadow-xs'
                    : 'bg-white border-[#0B1F36]/10 hover:border-[#007A7D]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon size={compact ? 18 : 20} accent={selected ? '#007A7D' : '#00B4B8'} />
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full ${selected ? 'bg-[#007A7D]' : 'bg-[#0B1F36]/15'}`}
                  />
                </div>
                <div className="space-y-0.5">
                  <p className={`font-semibold text-[#0B1F36] tracking-[-0.03em] leading-none tabular-nums ${compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'}`}>
                    {metric.value}
                  </p>
                  <p className="text-xs sm:text-sm font-medium text-[#4A5B6D] leading-snug">
                    {metric.label}
                  </p>
                </div>
              </button>
            )
          })}
        </div>

        <div className="space-y-2">
          {active && (
            <div
              data-testid="landing-experiencia-detail"
              className="border-l-[3px] border-l-[#00B4B8] bg-white rounded-r-xl px-4 py-2.5 text-xs sm:text-sm text-[#0B1F36] leading-relaxed shadow-2xs"
            >
              <span className="font-semibold text-[#007A7D] mr-2 tabular-nums">
                {active.value}
              </span>
              <span>{active.detail}</span>
            </div>
          )}
          <p className={`text-xs text-[#64748B] leading-relaxed ${compact ? 'max-w-none' : 'max-w-[78ch]'}`}>
            {exp.footnote}
          </p>
        </div>
      </div>
    </section>
  )
}
