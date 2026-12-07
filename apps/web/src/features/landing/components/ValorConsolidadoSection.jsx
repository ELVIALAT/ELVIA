// features/landing/components/ValorConsolidadoSection.jsx
// Bloque 3 consolidado: 4 pestañas ejecutivas ("Por qué ELVIA", "Marca empleadora",
// "Acompañamiento con Mentores" y "Creamos Comunidad") + navegación secuencial inferior.
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, CheckCircle, Minus } from '@phosphor-icons/react'
import {
  IconCompania,
  IconComunidad,
  IconMetricas,
} from '../../../components/icons/ElviaIcons'

export default function ValorConsolidadoSection({
  t,
  edition = 'editorial',
  activeTab: controlledTab,
  onTabChange,
  showKpiSources = true,
  prominentEsg = false,
}) {
  const [internalTab, setInternalTab] = useState('metodo')
  const [activeKpiIndex, setActiveKpiIndex] = useState(0)
  const activeTab = controlledTab || internalTab
  const setTab = (next, { scrollToSection = false } = {}) => {
    if (onTabChange) onTabChange(next)
    else setInternalTab(next)
    if (scrollToSection && typeof document !== 'undefined') {
      document.getElementById('valor-elvia')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    }
  }

  const v = t.valor
  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-white' : 'bg-[#FAF9F6]'
  const currentIndex = Math.max(0, v.tabs.findIndex((tab) => tab.id === activeTab))
  const prevTab = currentIndex > 0 ? v.tabs[currentIndex - 1] : null
  const nextTab = v.tabs[(currentIndex + 1) % v.tabs.length]
  const isLastTab = currentIndex === v.tabs.length - 1

  return (
    <section
      id="valor-elvia"
      className={`relative ${sectionBg} py-12 sm:py-16 lg:py-20 scroll-mt-20`}
    >
      {/* Destinos de ancla invisibles para mantener enlaces directos y navegación sincronizada */}
      <span id="mentor-experto" className="block scroll-mt-24" aria-hidden="true" />
      <span id="comunidad" className="block scroll-mt-24" aria-hidden="true" />
      <span id="para-quien" className="block scroll-mt-24" aria-hidden="true" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-6 sm:mb-9">
          <h2 className="text-2xl sm:text-[2.35rem] font-semibold text-[#0B1F36] tracking-[-0.035em] leading-[1.13]">
            {`${v.titleLead} ${v.titleAccent}`}
          </h2>
          <p className="mt-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
            {v.tabsHint}
          </p>
        </div>

        {/* Selector de 4 pestañas ejecutivas (2x2 compacto en móvil, 4 cols en desktop, min-h-[48px]) */}
        <div className="max-w-4xl mx-auto mb-7 sm:mb-9">
          <div
            role="tablist"
            aria-label={v.tabsLabel}
            className="grid grid-cols-2 lg:grid-cols-4 gap-2 p-2 rounded-2xl bg-white border border-[#0B1F36]/12 shadow-2xs"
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
                  className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-[13px] font-semibold tracking-[-0.01em] border transition-colors ${
                    selected
                      ? 'bg-[#0B1F36] text-white border-[#0B1F36] shadow-xs'
                      : 'bg-[#F4F8FB] text-[#0B1F36] border-[#0B1F36]/15 hover:border-[#007A7D]/45 hover:bg-[#EBF8F8]/60'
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
            <div className="max-w-5xl mx-auto rounded-2xl bg-white border border-[#0B1F36]/10 overflow-hidden shadow-[0_18px_44px_-28px_rgba(11,31,54,0.10)]">
              <div className="hidden md:grid md:grid-cols-12 px-6 py-3.5 bg-[#F4F8FB] border-b border-[#0B1F36]/[0.08] text-xs font-semibold text-[#4A5B6D]">
                <div className="md:col-span-3">{v.metodo.colCriterio}</div>
                <div className="md:col-span-4">{v.metodo.colTradicional}</div>
                <div className="md:col-span-5 text-[#007A7D]">{v.metodo.colElvia}</div>
              </div>

              <div className="divide-y divide-[#0B1F36]/[0.08]">
                {v.metodo.rows.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-4 sm:px-6 sm:py-4 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-start"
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
            <div className="max-w-6xl mx-auto space-y-6">
              {/* Encabezado ejecutivo de Marca empleadora */}
              <div className="max-w-3xl mx-auto text-center space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
                  {v.instituciones.eyebrow}
                </p>
                <h3 className="text-xl sm:text-2xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-snug">
                  {v.instituciones.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                  {v.instituciones.subtitle}
                </p>
              </div>

              {/* 4 Indicadores verificables de mercado interactivos + detalle dinámico */}
              <div className="space-y-4">
                {v.instituciones.kpiHint && (
                  <p className="text-center text-xs font-medium text-[#007A7D]">
                    {v.instituciones.kpiHint}
                  </p>
                )}

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {v.instituciones.kpis.map((kpi, idx) => {
                    const selected = idx === activeKpiIndex
                    return (
                      <button
                        key={idx}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setActiveKpiIndex(idx)}
                        className={`min-h-[48px] rounded-2xl p-4 sm:p-5 border text-left transition-colors flex flex-col justify-between gap-2.5 ${
                          selected
                            ? 'bg-[#0B1F36] text-white border-[#0B1F36] shadow-xs'
                            : 'bg-white text-[#0B1F36] border-[#0B1F36]/12 hover:border-[#007A7D]/45'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className={`text-2xl sm:text-3xl font-semibold tracking-[-0.03em] leading-none tabular-nums ${selected ? 'text-[#5EEAD4]' : 'text-[#007A7D]'}`}>
                              {kpi.value}
                            </p>
                            <span
                              aria-hidden="true"
                              className={`w-2 h-2 rounded-full shrink-0 ${selected ? 'bg-[#00B4B8]' : 'bg-[#0B1F36]/15'}`}
                            />
                          </div>
                          <p className={`text-xs sm:text-sm font-semibold leading-snug ${selected ? 'text-white' : 'text-[#0B1F36]'}`}>
                            {kpi.label}
                          </p>
                        </div>
                        {showKpiSources && (
                          <p className={`text-[11px] font-medium pt-2 border-t ${selected ? 'text-white/75 border-white/12' : 'text-[#64748B] border-[#0B1F36]/[0.07]'}`}>
                            {kpi.source}
                          </p>
                        )}
                      </button>
                    )
                  })}
                </div>

                {v.instituciones.kpis[activeKpiIndex] && (() => {
                  const activeKpi = v.instituciones.kpis[activeKpiIndex]
                  return (
                    <div
                      data-testid="brand-kpi-detail"
                      className="rounded-2xl bg-white border border-[#0B1F36]/10 p-5 sm:p-6 shadow-[0_14px_34px_-26px_rgba(11,31,54,0.12)] space-y-3.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h4 className="text-base sm:text-lg font-semibold text-[#0B1F36] leading-snug">
                          {`${activeKpi.value} · ${activeKpi.label}`}
                        </h4>
                        {showKpiSources && (
                          <span className="text-xs font-medium text-[#64748B] shrink-0">
                            {activeKpi.source}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="h-2.5 w-full rounded-full bg-[#F4F8FB] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#00B4B8] transition-[width] duration-500"
                            style={{ width: `${activeKpi.barPercent || 60}%` }}
                          />
                        </div>
                        {activeKpi.barCaption && (
                          <p className="text-xs font-medium text-[#007A7D]">
                            {activeKpi.barCaption}
                          </p>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                        {activeKpi.detail}
                      </p>
                    </div>
                  )
                })()}
              </div>

              {/* Bloque destacado Indicador ELVIA anónimo */}
              {v.instituciones.indicadorElvia && (
                <div
                  data-testid="brand-indicador-elvia"
                  className="rounded-2xl bg-[#F4F8FB] border border-[#007A7D]/20 p-5 sm:p-7 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
                      <IconMetricas size={18} accent="#00B4B8" className="text-[#0B1F36] shrink-0" />
                      <span>{v.instituciones.indicadorElvia.badge}</span>
                    </div>
                  </div>
                  <h4 className="text-lg sm:text-xl font-semibold text-[#0B1F36] tracking-[-0.02em] leading-snug">
                    {v.instituciones.indicadorElvia.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                    {v.instituciones.indicadorElvia.desc}
                  </p>
                  <ul className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                    {v.instituciones.indicadorElvia.points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs sm:text-[13px] font-medium text-[#0B1F36]">
                        <CheckCircle size={16} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
                        <span className="leading-snug">{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Síntesis RSE y Pilar Social (S) ESG */}
              <div className="rounded-2xl bg-[#0B1F36] text-white p-6 sm:p-8">
                <div className="max-w-3xl space-y-2">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#5EEAD4]">
                    <IconCompania
                      size={18}
                      accent="#5EEAD4"
                      className="text-white shrink-0"
                    />
                    <span>{v.instituciones.esgBadge}</span>
                  </div>
                  <h4 className="text-lg sm:text-xl font-semibold text-white tracking-[-0.02em] leading-snug">
                    {v.instituciones.esgTitle}
                  </h4>
                  <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                    {v.instituciones.esgDesc}
                  </p>
                </div>

                <div
                  data-testid="esg-pillars-grid"
                  className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5 pt-5 border-t border-white/10"
                >
                  {v.instituciones.esgPillars.map((pillar, idx) =>
                    prominentEsg ? (
                      <div
                        key={idx}
                        className="rounded-2xl bg-white/[0.08] border border-[#5EEAD4]/25 p-5 space-y-2"
                      >
                        <span className="text-xs font-semibold text-[#5EEAD4] tabular-nums block">
                          {`0${idx + 1}`}
                        </span>
                        <h5 className="text-base font-semibold text-white leading-snug">
                          {pillar.title}
                        </h5>
                        <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                          {pillar.desc}
                        </p>
                      </div>
                    ) : (
                      <div key={idx} className="flex items-start gap-2.5">
                        <CheckCircle size={17} weight="regular" className="text-[#00B4B8] shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-white leading-snug">
                            {pillar.title}
                          </p>
                          <p className="text-xs text-white/80 leading-relaxed">
                            {pillar.desc}
                          </p>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'humano' && (
            <div className="max-w-6xl mx-auto">
              <div className="rounded-2xl bg-white border border-[#0B1F36]/10 p-5 sm:p-8 shadow-[0_14px_34px_-26px_rgba(11,31,54,0.10)]">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
                  {/* Retrato editorial limpio */}
                  <div className="lg:col-span-5 space-y-3">
                    <figure className="rounded-2xl overflow-hidden border border-[#0B1F36]/10 bg-[#FAF9F6]">
                      <img
                        src="/media/mentor-editorial.jpg"
                        alt={v.humano.imageAlt}
                        className="w-full aspect-[4/3] object-cover object-center block"
                      />
                    </figure>
                    <p className="text-xs text-[#64748B] leading-relaxed">
                      {v.humano.imageCaption}
                    </p>
                  </div>

                  {/* Mentores 1 a 1 */}
                  <div className="lg:col-span-7 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
                      {v.humano.mentorEyebrow}
                    </p>
                    <h3 className="text-xl sm:text-2xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-snug">
                      {v.humano.mentorTitle}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                      {v.humano.mentorDesc}
                    </p>
                    <p className="text-xs sm:text-[13px] font-medium text-[#007A7D] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] rounded-xl px-3.5 py-2.5 leading-relaxed">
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
              <div className="rounded-2xl bg-[#F4F8FB] border border-[#007A7D]/20 p-5 sm:p-8 shadow-[0_14px_34px_-26px_rgba(11,31,54,0.10)]">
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
                  <span className="self-start md:self-auto inline-flex items-center rounded-full bg-white border border-[#0B1F36]/12 px-3.5 py-1.5 text-xs font-semibold text-[#0B1F36] shrink-0">
                    {v.humano.comunidadBadge}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
                  {v.humano.comunidadHighlights.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-white border border-[#0B1F36]/10 p-4 sm:p-5 space-y-2"
                    >
                      <div className="flex items-start gap-2">
                        <CheckCircle size={17} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
                        <h4 className="text-sm font-semibold text-[#0B1F36] leading-snug">
                          {item.title}
                        </h4>
                      </div>
                      <p className="text-xs text-[#4A5B6D] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Barra inferior de avance secuencial entre pilares (evita perderse abajo en móvil) */}
          <div className="max-w-5xl mx-auto mt-6 flex flex-wrap items-center justify-between gap-3">
            {prevTab ? (
              <button
                type="button"
                onClick={() => setTab(prevTab.id, { scrollToSection: true })}
                className="min-h-[48px] px-4 rounded-xl bg-white border border-[#0B1F36]/15 text-xs sm:text-sm font-semibold text-[#0B1F36] hover:border-[#007A7D]/45 hover:bg-[#F4F8FB] transition-colors inline-flex items-center gap-2"
              >
                <ArrowLeft size={15} weight="bold" />
                <span>{v.prevTab}</span>
              </button>
            ) : (
              <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                {`${currentIndex + 1} / ${v.tabs.length}`}
              </span>
            )}

            <button
              type="button"
              onClick={() => setTab(nextTab.id, { scrollToSection: true })}
              className="min-h-[48px] px-4 sm:px-5 rounded-xl bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors text-xs sm:text-sm font-semibold inline-flex items-center gap-2 ml-auto"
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
