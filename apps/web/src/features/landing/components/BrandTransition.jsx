// features/landing/components/BrandTransition.jsx
// Transición vectorial pura (SVG + framer-motion, nitidez 4K/Retina sin archivos de video)
// entre Confidencialidad y Activa tu compañía: Acto I (arco ELVIA + ELEVA TU VALOR) → Acto II
// (logotipo SVG oficial ELVIA + tagline CONECTA TU PRESENTE CON EL FUTURO QUE QUIERES.),
// activándose automáticamente cada vez que el usuario entra al viewport.
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

export default function BrandTransition({ lang = 'es', t, edition = 'editorial' }) {
  const containerRef = useRef(null)
  const timerRef = useRef(null)
  const isVisibleRef = useRef(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [stage, setStage] = useState(() =>
    typeof IntersectionObserver === 'undefined' ? 'act2' : 'idle',
  )
  const [cycleKey, setCycleKey] = useState(0)

  const bt = t?.brandTransition || {
    ariaLabel: 'Transición ELVIA: Eleva tu valor, conecta tu presente con el futuro que quieres',
    actOne: 'ELEVA TU VALOR',
  }
  const tagline = t?.brandTagline || {
    accent: 'CONECTA',
    rest: 'TU PRESENTE CON EL FUTURO QUE QUIERES.',
  }

  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive
    ? 'bg-gradient-to-b from-white via-white to-[#F4F8FB]'
    : 'bg-gradient-to-b from-white via-white to-[#FAF9F6]'

  const startSequence = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setCycleKey((k) => k + 1)
    setStage('act1')
    timerRef.current = setTimeout(() => {
      setStage('act2')
    }, 1450)
  }

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      const reduced = Boolean(mq.matches)
      setReducedMotion(reduced)
      if (reduced) {
        if (timerRef.current) clearTimeout(timerRef.current)
        setStage('act2')
      }
    }
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  useEffect(() => {
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      setStage('act2')
      return undefined
    }
    if (isVisibleRef.current) {
      startSequence()
    }
    return undefined
  }, [lang, reducedMotion])

  useEffect(() => {
    if (reducedMotion || typeof IntersectionObserver === 'undefined') return undefined
    const target = containerRef.current
    if (!target) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        if (entry.isIntersecting) {
          const wasVisible = isVisibleRef.current
          isVisibleRef.current = true
          if (!wasVisible) {
            startSequence()
          }
        } else {
          isVisibleRef.current = false
          if (timerRef.current) clearTimeout(timerRef.current)
        }
      },
      { threshold: 0.35 },
    )

    observer.observe(target)
    return () => {
      observer.disconnect()
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [reducedMotion])

  return (
    <section
      ref={containerRef}
      data-testid="brand-transition"
      aria-label={bt.ariaLabel}
      className={`relative py-10 sm:py-14 overflow-hidden ${sectionBg}`}
    >
      <div className="max-w-xl mx-auto px-4 sm:px-6 min-h-[140px] sm:min-h-[164px] flex flex-col items-center justify-center text-center">
        {reducedMotion ? (
          <div className="flex flex-col items-center gap-3">
            <img
              src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
              alt="ELVIA"
              className="h-12 sm:h-16 w-auto object-contain"
            />
            <p className="text-xs sm:text-sm font-medium tracking-[0.12em] uppercase">
              <span className="text-[#007A7D] font-semibold">{tagline.accent}</span>{' '}
              <span className="text-[#4A5B6D]">{tagline.rest}</span>
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {stage === 'act1' ? (
              <motion.div
                key={`act1-${cycleKey}-${lang}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center gap-2.5"
              >
                <svg
                  viewBox="0 0 320 40"
                  className="w-56 sm:w-72 h-auto overflow-visible"
                  fill="none"
                  aria-hidden="true"
                >
                  <motion.path
                    d="M 14 34 Q 160 4 306 34"
                    stroke="#00B4B8"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.4 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <motion.circle
                    cy="19"
                    r="3.2"
                    fill="#00B4B8"
                    initial={{ cx: 24, opacity: 0 }}
                    animate={{ cx: [24, 160, 296], cy: [32, 18, 32], opacity: [0, 1, 0] }}
                    transition={{ duration: 1.05, delay: 0.25, ease: 'easeInOut' }}
                  />
                </svg>

                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                  className="text-2xl sm:text-[2.15rem] font-bold tracking-[0.06em] text-[#0B1F36] leading-none uppercase"
                >
                  {bt.actOne}
                </motion.p>
              </motion.div>
            ) : stage === 'act2' ? (
              <motion.div
                key={`act2-${cycleKey}`}
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center gap-3"
              >
                <img
                  src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
                  alt="ELVIA"
                  className="h-12 sm:h-16 w-auto object-contain"
                />
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="text-xs sm:text-sm font-medium tracking-[0.12em] uppercase"
                >
                  <span className="text-[#007A7D] font-semibold">{tagline.accent}</span>{' '}
                  <span className="text-[#4A5B6D]">{tagline.rest}</span>
                </motion.p>
              </motion.div>
            ) : null}
          </AnimatePresence>
        )}
      </div>
    </section>
  )
}
