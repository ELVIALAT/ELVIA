// features/landing/components/BrandTransitionVideo.jsx
// Transición editorial bilingüe sin bordes entre Confidencialidad y Activa tu compañía:
// funde el fondo blanco del MP4 mediante mix-blend-multiply + máscara radial suave,
// reproduce una vez al entrar al viewport (IntersectionObserver) y ofrece fallback estático reduced-motion.
import { useEffect, useRef, useState } from 'react'
import { ArrowCounterClockwise } from '@phosphor-icons/react'

export default function BrandTransitionVideo({ lang = 'es', t, edition = 'editorial' }) {
  const containerRef = useRef(null)
  const videoRef = useRef(null)
  const hasPlayedRef = useRef(false)
  const isVisibleRef = useRef(false)
  const [ended, setEnded] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  const bt = t?.brandTransition || {
    ariaLabel: 'ELVIA: Eleva tu valor, conecta tu presente con el futuro que quieres',
    replayLabel: 'Repetir animación',
  }

  const videoSrc = lang === 'en' ? '/media/elvia-transition-en.mp4' : '/media/elvia-transition-es.mp4'
  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive
    ? 'bg-gradient-to-b from-white via-white to-[#F4F8FB]'
    : 'bg-gradient-to-b from-white via-white to-[#FAF9F6]'

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedMotion(Boolean(mq.matches))
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  useEffect(() => {
    setEnded(false)
    hasPlayedRef.current = false
    const video = videoRef.current
    if (!video || reducedMotion) return

    if (isVisibleRef.current) {
      video.currentTime = 0
      hasPlayedRef.current = true
      video.play?.()?.catch?.(() => {})
    }
  }, [videoSrc, reducedMotion])

  useEffect(() => {
    if (reducedMotion || typeof IntersectionObserver === 'undefined') return undefined
    const target = containerRef.current
    if (!target) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        isVisibleRef.current = entry.isIntersecting
        if (entry.isIntersecting && !hasPlayedRef.current && videoRef.current) {
          hasPlayedRef.current = true
          videoRef.current.play?.()?.catch?.(() => {})
        }
      },
      { threshold: 0.35 },
    )

    observer.observe(target)
    return () => observer.disconnect()
  }, [reducedMotion])

  const handleReplay = () => {
    const video = videoRef.current
    if (!video) return
    setEnded(false)
    hasPlayedRef.current = true
    video.currentTime = 0
    video.play?.()?.catch?.(() => {})
  }

  return (
    <section
      ref={containerRef}
      data-testid="brand-transition-video"
      aria-label={bt.ariaLabel}
      className={`relative py-8 sm:py-12 overflow-hidden ${sectionBg}`}
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 flex flex-col items-center">
        {reducedMotion ? (
          <div className="py-6 flex flex-col items-center gap-3 text-center">
            <img
              src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
              alt="ELVIA"
              className="h-12 sm:h-14 w-auto object-contain"
            />
            <p className="text-xs sm:text-[13px] font-medium tracking-[0.11em] uppercase">
              <span className="text-[#007A7D] font-semibold">{t?.brandTagline?.accent || 'CONECTA'}</span>{' '}
              <span className="text-[#64748B]">{t?.brandTagline?.rest || 'TU PRESENTE CON EL FUTURO QUE QUIERES.'}</span>
            </p>
          </div>
        ) : (
          <>
            <video
              key={videoSrc}
              ref={videoRef}
              src={videoSrc}
              muted
              playsInline
              preload="metadata"
              aria-label={bt.ariaLabel}
              onEnded={() => setEnded(true)}
              className="w-full h-auto block mix-blend-multiply select-none pointer-events-none"
              style={{
                maskImage: 'radial-gradient(ellipse 84% 82% at 50% 50%, #000 62%, transparent 100%)',
                WebkitMaskImage: 'radial-gradient(ellipse 84% 82% at 50% 50%, #000 62%, transparent 100%)',
              }}
            />

            {ended && (
              <button
                type="button"
                onClick={handleReplay}
                className="mt-2 min-h-[48px] px-4 rounded-full text-xs font-semibold text-[#4A5B6D] hover:text-[#0B1F36] hover:bg-white/80 transition-colors inline-flex items-center gap-1.5"
              >
                <ArrowCounterClockwise size={15} weight="duotone" />
                <span>{bt.replayLabel}</span>
              </button>
            )}
          </>
        )}
      </div>
    </section>
  )
}
