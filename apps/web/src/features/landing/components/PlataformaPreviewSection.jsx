// features/landing/components/PlataformaPreviewSection.jsx
// Bloque 4: Recorrido interactivo de la plataforma real ELVIA ([Vista Participante | Portal RR. HH.])
// ubicado tras ValorConsolidadoSection, con pestañas de alta visibilidad e indicación explícita de clic.
import { useState } from 'react'
import { ArrowRight, CheckCircle, CursorClick, User } from '@phosphor-icons/react'
import {
  IconAutoconocimiento,
  IconBienestar,
  IconCompania,
  IconCvHarvard,
  IconDashboard,
  IconEmprendimiento,
  IconEntrevista,
  IconFinanzas,
  IconLinkedinPro,
  IconPrivacidad,
  IconSeguridadIA,
} from '../../../components/icons/ElviaIcons'

const SIDEBAR_ICONS = {
  autoconocimiento: IconAutoconocimiento,
  dashboard: IconDashboard,
  bienestar: IconBienestar,
  finanzas: IconFinanzas,
  emprendimiento: IconEmprendimiento,
  linkedin: IconLinkedinPro,
  cv: IconCvHarvard,
  entrevista: IconEntrevista,
}

export default function PlataformaPreviewSection({ t, edition = 'editorial' }) {
  const [activeMode, setActiveMode] = useState('participant')
  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-[#F4F8FB]' : 'bg-[#FAF9F6]'

  const win = t.hero.appWindow
  const previewCopy = t.platformPreview
  const ringRadius = 26
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference * (1 - 0.94)

  const hrDonutRadius = 24
  const hrDonutCircumference = 2 * Math.PI * hrDonutRadius
  const hrActivatedDash = hrDonutCircumference * 0.95

  return (
    <section
      id="plataforma-preview"
      className={`${sectionBg} py-12 sm:py-16 lg:py-20 border-t border-[#0B1F36]/[0.08] scroll-mt-20`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-8 sm:mb-10">
          <p className="text-xs font-semibold tracking-[0.06em] uppercase text-[#007A7D] mb-2">
            {previewCopy.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-[2.35rem] font-semibold text-[#0B1F36] tracking-[-0.035em] leading-[1.13]">
            {previewCopy.title}
          </h2>
          <p className="text-sm sm:text-base text-[#4A5B6D] mt-2.5 leading-relaxed">
            {previewCopy.subtitle}
          </p>
        </div>

        {/* Ventana real interactiva */}
        <div className="max-w-5xl mx-auto">
          <div className="bg-white border border-[#0B1F36]/14 rounded-2xl shadow-[0_24px_60px_-28px_rgba(11,31,54,0.18)] overflow-hidden">
            {/* Barra superior limpia */}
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
              <span className="text-[13px] font-medium text-[#4A5B6D] truncate">
                {activeMode === 'participant' ? win.participantHeaderLabel : win.hrHeaderLabel}
              </span>
            </div>

            {/* Selector segmentado de alta visibilidad con indicación explícita de interacción */}
            <div className="px-3 sm:px-5 pt-3.5 pb-3 bg-[#F8FAFC] border-b border-[#0B1F36]/[0.08] space-y-2.5">
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#007A7D]">
                <CursorClick size={15} weight="duotone" className="shrink-0" />
                <span>{previewCopy.switchHint}</span>
              </div>

              <div
                role="tablist"
                aria-label={win.switcherLabel}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'participant'}
                  onClick={() => setActiveMode('participant')}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold tracking-[-0.01em] transition-colors flex items-center justify-between gap-2 ${
                    activeMode === 'participant'
                      ? 'bg-[#0B1F36] text-white border-2 border-[#0B1F36] shadow-sm'
                      : 'bg-white text-[#0B1F36] border-2 border-[#00B4B8]/55 hover:border-[#00B4B8] hover:bg-[#EBF8F8]/60'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <User
                      size={17}
                      weight="duotone"
                      className={activeMode === 'participant' ? 'text-[#5EEAD4] shrink-0' : 'text-[#007A7D] shrink-0'}
                    />
                    <span className="truncate">{win.modes.participant}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                      activeMode === 'participant'
                        ? 'bg-[#00B4B8]/25 text-[#5EEAD4]'
                        : 'bg-[#EBF8F8] text-[#007A7D]'
                    }`}
                  >
                    {activeMode === 'participant' ? (
                      previewCopy.activeBadge
                    ) : (
                      <>
                        <span>{previewCopy.switchCta}</span>
                        <ArrowRight size={12} weight="bold" />
                      </>
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'hr'}
                  onClick={() => setActiveMode('hr')}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold tracking-[-0.01em] transition-colors flex items-center justify-between gap-2 ${
                    activeMode === 'hr'
                      ? 'bg-[#0B1F36] text-white border-2 border-[#0B1F36] shadow-sm'
                      : 'bg-white text-[#0B1F36] border-2 border-[#00B4B8]/55 hover:border-[#00B4B8] hover:bg-[#EBF8F8]/60'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <IconCompania
                      size={18}
                      accent={activeMode === 'hr' ? '#5EEAD4' : '#00B4B8'}
                      className={activeMode === 'hr' ? 'text-white shrink-0' : 'text-[#0B1F36] shrink-0'}
                    />
                    <span className="truncate">{win.modes.hr}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                      activeMode === 'hr'
                        ? 'bg-[#00B4B8]/25 text-[#5EEAD4]'
                        : 'bg-[#EBF8F8] text-[#007A7D]'
                    }`}
                  >
                    {activeMode === 'hr' ? (
                      previewCopy.activeBadge
                    ) : (
                      <>
                        <span>{previewCopy.switchCta}</span>
                        <ArrowRight size={12} weight="bold" />
                      </>
                    )}
                  </span>
                </button>
              </div>
            </div>

            {/* Lienzo real de la aplicación */}
            <div role="tabpanel" className="bg-white">
              {activeMode === 'participant' ? (
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  {/* Sidebar real de Sidebar.jsx en sm+ */}
                  <aside
                    aria-hidden="true"
                    className="hidden sm:flex sm:col-span-4 lg:col-span-3 flex-col justify-between bg-[#FAF9F6] border-r border-[#0B1F36]/[0.07] p-3.5"
                  >
                    <div className="space-y-1">
                      {win.participant.sidebar.map((item, idx) => {
                        const Icon = SIDEBAR_ICONS[item.id] || IconAutoconocimiento
                        const active = idx === 0
                        return (
                          <div
                            key={item.id}
                            className={`px-3 py-2 rounded-lg text-[13px] font-medium flex items-center justify-between gap-2 ${
                              active
                                ? 'bg-[#0B1F36] text-white font-semibold shadow-2xs'
                                : 'text-[#4A5B6D]'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Icon
                                size={16}
                                accent={active ? '#5EEAD4' : '#00B4B8'}
                                className={active ? 'text-white shrink-0' : 'text-[#0B1F36] shrink-0'}
                              />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {item.badge && (
                              <span className="text-[13px] font-semibold text-[#5EEAD4] tabular-nums shrink-0">
                                {item.badge}
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>

                    <div className="pt-3 mt-3 border-t border-[#0B1F36]/[0.08] flex items-center gap-2 px-1">
                      <IconSeguridadIA size={16} className="text-[#0B1F36] shrink-0" />
                      <span className="text-[13px] font-medium text-[#4A5B6D] leading-snug">
                        {win.participant.mentorStatus}
                      </span>
                    </div>
                  </aside>

                  {/* Lienzo principal inspirado en Dashboard.jsx real */}
                  <div className="sm:col-span-8 lg:col-span-9 p-4 sm:p-5 space-y-3.5">
                    <div className="rounded-xl border border-[#0B1F36]/10 bg-[#FAF9F6]/70 p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#0B1F36]">
                            {win.participant.projectTitle}
                          </p>
                          <p className="text-[13px] text-[#4A5B6D]">
                            {win.participant.projectMeta}
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-[#007A7D] tabular-nums">
                          {win.participant.ringPct} {win.participant.ringSub}
                        </span>
                      </div>

                      <div className="h-2 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                        <div className="h-full w-[86%] rounded-full bg-[#00B4B8]" />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {win.participant.pillars.map((pillar) => (
                          <div
                            key={pillar.label}
                            className={`rounded-lg px-2.5 py-2 border flex items-center gap-1.5 text-[13px] ${
                              pillar.done
                                ? 'bg-white border-[#0B1F36]/10 text-[#0B1F36] font-medium'
                                : 'bg-white/60 border-dashed border-[#0B1F36]/20 text-[#64748B]'
                            }`}
                          >
                            <CheckCircle
                              size={15}
                              weight={pillar.done ? 'fill' : 'regular'}
                              className={pillar.done ? 'text-[#007A7D] shrink-0' : 'text-[#94A3B8] shrink-0'}
                            />
                            <span className="truncate">{pillar.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className="md:col-span-7 rounded-xl border border-[#0B1F36]/10 bg-white p-3.5 flex items-center gap-3.5">
                        <div className="relative w-16 h-16 shrink-0">
                          <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                            <circle cx="32" cy="32" r={ringRadius} strokeWidth="5" stroke="#E2E8F0" fill="none" />
                            <circle
                              cx="32"
                              cy="32"
                              r={ringRadius}
                              strokeWidth="5"
                              stroke="#00B4B8"
                              strokeLinecap="round"
                              fill="none"
                              strokeDasharray={ringCircumference}
                              strokeDashoffset={ringOffset}
                            />
                          </svg>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-[13px] font-semibold text-[#0B1F36] tabular-nums leading-none">
                              {win.participant.cvMatchScore}
                            </span>
                          </div>
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-[13px] font-medium text-[#64748B] truncate">
                            {win.participant.cvCardTitle}
                          </p>
                          <p className="text-sm font-semibold text-[#0B1F36] truncate">
                            {win.participant.cvMatchLabel}
                          </p>
                          <p className="text-[13px] text-[#4A5B6D] truncate">
                            {win.participant.cvRole}
                          </p>
                          <p className="text-[13px] text-[#007A7D] font-medium truncate pt-0.5">
                            {win.participant.cvSnippet}
                          </p>
                        </div>
                      </div>

                      <div className="md:col-span-5 grid grid-cols-3 md:grid-cols-1 gap-2">
                        {win.participant.kanbanStages.map((col, idx) => {
                          const barTone = idx === 2 ? 'bg-[#00B4B8]' : idx === 1 ? 'bg-[#0B1F36]' : 'bg-[#94A3B8]'
                          return (
                            <div
                              key={col.stage}
                              className="rounded-lg border border-[#0B1F36]/[0.08] bg-[#FAF9F6]/60 px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <span className={`w-2 h-2 rounded-full ${barTone} shrink-0`} aria-hidden="true" />
                                <span className="text-[13px] font-medium text-[#4A5B6D] truncate">
                                  {col.stage}
                                </span>
                              </span>
                              <span className="text-sm font-semibold text-[#0B1F36] tabular-nums shrink-0">
                                {col.count}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  {/* Rail lateral inspirado en CompanyAdmin.jsx (#082c34) */}
                  <aside
                    aria-hidden="true"
                    className="hidden sm:flex sm:col-span-4 lg:col-span-3 flex-col justify-between bg-[#082c34] text-white p-4"
                  >
                    <div className="space-y-3">
                      <img
                        src="/LOGOS/ELVIA_logo_dark_bg.svg"
                        alt=""
                        className="h-5 w-auto object-contain"
                      />
                      <div className="space-y-1 pt-1">
                        {win.hr.sidebar.map((sectionName, idx) => (
                          <div
                            key={sectionName}
                            className={`px-3 py-2 rounded-lg text-[13px] truncate ${
                              idx === 0
                                ? 'bg-white/15 text-white font-semibold'
                                : 'text-white/75'
                            }`}
                          >
                            {sectionName}
                          </div>
                        ))}
                      </div>
                    </div>
                  </aside>

                  {/* Tablero real de Seguimiento del programa (CompanyAdmin.jsx) */}
                  <div className="sm:col-span-8 lg:col-span-9 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#0B1F36]">
                        {win.hr.headerTitle}
                      </p>
                      <span className="text-[13px] font-medium text-[#007A7D]">
                        {win.hr.cohortBadge}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      {win.hr.kpis.map((kpi) => (
                        <div
                          key={kpi.label}
                          className="rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/[0.08] p-3 space-y-1"
                        >
                          <p className="text-base sm:text-lg font-semibold text-[#0B1F36] tabular-nums leading-none">
                            {kpi.value}
                          </p>
                          <p className="text-[13px] text-[#4A5B6D] leading-snug">
                            {kpi.label}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center">
                      <div className="md:col-span-5 rounded-xl border border-[#0B1F36]/[0.08] bg-[#FAF9F6]/60 p-3.5 flex items-center gap-3.5">
                        <div className="relative w-14 h-14 shrink-0">
                          <svg className="w-full h-full -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
                            <circle cx="30" cy="30" r={hrDonutRadius} strokeWidth="7" stroke="#E2E8F0" fill="none" />
                            <circle
                              cx="30"
                              cy="30"
                              r={hrDonutRadius}
                              strokeWidth="7"
                              stroke="#0D9488"
                              fill="none"
                              strokeDasharray={`${hrActivatedDash} ${hrDonutCircumference - hrActivatedDash}`}
                            />
                          </svg>
                          <span className="absolute inset-0 flex items-center justify-center text-[13px] font-semibold text-[#0B1F36] tabular-nums">
                            95%
                          </span>
                        </div>
                        <p className="text-[13px] font-semibold text-[#0B1F36] leading-snug">
                          {win.hr.distributionTitle}
                        </p>
                      </div>

                      <div className="md:col-span-7 space-y-2">
                        <p className="text-[13px] font-medium text-[#64748B]">
                          {win.hr.phaseTitle}
                        </p>
                        <div className="space-y-2">
                          {win.hr.phases.map((phase, idx) => {
                            const widths = ['w-[92%]', 'w-[84%]', 'w-[76%]']
                            const tones = ['bg-[#0D9488]', 'bg-[#0B1F36]', 'bg-[#00B4B8]']
                            return (
                              <div key={phase.label} className="space-y-1">
                                <div className="flex items-center justify-between text-[13px]">
                                  <span className="font-medium text-[#0B1F36]">{phase.label}</span>
                                  <span className="font-semibold text-[#4A5B6D] tabular-nums">{phase.pct}</span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                                  <div className={`h-full rounded-full ${widths[idx] || 'w-3/4'} ${tones[idx] || 'bg-[#00B4B8]'}`} />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`rounded-xl px-4 py-3 flex items-center gap-2.5 text-[13px] ${
                        isExecutive
                          ? 'bg-[#0B1F36] text-white'
                          : 'bg-[#F4F8FB] border border-[#0B1F36]/[0.08] text-[#0B1F36]'
                      }`}
                    >
                      <IconPrivacidad
                        size={17}
                        accent={isExecutive ? '#5EEAD4' : '#00B4B8'}
                        className={isExecutive ? 'text-white shrink-0' : 'text-[#0B1F36] shrink-0'}
                      />
                      <span className="font-medium leading-snug">{win.hr.privacyNote}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
