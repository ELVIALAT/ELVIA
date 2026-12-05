// features/landing/components/StatsStrip.jsx
// Franja luminosa de 4 indicadores clave en grilla 2x2 en móvil (tabular-nums + divisores hairline).

export default function StatsStrip({ t, edition = 'editorial' }) {
  const isExecutive = edition === 'executive'
  const surface = isExecutive ? 'bg-[#F4F8FB]' : 'bg-white'

  return (
    <section className={`${surface} border-y border-[#0B1F36]/[0.08]`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-8 gap-x-6 lg:gap-x-0 lg:divide-x lg:divide-[#0B1F36]/[0.08]">
          {t.stats.map((stat, idx) => (
            <div key={idx} className="lg:px-7 first:lg:pl-0 last:lg:pr-0">
              <p className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#0B1F36] tabular-nums">
                {stat.value}
              </p>
              <p className="text-xs sm:text-sm font-semibold text-[#007A7D] mt-1.5">
                {stat.label}
              </p>
              <p className="text-xs text-[#4A5B6D] leading-relaxed mt-1">
                {stat.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
