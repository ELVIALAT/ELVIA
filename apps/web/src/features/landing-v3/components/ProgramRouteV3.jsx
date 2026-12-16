// features/landing-v3/components/ProgramRouteV3.jsx
// Bloque 2 (#programa-v3): Ruta escalonada en 3 etapas sobre #F4F8FB,
// ilustración vectorial editorial de Higgsfield integrada sin bordes de caja + cápsula animada de cadencia.
import { motion, useReducedMotion } from 'framer-motion'
import { OrganicBlobBadge, DashedStepArrow } from './OrganicPrimitives'

function EditorialRoutePanel({ prefersReduced, chartEyebrow, chartCaption }) {
  const barTransitions = [0.2, 0.35, 0.5]

  return (
    <div className="relative max-w-[500px] mx-auto space-y-4">
      <div className="relative">
        <img
          src="/landing-v3/program-route-v3.svg"
          alt={chartCaption}
          className="w-full h-auto block select-none"
          loading="lazy"
        />
        <span
          aria-hidden="true"
          className="hidden sm:block absolute top-4 left-4 w-4 h-4 rounded-full border border-[#0B1F36]/30 pointer-events-none"
        />
        <span
          aria-hidden="true"
          className="hidden sm:block absolute bottom-6 right-5 w-2.5 h-2.5 rounded-full bg-[#00B4B8] pointer-events-none"
        />
      </div>

      {/* Cápsula animada compacta inspirada en las barras crecientes de Circle #program */}
      <div className="bg-white rounded-[28px] border border-[#0B1F36]/[0.08] px-6 py-4 shadow-[0_18px_40px_-24px_rgba(11,31,54,0.14)] flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#007A7D]">
            {chartEyebrow}
          </p>
          <p className="text-xs sm:text-sm font-medium text-[#0B1F36] mt-0.5 tabular-nums leading-snug">
            {chartCaption}
          </p>
        </div>

        <div className="flex items-end gap-2 h-12 px-1 shrink-0" aria-hidden="true">
          {[28, 40, 48].map((targetHeight, i) => (
            <motion.div
              key={targetHeight}
              initial={prefersReduced ? { height: targetHeight } : { height: 6 }}
              whileInView={{ height: targetHeight }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.65, delay: barTransitions[i], ease: [0.22, 1, 0.36, 1] }}
              className={`w-3.5 rounded-t-full ${
                i === 2 ? 'bg-[#0B1F36]' : i === 1 ? 'bg-[#00B4B8]' : 'bg-[#007A7D]/45'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

export default function ProgramRouteV3({ copy }) {
  const prefersReduced = useReducedMotion()
  const p = copy.programa

  return (
    <section
      id="programa-v3"
      className="relative bg-[#F4F8FB] text-[#0B1F36] pt-16 sm:pt-20 pb-20 sm:pb-28 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Columna izquierda: ilustración vectorial Higgsfield + cadencia animada */}
          <div className="lg:col-span-5 order-2 lg:order-1">
            <EditorialRoutePanel
              prefersReduced={prefersReduced}
              chartEyebrow={p.chartEyebrow}
              chartCaption={p.chartCaption}
            />
          </div>

          {/* Columna derecha: ruta escalonada con conectores punteados */}
          <div className="lg:col-span-7 order-1 lg:order-2">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#007A7D]">
              {p.eyebrow}
            </p>
            <h2 className="mt-2.5 text-3xl sm:text-[2.65rem] font-semibold tracking-[-0.03em] leading-[1.12] text-[#0B1F36]">
              {p.title}
            </h2>
            <p className="mt-3.5 text-base text-[#4A5B6D] leading-relaxed max-w-2xl">
              {p.subtitle}
            </p>

            <ol className="mt-10 space-y-3 max-w-2xl">
              {p.steps.map((step, idx) => {
                const isMiddle = idx === 1
                return (
                  <li key={step.num}>
                    <motion.div
                      initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.25 }}
                      transition={{ duration: 0.45, delay: idx * 0.08 }}
                      className={`flex items-start gap-4 sm:gap-5 ${isMiddle ? 'lg:ml-14' : ''}`}
                    >
                      <OrganicBlobBadge tone="accent" size="sm" className="mt-0.5">
                        <span className="text-sm font-bold text-white tabular-nums">
                          {step.num}
                        </span>
                      </OrganicBlobBadge>

                      <div>
                        <h3 className="text-lg sm:text-xl font-semibold text-[#0B1F36] tracking-[-0.015em]">
                          {step.title}
                        </h3>
                        <p className="mt-1 text-sm sm:text-base text-[#4A5B6D] leading-relaxed">
                          {step.desc}
                        </p>
                      </div>
                    </motion.div>

                    {idx < p.steps.length - 1 && (
                      <div
                        className={`hidden sm:flex my-1 ${
                          idx === 0 ? 'pl-10' : 'pl-24 lg:pl-36'
                        }`}
                      >
                        <DashedStepArrow flipped={idx === 1} withTip={idx === 1} />
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
