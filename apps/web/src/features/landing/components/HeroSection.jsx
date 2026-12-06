// features/landing/components/HeroSection.jsx
// Bloque 1 consolidado: Hero monumental centrado con Elms Sans (sin splits 50/50, sin kicker,
// sin titulares partidos ni tira inferior KPI) sobre ventana auténtica de ELVIA ([Vista Participante | Portal RR. HH.]).
import { useState } from 'react'
import {
  ArrowRight,
  Buildings,
  Compass,
  FileText,
  Kanban,
  LinkedinLogo,
  LockKey,
  Microphone,
  ShieldCheck,
  User,
} from '@phosphor-icons/react'

const SIDEBAR_ICONS = {
  proyecto: Compass,
  linkedin: LinkedinLogo,
  cv: FileText,
  entrevista: Microphone,
  pipeline: Kanban,
}

export default function HeroSection({ t, edition = 'editorial', focus = 'hr_corporate' }) {
  const [activeMode, setActiveMode] = useState('participant')

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-white border-b border-[#0B1F36]/[0.08]' : 'bg-[#FAF9F6]'
  const btnRadius = isExecutive ? 'rounded-xl' : 'rounded-full'

  const activeFocusCopy = t.hero.focuses?.[focus] || {
    eyebrow: t.hero.eyebrow,
    titleLead: t.hero.titleLead,
    titleAccent: t.hero.titleAccent,
    subtitle: t.hero.subtitle,
  }

  const win = t.hero.appWindow
  const ringRadius = 26
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference * (1 - 0.86)

  return (
    <section className={`relative ${sectionBg}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20">
        {/* Composición monumental centrada */}
        <div className="max-w-3xl mx-auto text-center space-y-4 sm:space-y-5">
          <h1 className="text-[2rem] sm:text-[3rem] lg:text-[3.65rem] font-semibold tracking-[-0.035em] leading-[1.07] text-[#0B1F36]">
            {`${activeFocusCopy.titleLead} ${activeFocusCopy.titleAccent}`}
          </h1>

          <p className="text-base sm:text-lg text-[#4A5B6D] leading-[1.55] max-w-2xl mx-auto">
            {activeFocusCopy.subtitle}
          </p>

          {/* CTA único primario Mobile-First (w-full sm:w-auto min-h-[48px]) */}
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={() => scrollTo('contacto-comercial')}
              className={`w-full sm:w-auto min-h-[48px] px-7 ${btnRadius} text-sm font-semibold bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors inline-flex items-center justify-center gap-2`}
            >
              <span>{t.hero.ctaPrimary}</span>
              <ArrowRight size={16} weight="bold" />
            </button>
          </div>

          <div className="flex items-start sm:items-center justify-center gap-2 text-[13px] text-[#4A5B6D] pt-0.5">
            <ShieldCheck size={17} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5 sm:mt-0" />
            <span className="leading-relaxed">{t.hero.trustNote}</span>
          </div>
        </div>

        {/* Ventana ancha auténtica de la plataforma ELVIA */}
        <div className="mt-8 sm:mt-11 max-w-5xl mx-auto">
          <div className="bg-white border border-[#0B1F36]/12 rounded-2xl shadow-[0_24px_56px_-28px_rgba(11,31,54,0.14)] overflow-hidden">
            {/* Barra superior de ventana de aplicación */}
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
                <span className="text-[13px] font-medium text-[#64748B] truncate">
                  {win.urlLabel}
                </span>
              </div>
              <span className="text-[13px] font-medium text-[#4A5B6D] shrink-0">
                ELVIA
              </span>
            </div>

            {/* Selector segmentado de 2 modos ([Vista Participante | Portal RR. HH.], min-h-[48px]) */}
            <div className="px-3 sm:px-4 pt-3 pb-2 bg-white border-b border-[#0B1F36]/[0.07]">
              <div
                role="tablist"
                aria-label={win.switcherLabel}
                className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F4F8FB] border border-[#0B1F36]/[0.06]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'participant'}
                  onClick={() => setActiveMode('participant')}
                  className={`min-h-[48px] px-3 rounded-lg text-[13px] sm:text-sm font-semibold tracking-[-0.01em] transition-colors inline-flex items-center justify-center gap-1.5 ${
                    activeMode === 'participant'
                      ? 'bg-white text-[#0B1F36] border border-[#0B1F36]/10 shadow-2xs'
                      : 'text-[#4A5B6D] hover:text-[#0B1F36]'
                  }`}
                >
                  <User size={15} weight="regular" className={activeMode === 'participant' ? 'text-[#007A7D]' : 'text-[#64748B]'} />
                  <span>{win.modes.participant}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'hr'}
                  onClick={() => setActiveMode('hr')}
                  className={`min-h-[48px] px-3 rounded-lg text-[13px] sm:text-sm font-semibold tracking-[-0.01em] transition-colors inline-flex items-center justify-center gap-1.5 ${
                    activeMode === 'hr'
                      ? 'bg-white text-[#0B1F36] border border-[#0B1F36]/10 shadow-2xs'
                      : 'text-[#4A5B6D] hover:text-[#0B1F36]'
                  }`}
                >
                  <Buildings size={15} weight="regular" className={activeMode === 'hr' ? 'text-[#007A7D]' : 'text-[#64748B]'} />
                  <span>{win.modes.hr}</span>
                </button>
              </div>
            </div>

            {/* Lienzo de la aplicación */}
            <div role="tabpanel" className="bg-white">
              {activeMode === 'participant' ? (
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  {/* Mini-sidebar real de ELVIA en sm+ */}
                  <aside
                    aria-hidden="true"
                    className="hidden sm:flex sm:col-span-4 lg:col-span-3 flex-col justify-between bg-[#FAF9F6] border-r border-[#0B1F36]/[0.07] p-3.5"
                  >
                    <div className="space-y-1">
                      {win.participant.sidebar.map((item, idx) => {
                        const Icon = SIDEBAR_ICONS[item.id] || Compass
                        const active = idx === 0
                        return (
                          <div
                            key={item.id}
                            className={`px-3 py-2 rounded-lg text-[13px] font-medium flex items-center gap-2 ${
                              active
                                ? 'bg-white text-[#0B1F36] font-semibold border border-[#0B1F36]/10 shadow-2xs'
                                : 'text-[#4A5B6D]'
                            }`}
                          >
                            <Icon
                              size={15}
                              weight="regular"
                              className={active ? 'text-[#007A7D] shrink-0' : 'text-[#64748B] shrink-0'}
                            />
                            <span className="truncate">{item.label}</span>
                          </div>
                        )
                      })}
                    </div>

                    <div className="pt-3 mt-3 border-t border-[#0B1F36]/[0.08] flex items-center gap-2 px-1">
                      <ShieldCheck size={15} weight="regular" className="text-[#007A7D] shrink-0" />
                      <span className="text-[13px] font-medium text-[#4A5B6D] leading-snug">
                        {win.participant.mentorStatus}
                      </span>
                    </div>
                  </aside>

                  {/* Lienzo principal del participante */}
                  <div className="sm:col-span-8 lg:col-span-9 p-4 sm:p-5 space-y-3.5">
                    {/* Anillo circular de progreso estilo DashboardResumen.jsx */}
                    <div className="flex items-center gap-4 pb-3.5 border-b border-[#0B1F36]/[0.08]">
                      <div className="relative w-16 h-16 shrink-0">
                        <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                          <circle
                            cx="32"
                            cy="32"
                            r={ringRadius}
                            strokeWidth="5"
                            stroke="#E2E8F0"
                            fill="none"
                          />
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
                            {win.participant.ringPct}
                          </span>
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-sm font-semibold text-[#0B1F36] leading-snug">
                            {win.participant.projectTitle}
                          </p>
                          <span className="text-[13px] font-medium text-[#007A7D]">
                            {win.participant.ringSub}
                          </span>
                        </div>
                        <p className="text-[13px] text-[#4A5B6D] mt-0.5 leading-relaxed">
                          {win.participant.projectMeta}
                        </p>
                      </div>
                    </div>

                    {/* Mini tarjeta de CV Harvard ATS (94% match) */}
                    <div className="rounded-xl border border-[#0B1F36]/10 bg-[#FAF9F6]/75 p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[#64748B] truncate">
                            {win.participant.cvCardTitle}
                          </p>
                          <p className="text-sm font-semibold text-[#0B1F36] mt-0.5 truncate">
                            {win.participant.cvRole}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-base font-semibold text-[#007A7D] tabular-nums leading-none">
                            {win.participant.cvMatchScore}
                          </p>
                          <p className="text-[13px] text-[#4A5B6D] mt-0.5">
                            {win.participant.cvMatchLabel}
                          </p>
                        </div>
                      </div>
                      <p className="text-[13px] text-[#4A5B6D] leading-snug pt-2 border-t border-[#0B1F36]/[0.06]">
                        {win.participant.cvSnippet}
                      </p>
                    </div>

                    {/* Mini franja Kanban de 3 etapas */}
                    <div className="grid grid-cols-3 gap-2.5">
                      {win.participant.kanbanStages.map((col, idx) => {
                        const barTone = idx === 2 ? 'bg-[#00B4B8]' : idx === 1 ? 'bg-[#0B1F36]' : 'bg-[#94A3B8]'
                        return (
                          <div
                            key={col.stage}
                            className="rounded-lg border border-[#0B1F36]/[0.08] bg-white px-3 py-2.5"
                          >
                            <div className={`h-1 w-6 rounded-full ${barTone} mb-2`} aria-hidden="true" />
                            <div className="flex items-baseline justify-between gap-1">
                              <span className="text-[13px] font-medium text-[#4A5B6D] truncate">
                                {col.stage}
                              </span>
                              <span className="text-sm font-semibold text-[#0B1F36] tabular-nums">
                                {col.count}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0B1F36]">
                      {win.hr.headerTitle}
                    </p>
                    <span className="text-[13px] font-medium text-[#007A7D]">
                      {win.hr.cohortBadge}
                    </span>
                  </div>

                  {/* 3 bloques KPI tabulares limpios */}
                  <div className="grid grid-cols-3 gap-3">
                    {win.hr.kpis.map((kpi) => (
                      <div
                        key={kpi.label}
                        className="rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/[0.08] p-3.5 space-y-1"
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

                  {/* Barra de avance agregado por etapa de cohorte */}
                  <div className="space-y-2.5 py-1">
                    <p className="text-[13px] font-medium text-[#64748B]">
                      {win.hr.phaseTitle}
                    </p>
                    <div className="space-y-2">
                      {win.hr.phases.map((phase, idx) => {
                        const widths = ['w-full', 'w-[84%]', 'w-[68%]']
                        const tones = ['bg-[#0B1F36]', 'bg-[#00B4B8]', 'bg-[#007A7D]/70']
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

                  {/* Pie de resguardo confidencial */}
                  <div
                    className={`rounded-xl px-4 py-3 flex items-center gap-2.5 text-[13px] ${
                      isExecutive
                        ? 'bg-[#0B1F36] text-white'
                        : 'bg-[#F4F8FB] border border-[#0B1F36]/[0.08] text-[#0B1F36]'
                    }`}
                  >
                    <LockKey
                      size={16}
                      weight="regular"
                      className={isExecutive ? 'text-[#00B4B8] shrink-0' : 'text-[#007A7D] shrink-0'}
                    />
                    <span className="font-medium leading-snug">{win.hr.privacyNote}</span>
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
