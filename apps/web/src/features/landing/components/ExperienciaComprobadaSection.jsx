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

export default function ExperienciaComprobadaSection({ t, edition = 'editorial' }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const exp = t.experiencia
  if (!exp) return null

  const metrics = exp.metrics || []
  const active = metrics[activeIndex] || metrics[0]
  const isExecutive = edition === 'executive'

  return (
    <section
      id="experiencia-elvia"
      className={`border-b border-[#0B1F36]/[0.08] py-10 sm:py-14 ${
        isExecutive ? 'bg-white' : 'bg-[#FAF9F6]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1.5 max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
              {exp.eyebrow}
            </p>
            <h2 className="text-xl sm:text-[1.85rem] font-semibold text-[#0B1F36] tracking-[-0.03em] leading-[1.15]">
              {exp.title}
            </h2>
          </div>
          <p className="text-xs font-medium text-[#007A7D] shrink-0">
            {exp.hint}
          </p>
        </div>

        <div
          data-testid="landing-experiencia-grid"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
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
                className={`min-h-[48px] p-4 sm:p-5 rounded-2xl border text-left transition-colors flex flex-col justify-between gap-3 ${
                  selected
                    ? 'bg-[#EBF8F8] border-[#00B4B8] shadow-xs'
                    : 'bg-white border-[#0B1F36]/10 hover:border-[#007A7D]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon size={20} accent={selected ? '#007A7D' : '#00B4B8'} />
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full ${selected ? 'bg-[#007A7D]' : 'bg-[#0B1F36]/15'}`}
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl sm:text-3xl font-semibold text-[#0B1F36] tracking-[-0.03em] leading-none tabular-nums">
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

        <div className="space-y-2.5">
          {active && (
            <div
              data-testid="landing-experiencia-detail"
              className="border-l-[3px] border-l-[#00B4B8] bg-white rounded-r-xl px-4 py-3 text-xs sm:text-sm text-[#0B1F36] leading-relaxed shadow-2xs"
            >
              <span className="font-semibold text-[#007A7D] mr-2 tabular-nums">
                {active.value}
              </span>
              <span>{active.detail}</span>
            </div>
          )}
          <p className="text-xs text-[#64748B] max-w-[78ch] leading-relaxed">
            {exp.footnote}
          </p>
        </div>
      </div>
    </section>
  )
}
