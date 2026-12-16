// features/landing-v3/components/HeroV3.jsx
// Hero institucional de /propuesta-v3 sobre #0B1F36 con borde inferior curvo (hasta 96px),
// ilustración vectorial piloto de Higgsfield, CTAs simétricos >= 48px y cápsula blanca de métricas.
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, CheckCircle } from '@phosphor-icons/react'
import {
  OrganicBlobBadge,
  PillHoverButton,
  DashedVerticalDivider,
} from './OrganicPrimitives'

export default function HeroV3({ copy, onNavigate }) {
  const prefersReduced = useReducedMotion()
  const h = copy.hero

  return (
    <section
      aria-label={h.eyebrow}
      className="relative bg-[#0B1F36] text-white overflow-hidden pt-10 sm:pt-14 lg:pt-16 pb-20 sm:pb-24 lg:pb-28"
    >
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Columna izquierda: copy ejecutivo + CTAs simétricos */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center px-3.5 py-1.5 rounded-full border border-white/15 bg-white/[0.04] text-xs font-medium tracking-[0.02em] text-[#EBF8F8] mb-5">
              {h.eyebrow}
            </div>

            <h1 className="text-[2rem] sm:text-5xl lg:text-[3.25rem] font-semibold tracking-[-0.03em] leading-[1.08] text-white">
              {h.title}
            </h1>

            <p className="mt-5 text-base sm:text-lg text-white/80 leading-relaxed max-w-xl">
              {h.subtitle}
            </p>

            {/* CTAs simétricos mobile-first (w-full en móvil, píldora >= 48px) */}
            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
              <PillHoverButton
                variant="primary"
                href="#contacto-comercial"
                onClick={(e) => {
                  e.preventDefault()
                  onNavigate('#contacto-comercial')
                }}
                className="w-full sm:w-auto"
              >
                <span>{h.ctaPrimary}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </PillHoverButton>

              <PillHoverButton
                variant="secondary"
                href="#programa-v3"
                onClick={(e) => {
                  e.preventDefault()
                  onNavigate('#programa-v3')
                }}
                className="w-full sm:w-auto"
              >
                <span>{h.ctaSecondary}</span>
              </PillHoverButton>
            </div>

            <ul className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-white/75">
              {h.badges.map((badge) => (
                <li key={badge} className="inline-flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-[#00B4B8] shrink-0" />
                  <span>{badge}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Columna derecha: ilustración editorial piloto generada en Higgsfield */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 relative flex items-center justify-center"
          >
            <div className="relative w-full max-w-[540px] mx-auto">
              <img
                src="/landing-v3/hero-editorial-v3.svg"
                alt={h.imageAlt || 'ELVIA'}
                className="w-full h-auto block select-none"
                loading="eager"
              />
              {/* Micro-acentos geométricos flotantes propios */}
              <span
                aria-hidden="true"
                className="hidden sm:block absolute top-6 right-8 w-5 h-5 rounded-full border border-white/40 pointer-events-none"
              />
              <span
                aria-hidden="true"
                className="hidden sm:block absolute bottom-8 left-6 w-2.5 h-2.5 rounded-full bg-[#00B4B8] pointer-events-none"
              />
            </div>
          </motion.div>
        </div>

        {/* Cápsula blanca inferior flotante con insignias orgánicas y divisores punteados */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 sm:mt-16 bg-white text-[#0B1F36] rounded-[32px] sm:rounded-[56px] shadow-[0_24px_60px_-20px_rgba(3,29,72,0.5)] px-6 py-8 sm:px-10 sm:py-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr_auto_1fr] gap-8 lg:gap-6 items-center">
            {h.metrics.map((m, idx) => (
              <div key={m.label} className="contents">
                <div className="flex flex-col items-center text-center px-2">
                  <OrganicBlobBadge tone="soft" size="lg" className="mb-3">
                    <span className="text-2xl sm:text-[1.85rem] font-bold tracking-[-0.02em] text-[#0B1F36] tabular-nums whitespace-nowrap">
                      {m.value}
                    </span>
                  </OrganicBlobBadge>
                  <h2 className="text-base sm:text-lg font-semibold text-[#0B1F36] tracking-[-0.015em]">
                    {m.label}
                  </h2>
                  <p className="mt-1 text-sm text-[#4A5B6D] max-w-[260px] leading-relaxed">
                    {m.detail}
                  </p>
                </div>
                {idx < h.metrics.length - 1 && <DashedVerticalDivider />}
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  )
}
