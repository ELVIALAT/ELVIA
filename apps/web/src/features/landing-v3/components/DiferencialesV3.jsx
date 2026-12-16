// features/landing-v3/components/DiferencialesV3.jsx
// Bloque 4 (#plataforma-preview): Recorrido visual de 3 pestañas (Persona, Caminos, Portal RR. HH.)
// en dirección de arte v3 (bordes redondeados amplios, cero crema) con rotación automática cada 4s
// en "Diferentes caminos de búsqueda" (pausa al clic, al hover o con botón Pausa/Reanudar).
import { useEffect, useRef, useState } from 'react'
import { CheckCircle, CursorClick, Pause, Play } from '@phosphor-icons/react'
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
} from '../../../components/icons/ElviaIcons'

const PATH_ICONS = {
  empleo: IconVacantes,
  consultoria: IconAutoconocimiento,
  fraccional: IconLinkedinPro,
  franquicias: IconEmprendimiento,
}

const ROUTE_ILLUSTRATIONS = {
  empleo: '/landing-v3/route-empleo-v3.svg',
  consultoria: '/landing-v3/route-consultoria-v3.svg',
  fraccional: '/landing-v3/route-fraccional-v3.svg',
  franquicias: '/landing-v3/route-franquicias-v3.svg',
}

export default function DiferencialesV3({ t, routesControl }) {
  const sectionRef = useRef(null)
  const [activeTab, setActiveTab] = useState('persona')
  const [activeRouteIdx, setActiveRouteIdx] = useState(0)
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined')
  const [routesPaused, setRoutesPaused] = useState(false)
  const [routesHoverPaused, setRoutesHoverPaused] = useState(false)

  const routes = t?.caminosTab?.routes || []
  const currentRoute = routes[activeRouteIdx] || routes[0]
  const RouteIcon = (currentRoute && PATH_ICONS[currentRoute.id]) || IconVacantes
  const routeIllustration =
    (currentRoute && ROUTE_ILLUSTRATIONS[currentRoute.id]) || '/landing-v3/route-empleo-v3.svg'

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) setInView(entry.isIntersecting)
      },
      { threshold: 0.2 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    if (
      prefersReduced ||
      activeTab !== 'caminos' ||
      !inView ||
      routesPaused ||
      routesHoverPaused ||
      routes.length <= 1
    ) {
      return undefined
    }
    const timerId = window.setInterval(() => {
      setActiveRouteIdx((prev) => (prev + 1) % routes.length)
    }, 4000)
    return () => window.clearInterval(timerId)
  }, [activeTab, inView, routesPaused, routesHoverPaused, routes.length])

  if (!t) return null

  const selectRoute = (idx) => {
    setRoutesPaused(true)
    setActiveRouteIdx(idx)
  }

  return (
    <section
      ref={sectionRef}
      id="plataforma-preview"
      data-testid="landing-diff-preview"
      className="relative bg-white text-[#0B1F36] pt-16 sm:pt-20 pb-20 sm:pb-28 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-9 sm:mb-11">
          <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#007A7D] mb-2">
            {t.eyebrow}
          </p>
          <h2 className="text-3xl sm:text-[2.65rem] font-semibold text-[#0B1F36] tracking-[-0.03em] leading-[1.12]">
            {t.title}
          </h2>
          <p className="text-sm sm:text-base text-[#4A5B6D] mt-3 leading-relaxed">
            {t.subtitle}
          </p>
        </div>

        {/* Ventana editorial curva (#F4F8FB, cero crema) */}
        <div className="max-w-6xl mx-auto rounded-[36px] sm:rounded-[44px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.14)] overflow-hidden">
          <div className="px-5 sm:px-7 py-3.5 bg-white border-b border-[#0B1F36]/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2 h-2 rounded-full bg-[#0B1F36]/15" />
                <span className="w-2 h-2 rounded-full bg-[#0B1F36]/15" />
                <span className="w-2 h-2 rounded-full bg-[#00B4B8]/60" />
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

          {/* Selector de pestañas en píldora */}
          <div className="px-4 sm:px-7 pt-5 pb-4 bg-white/80 border-b border-[#0B1F36]/[0.08] space-y-3">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#007A7D]">
              <CursorClick size={15} weight="duotone" className="shrink-0" />
              <span>{t.switchHint}</span>
            </div>

            <div
              role="tablist"
              aria-label={t.tabsLabel}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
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
                    className={`min-h-[48px] px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold border transition-colors flex items-center justify-between gap-2 text-left cursor-pointer ${
                      selected
                        ? 'bg-[#0B1F36] text-white border-[#0B1F36] shadow-xs'
                        : 'bg-[#F4F8FB] text-[#0B1F36] border-[#00B4B8]/40 hover:border-[#00B4B8] hover:bg-[#EBF8F8]'
                    }`}
                  >
                    <span className="truncate">{tab.label}</span>
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 rounded-full shrink-0 ${selected ? 'bg-[#00B4B8]' : 'bg-[#0B1F36]/15'}`}
                    />
                  </button>
                )
              })}
            </div>
          </div>

          <div role="tabpanel" className="p-5 sm:p-7 bg-[#F4F8FB]">
            {activeTab === 'persona' && t.personaTab && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
                {/* Tarjeta visual editorial en blanco con ilustración vectorial de Higgsfield */}
                <div className="lg:col-span-4 rounded-[28px] bg-white border border-[#0B1F36]/[0.08] p-5 flex flex-col justify-between">
                  <img
                    src="/landing-v3/diff-persona-v3.svg"
                    alt={t.tabs?.[0]?.label || 'Persona'}
                    className="w-full h-auto max-w-[260px] mx-auto block select-none"
                    loading="lazy"
                  />
                  <div className="pt-3 border-t border-[#0B1F36]/[0.07]">
                    <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#007A7D]">
                      {t.personaTab.selfTitle} · {t.personaTab.selfPct}
                    </p>
                    <p className="text-xs text-[#4A5B6D] mt-1 leading-relaxed">
                      {t.personaTab.financeSubtitle}
                    </p>
                  </div>
                </div>

                {/* 3 tarjetas ejecutivas de preparación */}
                <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-[28px] bg-white border border-[#0B1F36]/[0.08] p-5 space-y-3">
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
                    <ul className="space-y-2 pt-1">
                      {t.personaTab.selfItems.map((item, idx) => (
                        <li key={idx} className="flex items-center gap-2 text-xs text-[#0B1F36] font-medium">
                          <CheckCircle size={14} className="text-[#007A7D] shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-[28px] bg-white border border-[#0B1F36]/[0.08] p-5 space-y-3">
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

                  <div className="rounded-[28px] bg-[#0B1F36] text-white p-5 space-y-3">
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
              </div>
            )}

            {activeTab === 'caminos' && t.caminosTab && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-semibold text-[#0B1F36]">
                    {t.caminosTab.routesTitle}
                  </span>
                  <div className="inline-flex items-center gap-2 self-start sm:self-auto">
                    <span className="text-xs font-medium text-[#007A7D]">
                      {t.caminosTab.routesHint}
                    </span>
                    <button
                      type="button"
                      data-testid="routes-tour-toggle"
                      onClick={() => setRoutesPaused((p) => !p)}
                      aria-label={
                        routesPaused
                          ? (routesControl?.resumeRoutes || 'Reanudar recorrido de rutas')
                          : (routesControl?.pauseRoutes || 'Pausar recorrido de rutas')
                      }
                      title={
                        routesPaused
                          ? (routesControl?.resumeRoutes || 'Reanudar recorrido de rutas')
                          : (routesControl?.pauseRoutes || 'Pausar recorrido de rutas')
                      }
                      className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-full bg-white border border-[#0B1F36]/12 text-[#007A7D] hover:border-[#00B4B8] hover:text-[#0B1F36] transition-colors cursor-pointer"
                    >
                      {routesPaused ? <Play size={14} weight="fill" /> : <Pause size={14} weight="fill" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {routes.map((route, idx) => {
                    const active = idx === activeRouteIdx
                    return (
                      <button
                        key={route.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => selectRoute(idx)}
                        className={`min-h-[48px] px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0B1F36] text-white border-[#0B1F36] shadow-xs'
                            : 'bg-white text-[#0B1F36] border-[#0B1F36]/12 hover:border-[#00B4B8] hover:bg-[#EBF8F8]'
                        }`}
                      >
                        {route.label}
                      </button>
                    )
                  })}
                </div>

                {currentRoute && (
                  <div
                    data-testid="landing-route-detail"
                    onMouseEnter={() => setRoutesHoverPaused(true)}
                    onMouseLeave={() => setRoutesHoverPaused(false)}
                    className="rounded-[28px] bg-white border border-[#0B1F36]/[0.08] p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                  >
                    <div className="lg:col-span-7 space-y-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-[14px] bg-[#EBF8F8] border border-[#00B4B8]/30 flex items-center justify-center shrink-0">
                          <RouteIcon size={19} accent="#007A7D" />
                        </div>
                        <h3 className="text-lg sm:text-xl font-semibold text-[#0B1F36]">
                          {currentRoute.label}
                        </h3>
                      </div>
                      <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                        {currentRoute.desc}
                      </p>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {currentRoute.highlights.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-xs font-medium text-[#0B1F36]">
                            <CheckCircle size={14} className="text-[#007A7D] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="lg:col-span-5 flex justify-center">
                      <img
                        src={routeIllustration}
                        alt={currentRoute.label}
                        className="w-full max-w-[260px] h-auto block select-none"
                        loading="lazy"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'hr' && t.hrTab && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 rounded-[28px] bg-[#0B1F36] text-white p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <IconCompania size={18} accent="#5EEAD4" />
                      <span className="text-xs font-semibold text-[#5EEAD4]">
                        {t.hrTab.portalBadge}
                      </span>
                    </div>
                    <IconPrivacidad size={16} accent="#5EEAD4" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-7 space-y-2">
                      <p className="text-xs text-white/75 leading-snug">
                        {t.hrTab.modulesIntro}
                      </p>
                      <div className="space-y-1.5">
                        {(t.hrTab.modules || []).map((mod, idx) => (
                          <div
                            key={idx}
                            className={`rounded-[14px] px-3 py-1.5 text-xs font-medium flex items-center justify-between ${
                              idx === 0
                                ? 'bg-white/15 text-white font-semibold'
                                : 'bg-white/[0.05] text-white/80'
                            }`}
                          >
                            <span>{mod}</span>
                            {idx === 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#00B4B8]" />}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="sm:col-span-5 flex justify-center">
                      <img
                        src="/landing-v3/diff-hr-v3.svg?v=2"
                        alt={t.hrTab.portalBadge}
                        className="w-full max-w-[200px] h-auto block select-none"
                        loading="lazy"
                      />
                    </div>
                  </div>

                  <p className="text-xs text-white/75 pt-2.5 border-t border-white/10 leading-relaxed">
                    {t.hrTab.privacySummary}
                  </p>
                </div>

                <div className="lg:col-span-6 rounded-[28px] bg-white border border-[#0B1F36]/[0.08] p-5 sm:p-7 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#007A7D]">
                      <IconMetricas size={18} accent="#00B4B8" />
                      <span>{t.hrTab.indicadorBadge}</span>
                    </div>

                    <h3 className="text-lg sm:text-xl font-semibold text-[#0B1F36] leading-snug">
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
