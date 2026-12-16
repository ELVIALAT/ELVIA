// features/landing-v3/components/ValorConsolidadoV3.jsx
// Bloque 5 (#valor-elvia): 4 pestañas ejecutivas ("Por qué ELVIA", "Marca empleadora",
// "Acompañamiento con Mentores", "Creamos Comunidad") bajo dirección de arte v3 (bordes redondeados
// amplios, cero crema) con Marca empleadora compacta (~1 pantalla, KPIs con texto directo)
// y navegador inferior visible entre los 4 pilares.
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, CheckCircle, Minus } from '@phosphor-icons/react'
import {
  IconCompania,
  IconComunidad,
  IconMetricas,
} from '../../../components/icons/ElviaIcons'
import { OrganicBlobBadge, OrganicFrame } from './OrganicPrimitives'

export default function ValorConsolidadoV3({
  t,
  activeTab: controlledTab,
  onTabChange,
  showKpiSources = false,
  prominentEsg = true,
}) {
  const [internalTab, setInternalTab] = useState('metodo')
  const activeTab = controlledTab || internalTab
  const setTab = (next, { scrollToSection = false } = {}) => {
    if (onTabChange) onTabChange(next)
    else setInternalTab(next)
    if (scrollToSection && typeof document !== 'undefined') {
      document.getElementById('anchor-valor-elvia')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    }
  }

  const v = t.valor
  const currentIndex = Math.max(0, v.tabs.findIndex((tab) => tab.id === activeTab))
  const prevTab = currentIndex > 0 ? v.tabs[currentIndex - 1] : null
  const nextTab = v.tabs[(currentIndex + 1) % v.tabs.length]
  const isLastTab = currentIndex === v.tabs.length - 1

  return (
    <section
      id="valor-elvia"
      className="relative bg-[#F4F8FB] text-[#0B1F36] pt-14 sm:pt-16 pb-16 sm:pb-24 scroll-mt-20"
    >
      {/* Destinos de ancla invisibles para mantener enlaces directos y navegación sincronizada */}
      <span id="mentor-experto" className="block scroll-mt-24" aria-hidden="true" />
      <span id="comunidad" className="block scroll-mt-24" aria-hidden="true" />
      <span id="para-quien" className="block scroll-mt-24" aria-hidden="true" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-6 sm:mb-8">
          <h2 className="text-3xl sm:text-[2.5rem] font-semibold text-[#0B1F36] tracking-[-0.03em] leading-[1.12]">
            {`${v.titleLead} ${v.titleAccent}`}
          </h2>
          <p className="mt-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
            {v.tabsHint}
          </p>
        </div>

        {/* Selector de 4 pestañas ejecutivas en píldora (min-h-[48px]) */}
        <div className="max-w-4xl mx-auto mb-6 sm:mb-8">
          <div
            role="tablist"
            aria-label={v.tabsLabel}
            className="grid grid-cols-2 lg:grid-cols-4 gap-2 p-2 rounded-[28px] lg:rounded-full bg-white border border-[#0B1F36]/10 shadow-2xs"
          >
            {v.tabs.map((tab) => {
              const selected = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(tab.id)}
                  className={`min-h-[48px] px-4 rounded-[20px] lg:rounded-full text-xs sm:text-[13px] font-semibold tracking-[-0.01em] border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0B1F36] text-white border-[#0B1F36] shadow-xs'
                      : 'bg-[#F4F8FB] text-[#0B1F36] border-[#0B1F36]/10 hover:border-[#00B4B8] hover:bg-[#EBF8F8]'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Panel activo */}
        <div role="tabpanel" aria-label={v.tabsLabel}>
          {activeTab === 'metodo' && (
            <div className="max-w-5xl mx-auto rounded-[32px] sm:rounded-[36px] bg-white border border-[#0B1F36]/[0.08] overflow-hidden shadow-[0_22px_52px_-28px_rgba(11,31,54,0.14)]">
              <div className="hidden md:grid md:grid-cols-12 px-7 py-4 bg-[#F4F8FB] border-b border-[#0B1F36]/[0.08] text-xs font-semibold text-[#4A5B6D] items-center">
                <div className="md:col-span-3">{v.metodo.colCriterio}</div>
                <div className="md:col-span-4">{v.metodo.colTradicional}</div>
                <div className="md:col-span-5">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EBF8F8] text-[#007A7D] font-semibold">
                    {v.metodo.colElvia}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-[#0B1F36]/[0.08]">
                {v.metodo.rows.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-5 sm:px-7 sm:py-5 grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-5 items-start"
                  >
                    <div className="md:col-span-3">
                      <p className="text-xs sm:text-sm font-semibold text-[#0B1F36]">
                        {row.criterio}
                      </p>
                    </div>
                    <div className="md:col-span-4 flex items-start gap-2 text-xs sm:text-[13px] text-[#64748B]">
                      <Minus size={14} weight="bold" className="text-[#94A3B8] shrink-0 mt-1" />
                      <div className="min-w-0">
                        <span className="md:hidden block text-xs font-semibold text-[#64748B] mb-0.5">
                          {v.metodo.colTradicional}
                        </span>
                        <span className="leading-relaxed">{row.tradicional}</span>
                      </div>
                    </div>
                    <div className="md:col-span-5 flex items-start gap-2 text-xs sm:text-[13px] font-medium text-[#0B1F36]">
                      <Check size={15} weight="bold" className="text-[#007A7D] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="md:hidden block text-xs font-semibold text-[#007A7D] mb-0.5">
                          {v.metodo.colElvia}
                        </span>
                        <span className="leading-relaxed">{row.elvia}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'instituciones' && (
            <div className="max-w-7xl mx-auto space-y-4">
              {/* Encabezado compacto */}
              <div className="max-w-3xl mx-auto text-center space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
                  {v.instituciones.eyebrow}
                </p>
                <h3 className="text-lg sm:text-xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-snug">
                  {v.instituciones.title}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#4A5B6D] leading-relaxed">
                  {v.instituciones.subtitle}
                </p>
              </div>

              {/* 4 KPIs autosuficientes: barra + detalle directo en la misma tarjeta (sin clics extra) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch">
                {v.instituciones.kpis.map((kpi, idx) => (
                  <article
                    key={idx}
                    className="rounded-[28px] bg-white border border-[#0B1F36]/[0.08] p-4 sm:p-5 flex flex-col justify-between gap-2.5 shadow-[0_14px_34px_-26px_rgba(11,31,54,0.12)]"
                  >
                    <div className="space-y-1">
                      <p className="text-2xl sm:text-[1.75rem] font-semibold tracking-[-0.03em] leading-none text-[#007A7D] tabular-nums">
                        {kpi.value}
                      </p>
                      <h4 className="text-xs sm:text-[13px] font-semibold text-[#0B1F36] leading-snug">
                        {kpi.label}
                      </h4>
                    </div>

                    <div className="space-y-1.5">
                      <div className="h-1.5 w-full rounded-full bg-[#F4F8FB] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#00B4B8]"
                          style={{ width: `${kpi.barPercent || 60}%` }}
                        />
                      </div>
                      {kpi.barCaption && (
                        <p className="text-[11px] font-semibold text-[#007A7D] leading-tight">
                          {kpi.barCaption}
                        </p>
                      )}
                      <p className="text-xs text-[#4A5B6D] leading-relaxed">
                        {kpi.detail}
                      </p>
                      {showKpiSources && kpi.source && (
                        <p className="text-[11px] font-medium text-[#64748B] pt-1 border-t border-[#0B1F36]/[0.07]">
                          {kpi.source}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              {/* Indicador ELVIA + Pilar Social (S) ESG lado a lado para caber en 1 pantalla */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {v.instituciones.indicadorElvia && (
                  <div
                    data-testid="brand-indicador-elvia"
                    className="lg:col-span-5 rounded-[28px] bg-white border border-[#007A7D]/20 p-5 sm:p-6 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
                        <IconMetricas size={17} accent="#00B4B8" className="text-[#0B1F36] shrink-0" />
                        <span>{v.instituciones.indicadorElvia.badge}</span>
                      </div>
                      <h4 className="text-base sm:text-lg font-semibold text-[#0B1F36] tracking-[-0.02em] leading-snug">
                        {v.instituciones.indicadorElvia.title}
                      </h4>
                      <p className="text-xs text-[#4A5B6D] leading-relaxed">
                        {v.instituciones.indicadorElvia.desc}
                      </p>
                    </div>
                    <ul className="space-y-1.5 pt-2.5 border-t border-[#0B1F36]/[0.08]">
                      {v.instituciones.indicadorElvia.points.map((pt, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs font-medium text-[#0B1F36]">
                          <CheckCircle size={14} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
                          <span className="leading-snug">{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="lg:col-span-7 rounded-[28px] bg-[#0B1F36] text-white p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5EEAD4]">
                      <IconCompania size={17} accent="#5EEAD4" className="text-white shrink-0" />
                      <span>{v.instituciones.esgBadge}</span>
                    </div>
                    <h4 className="text-base sm:text-lg font-semibold text-white tracking-[-0.02em] leading-snug">
                      {v.instituciones.esgTitle}
                    </h4>
                    <p className="text-xs text-white/80 leading-relaxed">
                      {v.instituciones.esgDesc}
                    </p>
                  </div>

                  <div
                    data-testid="esg-pillars-grid"
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-white/10"
                  >
                    {v.instituciones.esgPillars.map((pillar, idx) =>
                      prominentEsg ? (
                        <div
                          key={idx}
                          className="rounded-[20px] bg-white/[0.08] border border-[#5EEAD4]/25 p-3.5 space-y-2"
                        >
                          <OrganicBlobBadge tone="accent" size="sm">
                            <span className="text-xs font-bold text-white tabular-nums">
                              {`0${idx + 1}`}
                            </span>
                          </OrganicBlobBadge>
                          <h5 className="text-xs sm:text-[13px] font-semibold text-white leading-snug">
                            {pillar.title}
                          </h5>
                          <p className="text-[11px] sm:text-xs text-white/80 leading-relaxed">
                            {pillar.desc}
                          </p>
                        </div>
                      ) : (
                        <div key={idx} className="flex items-start gap-2">
                          <CheckCircle size={15} weight="regular" className="text-[#00B4B8] shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold text-white leading-snug">
                              {pillar.title}
                            </p>
                            <p className="text-[11px] text-white/80 leading-relaxed">
                              {pillar.desc}
                            </p>
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'humano' && (
            <div className="max-w-6xl mx-auto">
              <div className="rounded-[36px] bg-white border border-[#0B1F36]/[0.08] p-6 sm:p-10 shadow-[0_18px_44px_-28px_rgba(11,31,54,0.12)]">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                  <div className="lg:col-span-5 flex flex-col items-center text-center space-y-4">
                    <OrganicFrame
                      size="lg"
                      variant="blob2"
                      src="/landing-v3/portrait-mentor-v3.webp?v=3"
                      alt={v.humano.imageAlt}
                    />
                    <p className="text-xs text-[#64748B] leading-relaxed max-w-xs">
                      {v.humano.imageCaption}
                    </p>
                  </div>

                  <div className="lg:col-span-7 space-y-3.5">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
                      {v.humano.mentorEyebrow}
                    </p>
                    <h3 className="text-xl sm:text-2xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-snug">
                      {v.humano.mentorTitle}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                      {v.humano.mentorDesc}
                    </p>
                    <p className="text-xs sm:text-[13px] font-medium text-[#007A7D] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] rounded-[20px] px-4 py-3 leading-relaxed">
                      {v.humano.mentorDisclaimer}
                    </p>
                    <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      {v.humano.mentorBullets.map((b, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs font-medium text-[#0B1F36]">
                          <CheckCircle size={15} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
                          <span className="leading-snug">{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'comunidad' && (
            <div className="max-w-6xl mx-auto">
              <div className="rounded-[36px] bg-white border border-[#0B1F36]/[0.08] p-6 sm:p-9 shadow-[0_18px_44px_-28px_rgba(11,31,54,0.12)]">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="space-y-2 max-w-3xl">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
                      <IconComunidad size={22} className="text-[#0B1F36] shrink-0" />
                      <span>{v.humano.comunidadEyebrow}</span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-snug">
                      {v.humano.comunidadTitle}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                      {v.humano.comunidadDesc}
                    </p>
                  </div>
                  <span className="self-start md:self-auto inline-flex items-center rounded-full bg-[#EBF8F8] border border-[#00B4B8]/30 px-4 py-1.5 text-xs font-semibold text-[#007A7D] shrink-0">
                    {v.humano.comunidadBadge}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                  {v.humano.comunidadHighlights.map((item, idx) => (
                    <div
                      key={idx}
                      className="group relative rounded-[28px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-5 sm:p-6 overflow-hidden space-y-2"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -left-16 -bottom-16 w-[560px] h-[560px] rounded-full bg-white scale-0 group-hover:scale-100 transition-transform duration-500 ease-out"
                      />
                      <div className="relative z-10 flex items-start gap-2">
                        <CheckCircle size={17} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
                        <h4 className="text-sm font-semibold text-[#0B1F36] leading-snug">
                          {item.title}
                        </h4>
                      </div>
                      <p className="relative z-10 text-xs text-[#4A5B6D] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Barra inferior persistente de avance secuencial + acceso directo a los 4 pilares */}
          <div className="max-w-6xl mx-auto mt-6 pt-4 border-t border-[#0B1F36]/[0.08] flex flex-wrap items-center justify-between gap-3">
            {prevTab ? (
              <button
                type="button"
                onClick={() => setTab(prevTab.id, { scrollToSection: true })}
                className="min-h-[48px] px-5 rounded-full bg-white border border-[#0B1F36]/15 text-xs sm:text-sm font-semibold text-[#0B1F36] hover:border-[#00B4B8] hover:bg-[#EBF8F8] transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft size={15} weight="bold" />
                <span>{v.prevTab}</span>
              </button>
            ) : (
              <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                {`${currentIndex + 1} / ${v.tabs.length}`}
              </span>
            )}

            <div className="hidden md:flex items-center gap-1.5 flex-wrap justify-center">
              {v.tabs.map((tab, idx) => {
                const isActive = tab.id === activeTab
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTab(tab.id, { scrollToSection: true })}
                    className={`min-h-[48px] px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0B1F36] text-white'
                        : 'bg-white text-[#4A5B6D] border border-[#0B1F36]/10 hover:border-[#00B4B8] hover:text-[#0B1F36]'
                    }`}
                  >
                    {`${idx + 1}. ${tab.label}`}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => setTab(nextTab.id, { scrollToSection: true })}
              className="min-h-[48px] px-6 rounded-full bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors text-xs sm:text-sm font-semibold inline-flex items-center gap-2 ml-auto md:ml-0 cursor-pointer"
            >
              <span>
                {isLastTab
                  ? `${v.backToFirstPrefix} ${nextTab.label}`
                  : `${v.nextTabPrefix} ${nextTab.label}`}
              </span>
              <ArrowRight size={15} weight="bold" />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
