// features/landing/components/BrandTransitionVideo.jsx
// Transición editorial bilingüe compacta y sin bordes entre Confidencialidad y Activa tu compañía:
// funde el fondo blanco del MP4 mediante mix-blend-multiply + máscara radial suave y se reproduce
// automáticamente desde 0:00 cada vez que el usuario entra al viewport (con fallback estático reduced-motion).
import { useEffect, useRef, useState } from 'react'

export default function BrandTransitionVideo({ lang = 'es', t, edition = 'editorial' }) {
  const containerRef = useRef(null)
  const videoRef = useRef(null)
  const isVisibleRef = useRef(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  const bt = t?.brandTransition || {
    ariaLabel: 'ELVIA: Eleva tu valor, conecta tu presente con el futuro que quieres',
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
    const video = videoRef.current
    if (!video || reducedMotion) return

    if (isVisibleRef.current) {
      video.currentTime = 0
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
        const video = videoRef.current
        if (entry.isIntersecting) {
          const wasVisible = isVisibleRef.current
          isVisibleRef.current = true
          if (!wasVisible && video) {
            video.currentTime = 0
            video.play?.()?.catch?.(() => {})
          }
        } else {
          isVisibleRef.current = false
          video?.pause?.()
        }
      },
      { threshold: 0.35 },
    )

    observer.observe(target)
    return () => observer.disconnect()
  }, [reducedMotion])

  return (
    <section
      ref={containerRef}
      data-testid="brand-transition-video"
      aria-label={bt.ariaLabel}
      className={`relative py-5 sm:py-8 overflow-hidden ${sectionBg}`}
    >
      <div className="max-w-[420px] sm:max-w-[520px] mx-auto px-4 sm:px-6 flex flex-col items-center">
        {reducedMotion ? (
          <div className="py-4 flex flex-col items-center gap-3 text-center">
            <img
              src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
              alt="ELVIA"
              className="h-11 sm:h-12 w-auto object-contain"
            />
            <p className="text-xs sm:text-[13px] font-medium tracking-[0.11em] uppercase">
              <span className="text-[#007A7D] font-semibold">{t?.brandTagline?.accent || 'CONECTA'}</span>{' '}
              <span className="text-[#64748B]">{t?.brandTagline?.rest || 'TU PRESENTE CON EL FUTURO QUE QUIERES.'}</span>
            </p>
          </div>
        ) : (
          <video
            key={videoSrc}
            ref={videoRef}
            src={videoSrc}
            muted
            playsInline
            preload="metadata"
            aria-label={bt.ariaLabel}
            className="w-full h-auto block mix-blend-multiply select-none pointer-events-none"
            style={{
              maskImage: 'radial-gradient(ellipse 84% 82% at 50% 50%, #000 62%, transparent 100%)',
              WebkitMaskImage: 'radial-gradient(ellipse 84% 82% at 50% 50%, #000 62%, transparent 100%)',
            }}
          />
        )}
      </div>
    </section>
  )
}
