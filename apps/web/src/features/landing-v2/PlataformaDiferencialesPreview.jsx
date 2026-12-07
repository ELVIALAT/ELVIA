// features/landing-v2/PlataformaDiferencialesPreview.jsx
// Recorrido visual de 3 pestañas fieles al producto real desarrollado en ELVIA:
// 1) Persona · Calma y Claridad (Autoconocimiento + Finanzas Personales reales + Bienestar real)
// 2) Diferentes caminos de búsqueda (Empleo, Consultoría, Rol fraccional, Franquicias)
// 3) Portal RR. HH. + Indicador ELVIA (7 módulos actuales + explicación en lenguaje humano sin jerga)
import { useState } from 'react'
import { CheckCircle, CursorClick } from '@phosphor-icons/react'
import {
  IconAutoconocimiento,
  IconBienestar,
  IconCompania,
  IconEmprendimiento,
  IconFinanzas,
  IconLinkedinPro,
  IconMetricas,
  IconPrivacidad,
  IconVacantes,
} from '../../components/icons/ElviaIcons'

const PATH_ICONS = {
  empleo: IconVacantes,
  consultoria: IconAutoconocimiento,
  fraccional: IconLinkedinPro,
  franquicias: IconEmprendimiento,
}

export default function PlataformaDiferencialesPreview({ t }) {
  const [activeTab, setActiveTab] = useState('persona')
  const [activeRouteIdx, setActiveRouteIdx] = useState(0)

  if (!t) return null

  const routes = t.caminosTab?.routes || []
  const currentRoute = routes[activeRouteIdx] || routes[0]
  const RouteIcon = (currentRoute && PATH_ICONS[currentRoute.id]) || IconVacantes

  return (
    <section
      id="v2-plataforma-preview"
      data-testid="v2-diff-preview"
      className="bg-[#FAF9F6] py-12 sm:py-16 border-t border-[#0B1F36]/[0.08] scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-7 sm:mb-9">
          <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#007A7D] mb-2">
            {t.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-[2.25rem] font-semibold text-[#0B1F36] tracking-[-0.035em] leading-[1.13]">
            {t.title}
          </h2>
          <p className="text-sm sm:text-base text-[#4A5B6D] mt-2 leading-relaxed">
            {t.subtitle}
          </p>
        </div>

        <div className="max-w-5xl mx-auto bg-white border border-[#0B1F36]/14 rounded-2xl shadow-[0_24px_60px_-28px_rgba(11,31,54,0.18)] overflow-hidden">
          <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#0B1F36]/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2 h-2 rounded-full bg-[#0B1F36]/15" />
                <span className="w-2 h-2 rounded-full bg-[#0B1F36]/15" />
                <span className="w-2 h-2 rounded-full bg-[#0B1F36]/15" />
              </div>
              <img
                src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
                alt=""
                aria-hidden="true"
                className="h-4 w-auto object-contain"
              />
            </div>
            <span className="text-xs font-medium text-[#4A5B6D] truncate">
              {t.windowBadge}
            </span>
          </div>

          <div className="px-3 sm:px-5 pt-3.5 pb-3 bg-[#F8FAFC] border-b border-[#0B1F36]/[0.08] space-y-2.5">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#007A7D]">
              <CursorClick size={15} weight="duotone" className="shrink-0" />
              <span>{t.switchHint}</span>
            </div>

            <div
              role="tablist"
              aria-label={t.tabsLabel}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              {(t.tabs || []).map((tab) => {
                const selected = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors flex items-center justify-between gap-2 text-left ${
                      selected
                        ? 'bg-[#0B1F36] text-white border-[#0B1F36] shadow-xs'
                        : 'bg-white text-[#0B1F36] border-[#00B4B8]/45 hover:border-[#00B4B8] hover:bg-[#EBF8F8]/60'
                    }`}
                  >
                    <span className="truncate">{tab.label}</span>
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 rounded-full shrink-0 ${selected ? 'bg-[#5EEAD4]' : 'bg-[#0B1F36]/15'}`}
                    />
                  </button>
                )
              })}
            </div>
          </div>

          <div role="tabpanel" className="p-4 sm:p-6 bg-[#FAF9F6]">
            {activeTab === 'persona' && t.personaTab && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
                {/* 1. Autoconocimiento */}
                <div className="rounded-2xl bg-white border border-[#0B1F36]/10 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <IconAutoconocimiento size={18} accent="#00B4B8" />
                      <span className="text-xs font-semibold text-[#007A7D]">
                        {t.personaTab.selfTitle}
                      </span>
                    </div>
                    <span className="text-sm font-semibold text-[#0B1F36] tabular-nums">
                      {t.personaTab.selfPct}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F4F8FB] overflow-hidden">
                    <div className="h-full w-[86%] rounded-full bg-[#00B4B8]" />
                  </div>
                  <ul className="space-y-1.5 pt-1">
                    {t.personaTab.selfItems.map((item, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-xs text-[#0B1F36] font-medium">
                        <CheckCircle size={14} className="text-[#007A7D] shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 2. Finanzas Personales */}
                <div className="rounded-2xl bg-white border border-[#0B1F36]/10 p-4 sm:p-5 space-y-3">
                  <div className="inline-flex items-center gap-2">
                    <IconFinanzas size={18} accent="#00B4B8" />
                    <span className="text-xs font-semibold text-[#007A7D]">
                      {t.personaTab.financeTitle}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#0B1F36] leading-snug">
                    {t.personaTab.financeSubtitle}
                  </p>
                  <ul className="space-y-2 pt-0.5">
                    {t.personaTab.financeItems.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[#4A5B6D] leading-snug">
                        <CheckCircle size={14} className="text-[#007A7D] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 3. Bienestar */}
                <div className="rounded-2xl bg-[#0B1F36] text-white p-4 sm:p-5 space-y-3">
                  <div className="inline-flex items-center gap-2">
                    <IconBienestar size={18} accent="#5EEAD4" />
                    <span className="text-xs font-semibold text-[#5EEAD4]">
                      {t.personaTab.wellbeingTitle}
                    </span>
                  </div>
                  <p className="text-sm font-semibold leading-snug text-white">
                    {t.personaTab.wellbeingHeadline}
                  </p>
                  <ul className="space-y-2 pt-0.5">
                    {t.personaTab.wellbeingItems.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-white/85 leading-snug">
                        <CheckCircle size={14} className="text-[#5EEAD4] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {activeTab === 'caminos' && t.caminosTab && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-semibold text-[#0B1F36]">
                    {t.caminosTab.routesTitle}
                  </span>
                  <span className="text-xs font-medium text-[#007A7D]">
                    {t.caminosTab.routesHint}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {routes.map((route, idx) => {
                    const active = idx === activeRouteIdx
                    return (
                      <button
                        key={route.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setActiveRouteIdx(idx)}
                        className={`min-h-[48px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                          active
                            ? 'bg-[#0B1F36] text-white border-[#0B1F36] shadow-xs'
                            : 'bg-white text-[#0B1F36] border-[#0B1F36]/12 hover:border-[#007A7D]/45'
                        }`}
                      >
                        {route.label}
                      </button>
                    )
                  })}
                </div>

                {currentRoute && (
                  <div
                    data-testid="v2-route-detail"
                    className="rounded-2xl bg-white border border-[#0B1F36]/10 p-5 sm:p-6 space-y-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#EBF8F8] border border-[#00B4B8]/30 flex items-center justify-center shrink-0">
                        <RouteIcon size={18} accent="#007A7D" />
                      </div>
                      <h3 className="text-base sm:text-lg font-semibold text-[#0B1F36]">
                        {currentRoute.label}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                      {currentRoute.desc}
                    </p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {currentRoute.highlights.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs font-medium text-[#0B1F36]">
                          <CheckCircle size={14} className="text-[#007A7D] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'hr' && t.hrTab && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Izquierda: Módulos reales actuales del Portal RR. HH. */}
                <div className="lg:col-span-5 rounded-2xl bg-[#0B1F36] text-white p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <IconCompania size={18} accent="#5EEAD4" />
                      <span className="text-xs font-semibold text-[#5EEAD4]">
                        {t.hrTab.portalBadge}
                      </span>
                    </div>
                    <IconPrivacidad size={16} accent="#5EEAD4" />
                  </div>

                  <p className="text-xs text-white/75 leading-snug">
                    {t.hrTab.modulesIntro}
                  </p>

                  <div className="space-y-1.5">
                    {(t.hrTab.modules || []).map((mod, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium flex items-center justify-between ${
                          idx === 0
                            ? 'bg-white/15 text-white font-semibold'
                            : 'bg-white/[0.05] text-white/80'
                        }`}
                      >
                        <span>{mod}</span>
                        {idx === 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#5EEAD4]" />}
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-white/75 pt-2 border-t border-white/10 leading-relaxed">
                    {t.hrTab.privacySummary}
                  </p>
                </div>

                {/* Derecha: Indicador ELVIA explicado en lenguaje humano claro */}
                <div className="lg:col-span-7 rounded-2xl bg-white border border-[#0B1F36]/10 p-5 sm:p-6 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#007A7D]">
                      <IconMetricas size={18} accent="#00B4B8" />
                      <span>{t.hrTab.indicadorBadge}</span>
                    </div>

                    <h3 className="text-base sm:text-lg font-semibold text-[#0B1F36] leading-snug">
                      {t.hrTab.indicadorTitle}
                    </h3>

                    <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                      {t.hrTab.indicadorBody}
                    </p>
                  </div>

                  <ul className="space-y-2.5 pt-3 border-t border-[#0B1F36]/[0.08]">
                    {t.hrTab.indicadorPoints.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs sm:text-[13px] font-medium text-[#0B1F36]">
                        <CheckCircle size={15} className="text-[#007A7D] shrink-0 mt-0.5" />
                        <span className="leading-snug">{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
