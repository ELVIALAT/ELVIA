// features/landing/components/MentorExpertoSection.jsx
// El factor humano: fotografía editorial limpia sin etiquetas superpuestas ni degradados oscuros sobre el retrato.
import { CheckCircle, ShieldCheck, ArrowRight } from '@phosphor-icons/react'

export default function MentorExpertoSection({ t, edition = 'editorial' }) {
  const m = t.mentorExperto
  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-white' : 'bg-[#FAF9F6]'
  const btnRadius = isExecutive ? 'rounded-xl' : 'rounded-full'

  const scrollToContacto = () => {
    document.getElementById('contacto-comercial')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section id="mentor-experto" className={`${sectionBg} py-14 sm:py-20 scroll-mt-20`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Columna izquierda: única fotografía editorial humana, limpia y sin overlays */}
          <div className="lg:col-span-6 space-y-4">
            <figure className="rounded-2xl overflow-hidden border border-[#0B1F36]/10 bg-white">
              <img
                src="/media/mentor-editorial.jpg"
                alt={m.imageAlt}
                className="w-full aspect-[4/3] object-cover object-center block"
              />
            </figure>

            {/* Metadatos situados con calma debajo de la imagen */}
            <div className="flex flex-wrap items-center gap-2">
              {m.badges.map((badge, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-[#0B1F36]/10 text-[#0B1F36]"
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>

          {/* Columna derecha: propuesta de valor + alcance gobernado */}
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs sm:text-[13px] font-semibold text-[#007A7D]">
              {m.eyebrow}
            </p>
            <h2 className="text-2xl sm:text-4xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-[1.16]">
              {m.title}
            </h2>
            <p className="text-sm sm:text-base text-[#4A5B6D] leading-relaxed">
              {m.subtitle}
            </p>

            <div className="pt-2 border-t border-[#0B1F36]/[0.08] space-y-3">
              <p className="text-xs font-semibold text-[#0B1F36]">
                {m.coverTitle}
              </p>
              <ul className="space-y-2.5">
                {m.coverItems.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#4A5B6D]">
                    <CheckCircle size={17} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-white border border-[#0B1F36]/10 p-4 flex items-start gap-3">
              <ShieldCheck size={19} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-[#0B1F36]">{m.scopeTitle}</p>
                <p className="text-xs text-[#4A5B6D] mt-1 leading-relaxed">{m.scopeDesc}</p>
              </div>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={scrollToContacto}
                className={`w-full sm:w-auto min-h-[48px] px-6 ${btnRadius} text-sm font-semibold bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors inline-flex items-center justify-center gap-2`}
              >
                {m.cta}
                <ArrowRight size={16} weight="bold" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
