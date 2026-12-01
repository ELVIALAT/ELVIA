// features/landing/components/StatsStrip.jsx
// Franja de 4 métricas ejecutivas de impacto B2B en fondo #F5F8FC.

export default function StatsStrip({ t }) {
  return (
    <section className="bg-[#F5F8FC] border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {t.stats.map((stat, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs hover:border-[#14B8C4]/50 transition-colors"
            >
              <p className="text-2xl sm:text-3xl font-black tracking-tight text-[#0B1F36]">
                {stat.value}
              </p>
              <p className="text-sm font-bold text-[#0891B2] mt-1">{stat.label}</p>
              <p className="text-xs text-slate-600 leading-relaxed mt-1.5">{stat.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
