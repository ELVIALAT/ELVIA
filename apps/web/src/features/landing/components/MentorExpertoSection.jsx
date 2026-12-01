// features/landing/components/MentorExpertoSection.jsx
// Sección 6: El Factor Humano — Mentor Experto On-Demand (50 min 1-a-1, Top 1%, add-on opcional en licencia).
import { CheckCircle, ShieldCheck, ArrowRight, UsersThree } from '@phosphor-icons/react'

export default function MentorExpertoSection({ t }) {
  const m = t.mentorExperto

  const scrollToContacto = () => {
    document.getElementById('contacto-comercial')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section id="mentor-experto" className="bg-white py-16 sm:py-22 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Columna izquierda: Fotografía editorial 1-a-1 */}
          <div className="lg:col-span-6">
            <div className="relative rounded-3xl overflow-hidden border border-slate-200 shadow-xl bg-slate-900">
              <img
                src="/media/mentor-editorial.jpg"
                alt={m.imageAlt}
                className="w-full h-[300px] sm:h-[390px] object-cover object-center"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: 'linear-gradient(180deg, transparent 58%, rgba(11,31,54,0.85) 100%)' }}
              />
              <div className="absolute inset-x-4 bottom-4 flex flex-wrap gap-2">
                {m.badges.map((badge, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0B1F36]/85 backdrop-blur-md text-white border border-white/20"
                  >
                    <UsersThree size={13} weight="fill" className="text-[#14B8C4]" />
                    {badge}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Columna derecha: Propuesta de valor + alcance gobernado */}
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#0891B2]">
              {m.eyebrow}
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B1F36] tracking-tight leading-tight">
              {m.title}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {m.subtitle}
            </p>

            {/* Qué cubren las sesiones */}
            <div className="rounded-2xl bg-[#F5F8FC] border border-slate-200 p-5 space-y-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B1F36]">
                {m.coverTitle}
              </p>
              <ul className="space-y-2.5">
                {m.coverItems.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle size={17} weight="fill" className="text-[#059669] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Alcance gobernado */}
            <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200/80 p-4 flex items-start gap-3">
              <ShieldCheck size={20} weight="fill" className="text-[#059669] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-[#0B1F36]">{m.scopeTitle}</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{m.scopeDesc}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={scrollToContacto}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold bg-[#0B1F36] text-white hover:bg-[#123254] transition-colors shadow-sm"
            >
              {m.cta}
              <ArrowRight size={16} weight="bold" className="text-[#14B8C4]" />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
