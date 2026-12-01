// features/landing/components/SuiteHerramientasSection.jsx
// Sección 5: Ecosistema real de 6 módulos en producción con selector interactivo
// y vistas previas limpias de la UI real de ELVIA®.
import { useState } from 'react'
import {
  Heart, FileText, Microphone, LinkedinLogo, Briefcase, RocketLaunch,
  CheckCircle, Sparkle,
} from '@phosphor-icons/react'

const ICONS = {
  'mentor-bienestar': Heart,
  'cv-ats': FileText,
  entrevista: Microphone,
  linkedin: LinkedinLogo,
  gerente: Briefcase,
  emprendimiento: RocketLaunch,
}

function ModuleVisualPreview({ activeId, lang }) {
  if (activeId === 'entrevista') {
    return (
      <div className="rounded-2xl overflow-hidden bg-[#0B1F36] border border-slate-700/60 shadow-xl">
        <div className="relative h-56 sm:h-64">
          <img
            src="/AVATARS/elvia-entrevistadora.jpg"
            alt="ELVIA® Interview Simulator"
            className="w-full h-full object-cover object-[center_22%]"
          />
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(180deg, rgba(11,31,54,0.45) 0%, transparent 40%, rgba(11,31,54,0.88) 100%)' }}
          />
          <div className="absolute top-3 left-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-950/70 border border-white/15 text-[11px] font-semibold text-white">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {lang === 'en' ? 'Speaking · Natural Studio Voice' : 'Hablando · Voz Humana de Estudio'}
          </div>
          <div className="absolute inset-x-4 bottom-3 flex items-center justify-between text-white">
            <div>
              <p className="text-sm font-bold">ELVIA®</p>
              <p className="text-[11px] text-slate-300">Hiring Manager</p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#14B8C4]/30 border border-[#14B8C4]/70">
              {lang === 'en' ? '100% Local Video' : 'Video 100% Local'}
            </span>
          </div>
        </div>
        <div className="p-4 bg-white space-y-2">
          <div className="rounded-xl bg-sky-50 border border-sky-200 p-3">
            <p className="text-[11px] font-bold text-sky-900">
              {lang === 'en'
                ? 'Experience from your CV you could cite here:'
                : 'En tu CV tienes experiencia que pudiste mencionar aquí:'}
            </p>
            <p className="text-xs text-sky-950/80 mt-1 leading-relaxed">
              {lang === 'en'
                ? 'You led an 18% operating-cost reduction across 3 countries with a 45-person team—structure that example with STAR metrics.'
                : 'Lideraste una reducción del 18% en costos operativos en 3 países con un equipo de 45 personas; úsalo con formato STAR.'}
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (activeId === 'cv-ats') {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 shadow-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#0891B2]">Harvard Standard ATS</p>
            <p className="text-sm font-bold text-[#0B1F36] mt-0.5">
              {lang === 'en' ? 'Executive Operations Director' : 'Dirección de Operaciones LATAM'}
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-[#059669]">
            94% ATS Match
          </span>
        </div>
        <div className="space-y-2.5">
          {[
            lang === 'en' ? 'Quantified achievements & P&L impact verified' : 'Logros cuantificados e impacto en P&L verificados',
            lang === 'en' ? 'Zero hallucinated phone numbers, emails or URLs' : 'Sanitizador anti-alucinación de datos de contacto',
            lang === 'en' ? 'Clean export to PDF & editable Word (.docx)' : 'Exportación limpia a PDF y Word editable (.docx)',
          ].map((line, i) => (
            <div key={i} className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 rounded-xl px-3 py-2.5 border border-slate-100">
              <CheckCircle size={15} weight="fill" className="text-[#059669] shrink-0" />
              <span>{line}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (activeId === 'linkedin') {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 shadow-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#0891B2]">LinkedIn® Pro Audit</span>
          <span className="text-lg font-black text-[#0B1F36]">88 / 100</span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
          <div className="bg-gradient-to-r from-[#14B8C4] to-[#059669] h-full rounded-full w-[88%]" />
        </div>
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          {[
            { k: lang === 'en' ? 'Headline' : 'Titular', v: '92%' },
            { k: lang === 'en' ? 'About' : 'Acerca de', v: '89%' },
            { k: lang === 'en' ? 'Experience' : 'Experiencia', v: '86%' },
            { k: lang === 'en' ? 'Keywords' : 'Palabras clave', v: '91%' },
          ].map((m) => (
            <div key={m.k} className="rounded-xl bg-[#F5F8FC] border border-slate-200/70 p-3 flex items-center justify-between">
              <span className="text-slate-600 font-medium">{m.k}</span>
              <span className="font-extrabold text-[#0B1F36]">{m.v}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // Vista limpia y consistente para Mentor+Bienestar, Gerente y Emprendimiento
  const visualCopy = {
    'mentor-bienestar': {
      title: lang === 'en' ? '24/7 AI Mentor + Wellbeing Radar' : 'Mentor IA 24/7 + Radar de Bienestar',
      kpis: lang === 'en'
        ? [['Emotional Check-In', 'Balanced'], ['Weekly Rhythm', '5/5 Goals'], ['Mentor Response', '24/7 Live']]
        : [['Pulso Emocional', 'Estable'], ['Ritmo Semanal', '5/5 Metas'], ['Guía Mentor', '24/7 Activa']],
    },
    gerente: {
      title: lang === 'en' ? 'Annualized Compensation & Pipeline' : 'Compensación Anualizada y Pipeline',
      kpis: lang === 'en'
        ? [['Target Package', 'Total Comp'], ['Active Processes', 'Kanban View'], ['Career Infographic', 'PDF Ready']]
        : [['Paquete Anualizado', 'Sueldo + Bonos'], ['Procesos Activos', 'Vista Kanban'], ['Infografía Ejecutiva', 'PDF Listo']],
    },
    emprendimiento: {
      title: lang === 'en' ? 'Consulting & Fractional Executive' : 'Consultoría y Ejecutivo Fraccional',
      kpis: lang === 'en'
        ? [['Consulting Plan', 'PDF Export'], ['Fractional Offer', 'C-Level Scope'], ['Independence Path', '4 Pathways']]
        : [['Plan de Consultoría', 'Exportable PDF'], ['Oferta Fraccional', 'Alcance C-Level'], ['Autonomía', '4 Rutas']],
    },
  }[activeId] || { title: 'ELVIA®', kpis: [] }

  return (
    <div className="rounded-2xl bg-[#0B1F36] text-white border border-slate-700/70 shadow-xl p-6 space-y-5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5eead4]">
          <Sparkle size={14} weight="fill" className="text-[#14B8C4]" />
          {visualCopy.title}
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 text-slate-200">
          ELVIA®
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {visualCopy.kpis.map(([label, val], idx) => (
          <div key={idx} className="rounded-xl bg-white/10 border border-white/15 p-3.5">
            <p className="text-[11px] text-slate-300">{label}</p>
            <p className="text-sm font-extrabold text-white mt-1">{val}</p>
          </div>
        ))}
      </div>
      <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-xs text-slate-300 leading-relaxed">
        {lang === 'en'
          ? 'Every deliverable exports cleanly to PDF/Word and stays strictly private to the employee—HR only sees aggregated, anonymized adoption metrics.'
          : 'Cada entregable se exporta limpio a PDF/Word y es estrictamente privado para el colaborador; RRHH solo ve métricas agregadas y anonimizadas.'}
      </div>
    </div>
  )
}

export default function SuiteHerramientasSection({ t, lang }) {
  const [activeId, setActiveId] = useState(t.suite.items[2]?.id || t.suite.items[0].id)
  const activeItem = t.suite.items.find((i) => i.id === activeId) || t.suite.items[0]

  return (
    <section id="solucion" className="bg-[#F5F8FC] py-16 sm:py-22 border-y border-slate-200/80 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-14">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#0891B2]">
            {t.suite.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B1F36] tracking-tight mt-2">
            {t.suite.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            {t.suite.subtitle}
          </p>
        </div>

        {/* Selector de 6 módulos + panel de detalle interactivo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {t.suite.items.map((item) => {
              const Icon = ICONS[item.id] || Sparkle
              const selected = item.id === activeItem.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  aria-pressed={selected}
                  className={`text-left rounded-2xl p-4 border transition-all ${
                    selected
                      ? 'bg-[#0B1F36] text-white border-[#0B1F36] shadow-lg'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-[#14B8C4]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        selected ? 'bg-[#14B8C4]/20 text-[#14B8C4]' : 'bg-[#F5F8FC] text-[#0891B2]'
                      }`}
                    >
                      <Icon size={19} weight="duotone" />
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        selected ? 'bg-white/15 text-[#5eead4]' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.tag}
                    </span>
                  </div>
                  <h3 className={`text-sm font-bold leading-snug ${selected ? 'text-white' : 'text-[#0B1F36]'}`}>
                    {item.title}
                  </h3>
                  <p className={`text-xs mt-1.5 line-clamp-2 leading-relaxed ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                    {item.desc}
                  </p>
                </button>
              )
            })}
          </div>

          {/* Panel derecho: Detalle + Preview */}
          <div className="lg:col-span-6 space-y-5 lg:sticky lg:top-24">
            <ModuleVisualPreview activeId={activeItem.id} lang={lang} />

            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-[#0B1F36]">{activeItem.title}</h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-teal-50 text-[#0891B2] border border-teal-200 shrink-0">
                  {t.suite.previewBadge}
                </span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{activeItem.desc}</p>
              <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                {activeItem.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs font-medium text-slate-700">
                    <CheckCircle size={15} weight="fill" className="text-[#059669] shrink-0 mt-0.5" />
                    <span>{h}</span>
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
