// features/landing/components/ComparativaSection.jsx
// Comparativa editorial: tarjetas verticales limpias en móvil (< md) y tabla de 3 columnas con hairlines en md+.
import { CheckCircle, Minus } from '@phosphor-icons/react'

export default function ComparativaSection({ t, edition = 'editorial' }) {
  const c = t.comparativa
  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-white' : 'bg-[#FAF9F6]'

  return (
    <section className={`${sectionBg} py-14 sm:py-20`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-10 sm:mb-12">
          <p className="text-xs sm:text-[13px] font-semibold text-[#007A7D]">
            {c.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-4xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-[1.16] mt-2">
            {c.title}
          </h2>
          <p className="text-sm sm:text-base text-[#4A5B6D] mt-3 leading-relaxed">
            {c.subtitle}
          </p>
        </div>

        {/* Móvil (< md): tarjetas apiladas por criterio, cero compresión horizontal */}
        <div className="grid grid-cols-1 gap-3.5 md:hidden">
          {c.rows.map((row, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-white border border-[#0B1F36]/10 p-4 space-y-3"
            >
              <p className="text-sm font-semibold text-[#0B1F36] pb-2 border-b border-[#0B1F36]/[0.08]">
                {row.criterio}
              </p>
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5 text-xs text-[#64748B]">
                  <Minus size={14} weight="regular" className="text-[#64748B] shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-[11px] font-medium text-[#64748B]">{c.colTradicional}</span>
                    <span className="leading-relaxed">{row.tradicional}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 text-xs text-[#0B1F36] pt-2 border-t border-[#0B1F36]/[0.06]">
                  <CheckCircle size={16} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-[11px] font-semibold text-[#007A7D]">{c.colElvia}</span>
                    <span className="font-medium leading-relaxed">{row.elvia}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Escritorio (md+): tabla editorial de 3 columnas con bordes hairline */}
        <div className="hidden md:block rounded-2xl border border-[#0B1F36]/10 overflow-hidden bg-white">
          <div className="grid grid-cols-12 border-b border-[#0B1F36]/10 bg-[#F4F8FB] text-xs font-semibold text-[#4A5B6D]">
            <div className="col-span-3 px-6 py-4 text-[#0B1F36]">{c.colCriterio}</div>
            <div className="col-span-4 px-6 py-4 border-l border-[#0B1F36]/[0.08]">{c.colTradicional}</div>
            <div className="col-span-5 px-6 py-4 border-l border-[#0B1F36]/[0.08] text-[#007A7D] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#00B4B8]" aria-hidden="true" />
              <span>{c.colElvia}</span>
            </div>
          </div>

          <div className="divide-y divide-[#0B1F36]/[0.08]">
            {c.rows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 items-center text-sm">
                <div className="col-span-3 px-6 py-4 font-semibold text-[#0B1F36]">
                  {row.criterio}
                </div>
                <div className="col-span-4 px-6 py-4 border-l border-[#0B1F36]/[0.08] text-[#64748B] flex items-start gap-2.5">
                  <Minus size={15} weight="regular" className="text-[#64748B] shrink-0 mt-1" />
                  <span className="leading-relaxed">{row.tradicional}</span>
                </div>
                <div className="col-span-5 px-6 py-4 border-l border-[#0B1F36]/[0.08] bg-[#FAF9F6]/70 font-medium text-[#0B1F36] flex items-start gap-2.5">
                  <CheckCircle size={17} weight="regular" className="text-[#007A7D] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{row.elvia}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
