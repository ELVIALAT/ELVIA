// features/landing/components/ValorConsolidadoSection.jsx
// Bloque 3 consolidado: unifica Comparativa ("Por qué ELVIA"), Factor Humano ("Mentores 1 a 1 y Creamos Comunidad")
// e Instituciones ("Empresas y Universidades") en una sola sección interactiva de 3 pestañas ejecutivas.
// Incluye anclas limpias (#mentor-experto, #comunidad, #para-quien) sincronizadas con NavLanding.
import { useState } from 'react'
import {
  ArrowRight,
  Buildings,
  Check,
  CheckCircle,
  GraduationCap,
  Minus,
  UsersThree,
} from '@phosphor-icons/react'

export default function ValorConsolidadoSection({
  t,
  edition = 'editorial',
  activeTab: controlledTab,
  onTabChange,
  onSelectTipo,
}) {
  const [internalTab, setInternalTab] = useState('metodo')
  const activeTab = controlledTab || internalTab
  const setTab = (next) => {
    if (onTabChange) onTabChange(next)
    else setInternalTab(next)
  }

  const v = t.valor
  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-white' : 'bg-[#FAF9F6]'
  const btnRadius = isExecutive ? 'rounded-xl' : 'rounded-full'

  const scrollToContacto = (tipoIdx) => {
    if (typeof tipoIdx === 'number' && onSelectTipo) {
      const tipo = t.contacto.tipos[tipoIdx]?.value
      if (tipo) onSelectTipo(tipo)
    }
    document.getElementById('contacto-comercial')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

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
        <div className="max-w-3xl mx-auto text-center mb-7 sm:mb-10">
          <p className="text-xs sm:text-[13px] font-medium text-[#007A7D]">
            {v.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-[2.35rem] font-semibold text-[#0B1F36] tracking-[-0.035em] leading-[1.13] mt-2">
            <span>{v.titleLead} </span>
            <em className="italic font-normal text-[#007A7D]">{v.titleAccent}</em>
          </h2>
        </div>

        {/* Selector de 3 pestañas ejecutivas (min-h-[48px]) */}
        <div className="max-w-3xl mx-auto mb-7 sm:mb-9">
          <div
            role="tablist"
            aria-label={v.tabsLabel}
            className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-white border border-[#0B1F36]/10 shadow-2xs"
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
                  className={`min-h-[48px] px-3.5 rounded-xl text-xs sm:text-[13px] font-semibold tracking-[-0.01em] transition-colors ${
                    selected
                      ? 'bg-[#0B1F36] text-white shadow-2xs'
                      : 'text-[#4A5B6D] hover:text-[#0B1F36] hover:bg-[#FAF9F6]'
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
                      <span className="leading-relaxed">{row.tradicional}</span>
                    </div>
                    <div className="md:col-span-5 flex items-start gap-2 text-xs sm:text-[13px] font-medium text-[#0B1F36]">
                      <Check size={15} weight="bold" className="text-[#007A7D] shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{row.elvia}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'humano' && (
            <div className="max-w-6xl mx-auto rounded-2xl bg-white border border-[#0B1F36]/10 p-5 sm:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
                {/* Retrato editorial limpio (cero etiquetas superpuestas ni degradados oscuros) */}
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

                {/* Mentores 1 a 1 + Creamos Comunidad */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-[#007A7D]">
                      {v.humano.mentorEyebrow}
                    </p>
                    <h3 className="text-xl sm:text-2xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-snug">
                      {v.humano.mentorTitle}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                      {v.humano.mentorDesc}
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

                  {/* Bloque integrado Creamos Comunidad */}
                  <div className="rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/[0.08] p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#007A7D]">
                      <UsersThree size={16} weight="regular" className="text-[#007A7D]" />
                      <span>{v.humano.comunidadEyebrow}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#0B1F36]">
                      {v.humano.comunidadTitle}
                    </p>
                    <p className="text-xs text-[#4A5B6D] leading-relaxed">
                      {v.humano.comunidadDesc}
                    </p>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => scrollToContacto()}
                      className={`w-full sm:w-auto min-h-[48px] px-6 ${btnRadius} text-sm font-semibold bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors inline-flex items-center justify-center gap-2`}
                    >
                      <span>{v.humano.cta}</span>
                      <ArrowRight size={15} weight="bold" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'instituciones' && (
            <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-7">
              {v.instituciones.cards.map((card, idx) => {
                const Icon = idx === 0 ? Buildings : GraduationCap
                const isNavyAnchor = isExecutive && idx === 0

                return (
                  <div
                    key={idx}
                    className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between border ${
                      isNavyAnchor
                        ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                        : 'bg-white text-[#0B1F36] border-[#0B1F36]/10'
                    }`}
                  >
                    <div className="space-y-3.5">
                      <div className="inline-flex items-center gap-2 text-xs font-semibold">
                        <Icon
                          size={16}
                          weight="regular"
                          className={isNavyAnchor ? 'text-[#00B4B8]' : 'text-[#007A7D]'}
                        />
                        <span className={isNavyAnchor ? 'text-[#00B4B8]' : 'text-[#007A7D]'}>
                          {card.badge}
                        </span>
                      </div>

                      <h3 className={`text-xl font-semibold tracking-[-0.025em] leading-snug ${isNavyAnchor ? 'text-white' : 'text-[#0B1F36]'}`}>
                        {card.title}
                      </h3>
                      <p className={`text-xs sm:text-sm leading-relaxed ${isNavyAnchor ? 'text-white/80' : 'text-[#4A5B6D]'}`}>
                        {card.desc}
                      </p>

                      <ul className="space-y-2 pt-1">
                        {card.bullets.map((b, bi) => (
                          <li
                            key={bi}
                            className={`flex items-start gap-2.5 text-xs sm:text-sm ${isNavyAnchor ? 'text-white/90' : 'text-[#0B1F36]'}`}
                          >
                            <CheckCircle
                              size={16}
                              weight="regular"
                              className={isNavyAnchor ? 'text-[#00B4B8] shrink-0 mt-0.5' : 'text-[#007A7D] shrink-0 mt-0.5'}
                            />
                            <span className="leading-relaxed">{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => scrollToContacto(idx)}
                      className={`mt-6 w-full min-h-[48px] px-6 ${btnRadius} text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                        isNavyAnchor
                          ? 'bg-white text-[#0B1F36] hover:bg-[#F4F8FB]'
                          : idx === 0
                            ? 'bg-[#0B1F36] text-white hover:bg-[#132C4A]'
                            : 'bg-[#FAF9F6] text-[#0B1F36] border border-[#0B1F36]/18 hover:bg-[#F4F8FB]'
                      }`}
                    >
                      <span>{card.cta}</span>
                      <ArrowRight size={15} weight="bold" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
