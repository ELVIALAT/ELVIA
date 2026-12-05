// features/landing/components/HeroSection.jsx
// Hero luminoso Mobile-First: jerarquía editorial serena, CTAs simétricos al 100% en móvil (min-h-[48px])
// y escaparate interactivo de 3 pestañas sobre papel blanco (Ruta Laboral, CV Harvard, Panel RR. HH.).
import { useState } from 'react'
import { ArrowRight, CheckCircle, LockKey, ShieldCheck } from '@phosphor-icons/react'

export default function HeroSection({ t, edition = 'editorial', focus = 'hr_corporate' }) {
  const [activeTab, setActiveTab] = useState('ruta')

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-white border-b border-[#0B1F36]/[0.08]' : 'bg-[#FAF9F6]'
  const btnRadius = isExecutive ? 'rounded-xl' : 'rounded-full'

  const activeFocusCopy = t.hero.focuses?.[focus] || {
    eyebrow: t.hero.eyebrow,
    title: t.hero.title,
    subtitle: t.hero.subtitle,
  }

  const showcase = t.hero.showcase

  return (
    <section className={`relative ${sectionBg}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-16 sm:pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Columna editorial principal */}
          <div className="lg:col-span-6 space-y-5 sm:space-y-6">
            <div className="inline-flex items-center gap-3">
              <span className="w-6 h-[2px] bg-[#00B4B8] shrink-0" aria-hidden="true" />
              <span className="text-xs sm:text-[13px] font-semibold text-[#007A7D] tracking-[0.01em]">
                {activeFocusCopy.eyebrow}
              </span>
            </div>

            <h1 className="text-[1.875rem] sm:text-[2.75rem] lg:text-[3.1rem] font-semibold tracking-[-0.03em] leading-[1.13] text-[#0B1F36]">
              {activeFocusCopy.title}
            </h1>

            <p className="text-[15px] sm:text-[17px] text-[#4A5B6D] leading-[1.55] max-w-xl">
              {activeFocusCopy.subtitle}
            </p>

            {/* CTAs simétricos en móvil (w-full sm:w-auto min-h-[48px]) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => scrollTo('contacto-comercial')}
                className={`w-full sm:w-auto min-h-[48px] px-6 ${btnRadius} text-sm font-semibold bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors inline-flex items-center justify-center gap-2`}
              >
                {t.hero.ctaPrimary}
                <ArrowRight size={16} weight="bold" />
              </button>

              <button
                type="button"
                onClick={() => scrollTo('solucion')}
                className={`w-full sm:w-auto min-h-[48px] px-6 ${btnRadius} text-sm font-semibold bg-white text-[#0B1F36] border border-[#0B1F36]/15 hover:border-[#0B1F36]/30 hover:bg-[#0B1F36]/[0.02] transition-colors inline-flex items-center justify-center gap-2`}
              >
                {t.hero.ctaSecondary}
              </button>
            </div>

            <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-[13px] text-[#64748B] pt-1">
              <ShieldCheck size={17} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5 sm:mt-0" />
              <span className="leading-relaxed">{t.hero.trustNote}</span>
            </div>
          </div>

          {/* Columna derecha: Escaparate editorial interactivo sobre papel blanco */}
          <div className="lg:col-span-6">
            <div className="bg-white border border-[#0B1F36]/10 rounded-2xl p-4 sm:p-6 shadow-[0_20px_50px_-24px_rgba(11,31,54,0.10)]">
              <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#0B1F36]/[0.08]">
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-[#00B4B8]" aria-hidden="true" />
                  <span className="text-xs font-semibold text-[#0B1F36]">
                    {showcase.eyebrow}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#EBF8F8] text-[#007A7D] text-[11px] font-semibold">
                  {showcase.statusTag}
                </span>
              </div>

              {/* Pestañas interactivas (min-h-[40px]) */}
              <div
                role="tablist"
                aria-label={showcase.eyebrow}
                className="grid grid-cols-3 gap-1.5 p-1 mt-3.5 rounded-xl bg-[#F4F8FB] border border-[#0B1F36]/[0.06]"
              >
                {showcase.tabs.map((tab) => {
                  const selected = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(tab.id)}
                      className={`min-h-[40px] px-2 rounded-lg text-[11px] sm:text-xs font-semibold tracking-[-0.01em] transition-colors ${
                        selected
                          ? 'bg-white text-[#0B1F36] border border-[#0B1F36]/10 shadow-2xs'
                          : 'text-[#4A5B6D] hover:text-[#0B1F36]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  )
                })}
              </div>

              {/* Contenido de la pestaña activa */}
              <div role="tabpanel" className="mt-4 pt-1">
                {activeTab === 'ruta' && (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-semibold text-[#0B1F36]">
                        {showcase.ruta.headerTitle}
                      </p>
                      <span className="text-xs font-medium text-[#007A7D] tabular-nums shrink-0">
                        {showcase.ruta.headerMeta}
                      </span>
                    </div>

                    <div className="divide-y divide-[#0B1F36]/[0.08] border-y border-[#0B1F36]/[0.08]">
                      {showcase.ruta.steps.map((item) => (
                        <div key={item.step} className="py-3 flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="text-xs font-semibold text-[#007A7D] tabular-nums pt-0.5">
                              {item.step}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0B1F36] leading-snug">
                                {item.title}
                              </p>
                              <p className="text-xs text-[#4A5B6D] mt-0.5 leading-relaxed">
                                {item.detail}
                              </p>
                            </div>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EBF8F8] text-[#007A7D] text-[11px] font-semibold shrink-0">
                            {item.state}
                          </span>
                        </div>
                      ))}
                    </div>

                    <p className="text-xs text-[#64748B] leading-relaxed">
                      {showcase.ruta.footer}
                    </p>
                  </div>
                )}

                {activeTab === 'cv' && (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#0B1F36]/[0.08]">
                      <div>
                        <p className="text-xs font-medium text-[#64748B]">
                          {showcase.cv.headerTitle}
                        </p>
                        <p className="text-sm font-semibold text-[#0B1F36] mt-0.5">
                          {showcase.cv.docRole}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xl sm:text-2xl font-bold text-[#007A7D] tabular-nums leading-none">
                          {showcase.cv.matchScore}
                        </p>
                        <p className="text-[11px] font-medium text-[#4A5B6D] mt-1">
                          {showcase.cv.matchLabel}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2.5 py-1">
                      <p className="text-[11px] font-semibold text-[#64748B] tracking-[0.01em]">
                        {showcase.cv.docMeta}
                      </p>
                      <ul className="space-y-2">
                        {showcase.cv.bullets.map((bullet, idx) => (
                          <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-[#0B1F36] leading-relaxed">
                            <CheckCircle size={15} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-3 border-t border-[#0B1F36]/[0.08] flex items-center gap-2 text-xs text-[#4A5B6D]">
                      <ShieldCheck size={15} weight="regular" className="text-[#007A7D] shrink-0" />
                      <span>{showcase.cv.safeguard}</span>
                    </div>
                  </div>
                )}

                {activeTab === 'hr' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-semibold text-[#0B1F36]">
                        {showcase.hr.headerTitle}
                      </p>
                      <span className="text-xs font-medium text-[#007A7D]">
                        {showcase.hr.headerMeta}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 py-3 border-y border-[#0B1F36]/[0.08]">
                      {showcase.hr.metrics.map((metric, idx) => (
                        <div key={idx} className="space-y-1">
                          <p className="text-lg sm:text-xl font-bold text-[#0B1F36] tabular-nums leading-none">
                            {metric.value}
                          </p>
                          <p className="text-[11px] text-[#4A5B6D] leading-snug">
                            {metric.label}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div
                      className={`rounded-xl p-3.5 flex items-start gap-2.5 ${
                        isExecutive
                          ? 'bg-[#0B1F36] text-white'
                          : 'bg-[#FAF9F6] border border-[#0B1F36]/[0.08] text-[#0B1F36]'
                      }`}
                    >
                      <LockKey
                        size={17}
                        weight="regular"
                        className={isExecutive ? 'text-[#00B4B8] shrink-0 mt-0.5' : 'text-[#007A7D] shrink-0 mt-0.5'}
                      />
                      <div>
                        <p className={`text-xs font-semibold ${isExecutive ? 'text-white' : 'text-[#0B1F36]'}`}>
                          {showcase.hr.sealTitle}
                        </p>
                        <p className={`text-[11px] mt-0.5 leading-relaxed ${isExecutive ? 'text-white/80' : 'text-[#4A5B6D]'}`}>
                          {showcase.hr.sealDesc}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
