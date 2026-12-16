// features/landing-v3/components/PerspectivesV3.jsx
// Bloque 6 (#perspectivas-v3): Tres perspectivas reales de valor sobre #FFFFFF
// con retratos generados en Higgsfield Soul 2.0 dentro de <OrganicFrame />.
import { motion, useReducedMotion } from 'framer-motion'
import { OrganicFrame, DashedVerticalDivider } from './OrganicPrimitives'

export default function PerspectivesV3({ copy }) {
  const prefersReduced = useReducedMotion()
  const p = copy.perspectivas

  return (
    <section
      id="perspectivas-v3"
      className="relative bg-white text-[#0B1F36] pt-16 sm:pt-20 pb-20 sm:pb-28 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-12 sm:mb-16">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#007A7D]">
            {p.eyebrow}
          </p>
          <h2 className="mt-2.5 text-3xl sm:text-[2.65rem] font-semibold tracking-[-0.03em] leading-[1.12] text-[#0B1F36]">
            {p.title}
          </h2>
          <p className="mt-3 text-base text-[#4A5B6D] leading-relaxed">
            {p.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr_auto_1fr] gap-10 lg:gap-8 items-start">
          {p.items.map((item, idx) => (
            <div key={item.role} className="contents">
              <motion.article
                initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className="flex flex-col items-center text-center px-2 sm:px-4"
              >
                <OrganicFrame
                  src={item.image}
                  alt={item.role}
                  variant={item.variant}
                  className="mb-6"
                />

                <h3 className="text-lg sm:text-xl font-semibold text-[#0B1F36] tracking-[-0.015em]">
                  {item.role}
                </h3>
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.06em] text-[#007A7D]">
                  {item.focus}
                </p>
                <p className="mt-3.5 text-sm sm:text-base text-[#4A5B6D] leading-relaxed max-w-sm">
                  {item.quote}
                </p>
              </motion.article>

              {idx < p.items.length - 1 && (
                <DashedVerticalDivider className="mt-10 h-40" />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
