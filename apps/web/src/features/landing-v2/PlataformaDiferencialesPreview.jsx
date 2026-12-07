// features/landing-v2/PlataformaDiferencialesPreview.jsx
// Recorrido visual de 3 pestañas diferenciadoras sobre identidad oficial ELVIA (#0B1F36 / #FAF9F6 / #007A7D / #00B4B8):
// 1) Persona · Calma y Claridad (Autoconocimiento + Finanzas de liquidación + Radar de Bienestar)
// 2) IA Bilingüe (ES / EN) y 4 Rutas (switch interno ES/EN + 4 caminos de salida interactivos)
// 3) Portal RR. HH. + Indicador ELVIA (tablero agregado + pulso anónimo k>=5 para ESG)
import { useEffect, useState } from 'react'
import { CheckCircle, CursorClick } from '@phosphor-icons/react'
import {
  IconAutoconocimiento,
  IconBienestar,
  IconCompania,
  IconCvHarvard,
  IconFinanzas,
  IconMetricas,
  IconPrivacidad,
} from '../../components/icons/ElviaIcons'

export default function PlataformaDiferencialesPreview({ t, defaultSampleLang = 'es' }) {
  const [activeTab, setActiveTab] = useState('persona')
  const [sampleLang, setSampleLang] = useState(defaultSampleLang === 'en' ? 'en' : 'es')
  const [activeRouteIdx, setActiveRouteIdx] = useState(0)

  useEffect(() => {
    setSampleLang(defaultSampleLang === 'en' ? 'en' : 'es')
  }, [defaultSampleLang])

  if (!t) return null

  const routes = t.iaTab?.routes || []
  const currentRoute = routes[activeRouteIdx] || routes[0]
  const iaSample = t.iaTab?.samples?.[sampleLang] || t.iaTab?.samples?.es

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
          {/* Barra superior */}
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

          {/* Tabs de 3 pestañas diferenciadoras */}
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

          {/* Panel activo */}
          <div role="tabpanel" className="p-4 sm:p-6 bg-[#FAF9F6]">
            {activeTab === 'persona' && t.personaTab && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
                {/* Autoconocimiento */}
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

                {/* Finanzas de liquidación */}
                <div className="rounded-2xl bg-white border border-[#0B1F36]/10 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <IconFinanzas size={18} accent="#00B4B8" />
                    <span className="text-xs font-semibold text-[#007A7D]">
                      {t.personaTab.financeTitle}
                    </span>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-semibold text-[#0B1F36] tracking-[-0.03em] tabular-nums">
                      {t.personaTab.financeRunway}
                    </p>
                    <p className="text-xs text-[#4A5B6D] mt-0.5">
                      {t.personaTab.financeCaption}
                    </p>
                  </div>
                  <div className="h-2 rounded-full bg-[#F4F8FB] overflow-hidden">
                    <div className="h-full w-[78%] rounded-full bg-[#0B1F36]" />
                  </div>
                  <p className="text-xs text-[#64748B] leading-snug">
                    {t.personaTab.financeNote}
                  </p>
                </div>

                {/* Radar de Bienestar */}
                <div className="rounded-2xl bg-[#0B1F36] text-white p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <IconBienestar size={18} accent="#5EEAD4" />
                      <span className="text-xs font-semibold text-[#5EEAD4]">
                        {t.personaTab.wellbeingTitle}
                      </span>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white/10 text-[#5EEAD4]">
                      {t.personaTab.wellbeingStatus}
                    </span>
                  </div>
                  <p className="text-sm font-semibold leading-snug text-white">
                    {t.personaTab.wellbeingHeadline}
                  </p>
                  <p className="text-xs text-white/75 leading-relaxed">
                    {t.personaTab.wellbeingAction}
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'ia' && t.iaTab && iaSample && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-white border border-[#0B1F36]/10 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2">
                      <IconCvHarvard size={18} accent="#00B4B8" />
                      <span className="text-xs sm:text-sm font-semibold text-[#0B1F36]">
                        {t.iaTab.sampleTitle}
                      </span>
                    </div>

                    <div
                      role="group"
                      aria-label={t.iaTab.langSwitchLabel}
                      className="inline-flex items-center rounded-full p-0.5 bg-[#F4F8FB] border border-[#0B1F36]/12 self-start sm:self-auto"
                    >
                      {['es', 'en'].map((code) => {
                        const active = sampleLang === code
                        return (
                          <button
                            key={code}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setSampleLang(code)}
                            className={`min-h-[48px] min-w-[48px] px-3 rounded-full text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[#0B1F36] text-white'
                                : 'text-[#4A5B6D] hover:text-[#0B1F36]'
                            }`}
                          >
                            {code.toUpperCase()}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/[0.08] p-3.5 space-y-1">
                      <span className="text-xs font-semibold text-[#007A7D]">
                        {iaSample.cvTag}
                      </span>
                      <p className="text-sm font-semibold text-[#0B1F36]">
                        {iaSample.cvRole}
                      </p>
                      <p className="text-xs text-[#4A5B6D]">
                        {iaSample.cvMatch}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/[0.08] p-3.5 space-y-1">
                      <span className="text-xs font-semibold text-[#007A7D]">
                        {iaSample.voiceTag}
                      </span>
                      <p className="text-sm font-semibold text-[#0B1F36]">
                        {iaSample.voicePrompt}
                      </p>
                      <p className="text-xs text-[#4A5B6D]">
                        {iaSample.voiceScore}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/[0.08] p-3.5 space-y-1">
                      <span className="text-xs font-semibold text-[#007A7D]">
                        {iaSample.linkedinTag}
                      </span>
                      <p className="text-sm font-semibold text-[#0B1F36]">
                        {iaSample.linkedinHeadline}
                      </p>
                      <p className="text-xs text-[#4A5B6D]">
                        {iaSample.linkedinNote}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 4 rutas de salida interactivas */}
                <div className="rounded-2xl bg-white border border-[#0B1F36]/10 p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#007A7D]">
                      {t.iaTab.routesTitle}
                    </span>
                    <span className="text-xs font-medium text-[#64748B]">
                      {t.iaTab.routesHint}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {routes.map((route, idx) => {
                      const active = idx === activeRouteIdx
                      return (
                        <button
                          key={route.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setActiveRouteIdx(idx)}
                          className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                            active
                              ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                              : 'bg-[#FAF9F6] text-[#0B1F36] border-[#0B1F36]/12 hover:border-[#007A7D]/45'
                          }`}
                        >
                          {route.label}
                        </button>
                      )
                    })}
                  </div>

                  {currentRoute && (
                    <p
                      data-testid="v2-route-detail"
                      className="text-xs sm:text-sm text-[#4A5B6D] border-l-[3px] border-l-[#00B4B8] bg-[#F4F8FB] rounded-r-xl px-3.5 py-2.5"
                    >
                      <span className="font-semibold text-[#0B1F36] mr-1.5">
                        {`${currentRoute.label}:`}
                      </span>
                      <span>{currentRoute.desc}</span>
                    </p>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'hr' && t.hrTab && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 rounded-2xl bg-white border border-[#0B1F36]/10 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <IconCompania size={18} accent="#00B4B8" />
                      <span className="text-xs font-semibold text-[#007A7D]">
                        {t.hrTab.portalBadge}
                      </span>
                    </div>
                    <IconPrivacidad size={16} accent="#007A7D" />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {t.hrTab.kpis.map((item, idx) => (
                      <div key={idx} className="rounded-xl bg-[#FAF9F6] p-2.5 text-center">
                        <p className="text-lg font-semibold text-[#0B1F36] tabular-nums">
                          {item.value}
                        </p>
                        <p className="text-xs text-[#64748B] leading-tight mt-0.5">
                          {item.label}
                        </p>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-[#4A5B6D] leading-relaxed">
                    {t.hrTab.privacySummary}
                  </p>
                </div>

                <div className="lg:col-span-7 rounded-2xl bg-[#0B1F36] text-white p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <IconMetricas size={18} accent="#5EEAD4" />
                      <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5EEAD4]">
                        {t.hrTab.indicadorBadge}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-white/75">
                      {t.hrTab.indicadorEsgTag}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {t.hrTab.dimensions.map((dim, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-white/90">{dim.label}</span>
                          <span className="font-semibold text-[#5EEAD4] tabular-nums">{dim.score}</span>
                        </div>
                        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#00B4B8]"
                            style={{ width: `${dim.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-white/75 leading-relaxed">
                    {t.hrTab.indicadorNote}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
