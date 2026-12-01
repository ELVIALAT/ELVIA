// features/landing/components/ComparativaSection.jsx
// Sección 4: Tabla comparativa ejecutiva Outplacement Tradicional vs. ELVIA®.
import { CheckCircle, MinusCircle } from '@phosphor-icons/react'

export default function ComparativaSection({ t }) {
  const c = t.comparativa

  return (
    <section className="bg-white py-16 sm:py-22">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-12">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#0891B2]">
            {c.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B1F36] tracking-tight mt-2">
            {c.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            {c.subtitle}
          </p>
        </div>

        {/* Tabla limpia responsiva */}
        <div className="rounded-3xl border border-slate-200 overflow-hidden shadow-sm bg-white">
          <div className="hidden md:grid md:grid-cols-12 bg-[#0B1F36] text-white text-xs font-bold uppercase tracking-wider">
            <div className="col-span-3 px-6 py-4">{c.colCriterio}</div>
            <div className="col-span-4 px-6 py-4 text-slate-300">{c.colTradicional}</div>
            <div className="col-span-5 px-6 py-4 bg-[#0e2d4d] text-[#5eead4]">{c.colElvia}</div>
          </div>

          <div className="divide-y divide-slate-200/80">
            {c.rows.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-12 items-start md:items-center text-sm"
              >
                <div className="md:col-span-3 px-5 sm:px-6 pt-4 pb-1 md:py-4 font-bold text-[#0B1F36]">
                  {row.criterio}
                </div>
                <div className="md:col-span-4 px-5 sm:px-6 py-1.5 md:py-4 text-slate-500 flex items-start gap-2">
                  <MinusCircle size={16} className="text-slate-400 shrink-0 mt-0.5" />
                  <span>{row.tradicional}</span>
                </div>
                <div className="md:col-span-5 px-5 sm:px-6 pt-1.5 pb-4 md:py-4 bg-emerald-50/45 md:bg-teal-50/50 font-semibold text-[#0B1F36] flex items-start gap-2">
                  <CheckCircle size={17} weight="fill" className="text-[#059669] shrink-0 mt-0.5" />
                  <span>{row.elvia}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
