// features/landing/components/SuiteHerramientasSection.jsx
// Ecosistema de 6 módulos sobre superficies de papel luminosas, con Autoconocimiento Estratégico como núcleo (#1).
import { useState } from 'react'
import {
  Compass,
  Heart,
  FileText,
  Microphone,
  LinkedinLogo,
  Briefcase,
  CheckCircle,
} from '@phosphor-icons/react'

const ICONS = {
  autoconocimiento: Compass,
  'mentor-bienestar': Heart,
  'cv-ats': FileText,
  entrevista: Microphone,
  linkedin: LinkedinLogo,
  emprendimiento: Briefcase,
}

function ModuleDetailRows({ activeId, lang }) {
  const rowsByModule = {
    autoconocimiento: lang === 'en'
      ? [
          ['Purpose & differentiating strengths', '100%'],
          ['Executive value proposition', 'Verified'],
          ['Annualized total compensation model', 'Calculated'],
          ['Sustainable weekly search cadence', 'Mon–Fri'],
        ]
      : [
          ['Propósito y fortalezas diferenciadoras', '100%'],
          ['Oferta de valor ejecutiva', 'Verificada'],
          ['Compensación anualizada integral', 'Calculada'],
          ['Cadencia semanal sostenible', 'Lun–Vie'],
        ],
    'mentor-bienestar': lang === 'en'
      ? [
          ['24/7 strategic career mentor', 'Always available'],
          ['Weekly energy & clarity pulse', 'Balanced'],
          ['Actionable next-step priorities', '3 focus items'],
        ]
      : [
          ['Mentor estratégico de carrera 24/7', 'Disponible'],
          ['Pulso semanal de energía y claridad', 'Estable'],
          ['Prioridades accionables de la semana', '3 objetivos'],
        ],
    'cv-ats': lang === 'en'
      ? [
          ['Harvard standard single-column format', 'ATS-ready'],
          ['Vacancy compatibility diagnostic', '94%'],
          ['Source-verified contact & role guard', 'Active'],
        ]
      : [
          ['Formato Harvard limpio a una columna', 'ATS-Friendly'],
          ['Diagnóstico de compatibilidad por vacante', '94%'],
          ['Resguardo contra datos de contacto inventados', 'Activo'],
        ],
    entrevista: lang === 'en'
      ? [
          ['HR, hiring manager & headhunter modes', 'Natural voice'],
          ['CV-linked STAR achievement prompts', 'Included'],
          ['Browser-local camera self-review', 'Private'],
        ]
      : [
          ['Modos RR. HH., líder de área y headhunter', 'Voz natural'],
          ['Guía STAR conectada a logros reales del CV', 'Incluida'],
          ['Autoevaluación de cámara en navegador', '100% local'],
        ],
    linkedin: lang === 'en'
      ? [
          ['Executive visibility index', '88 / 100'],
          ['Headline, summary & experience calibration', 'Aligned'],
          ['Recruiter keyword & PDF action report', 'Exportable'],
        ]
      : [
          ['Índice de visibilidad ejecutiva', '88 / 100'],
          ['Calibración de titular, extracto y logros', 'Alineada'],
          ['Palabras clave e informe ejecutivo PDF', 'Descargable'],
        ],
    emprendimiento: lang === 'en'
      ? [
          ['Independent consulting practice roadmap', 'PDF export'],
          ['Fractional executive service design', 'Structured'],
          ['Venture readiness & financial clarity', '4 pathways'],
        ]
      : [
          ['Hoja de ruta de práctica de consultoría', 'Exportable PDF'],
          ['Diseño de oferta de ejecutivo fraccional', 'Estructurado'],
          ['Evaluación de negocio propio y viabilidad', '4 rutas'],
        ],
  }

  const rows = rowsByModule[activeId] || rowsByModule.autoconocimiento

  return (
    <div className="divide-y divide-[#0B1F36]/[0.08] border-y border-[#0B1F36]/[0.08]">
      {rows.map(([label, meta], idx) => (
        <div key={idx} className="py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
          <span className="text-[#0B1F36] font-medium">{label}</span>
          <span className="text-xs font-semibold text-[#007A7D] tabular-nums shrink-0">{meta}</span>
        </div>
      ))}
    </div>
  )
}

export default function SuiteHerramientasSection({ t, lang, edition = 'editorial' }) {
  const [activeId, setActiveId] = useState(t.suite.items[0].id)
  const activeItem = t.suite.items.find((i) => i.id === activeId) || t.suite.items[0]
  const ActiveIcon = ICONS[activeItem.id] || Compass

  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-[#F4F8FB]' : 'bg-white'

  return (
    <section
      id="solucion"
      className={`${sectionBg} py-14 sm:py-20 border-y border-[#0B1F36]/[0.08] scroll-mt-20`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-14">
          <p className="text-xs sm:text-[13px] font-semibold text-[#007A7D]">
            {t.suite.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-4xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-[1.16] mt-2">
            {t.suite.title}
          </h2>
          <p className="text-sm sm:text-base text-[#4A5B6D] mt-3 leading-relaxed">
            {t.suite.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Selector limpio de 6 módulos (2 columnas compactas en móvil, lista vertical en escritorio) */}
          <div className="lg:col-span-5 grid grid-cols-2 lg:grid-cols-1 gap-2">
            {t.suite.items.map((item, idx) => {
              const Icon = ICONS[item.id] || Compass
              const selected = item.id === activeItem.id
              const stepNum = item.step || String(idx + 1).padStart(2, '0')

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  aria-pressed={selected}
                  className={`min-h-[56px] text-left rounded-xl p-3.5 sm:px-4 sm:py-3.5 border transition-colors flex items-start gap-3 ${
                    selected
                      ? 'bg-white border-[#0B1F36]/20 border-l-2 border-l-[#00B4B8] shadow-2xs'
                      : 'bg-white/60 border-[#0B1F36]/[0.08] hover:bg-white hover:border-[#0B1F36]/15'
                  }`}
                >
                  <div className="pt-0.5 shrink-0">
                    <Icon
                      size={18}
                      weight="regular"
                      className={selected ? 'text-[#007A7D]' : 'text-[#4A5B6D]'}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                        {stepNum}
                      </span>
                      <span className="hidden sm:inline text-[11px] font-medium text-[#007A7D]">
                        {item.tag}
                      </span>
                    </div>
                    <p className={`text-xs sm:text-sm font-semibold leading-snug mt-0.5 ${selected ? 'text-[#0B1F36]' : 'text-[#4A5B6D]'}`}>
                      {item.title}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Panel único de detalle sobre papel blanco (cero anidación excesiva) */}
          <div className="lg:col-span-7 lg:sticky lg:top-24">
            <div className="rounded-2xl bg-white border border-[#0B1F36]/10 p-5 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#007A7D]">
                  <ActiveIcon size={17} weight="regular" className="text-[#007A7D]" />
                  <span>{activeItem.tag}</span>
                </span>
                <span className="px-3 py-1 rounded-full bg-[#EBF8F8] text-[#007A7D] text-[11px] font-semibold">
                  {t.suite.previewBadge}
                </span>
              </div>

              <div className="space-y-2">
                <h3 className="text-xl sm:text-2xl font-semibold text-[#0B1F36] tracking-[-0.02em] leading-snug">
                  {activeItem.title}
                </h3>
                <p className="text-sm sm:text-[15px] text-[#4A5B6D] leading-relaxed">
                  {activeItem.desc}
                </p>
              </div>

              <ModuleDetailRows activeId={activeItem.id} lang={lang} />

              <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                {activeItem.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs font-medium text-[#0B1F36]">
                    <CheckCircle size={15} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
                    <span className="leading-snug">{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
