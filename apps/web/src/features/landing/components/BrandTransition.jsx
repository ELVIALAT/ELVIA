// features/landing/components/BrandTransition.jsx
// Transición híbrida bilingüe (video cinematográfico de Flow en movimiento + crossfade suave al logotipo SVG vectorial
// y tagline oficial al asentarse en ~4.1 s): cero bordes, nitidez 4K en reposo y auto-replay en cada entrada al viewport.
import { useEffect, useRef, useState } from 'react'

export default function BrandTransition({ lang = 'es', t, edition = 'editorial' }) {
  const containerRef = useRef(null)
  const videoRef = useRef(null)
  const isVisibleRef = useRef(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [settled, setSettled] = useState(() => typeof IntersectionObserver === 'undefined')

  const bt = t?.brandTransition || {
    ariaLabel: 'Transición ELVIA: Eleva tu valor, conecta tu presente con el futuro que quieres',
  }
  const tagline = t?.brandTagline || {
    accent: 'CONECTA',
    rest: 'TU PRESENTE CON EL FUTURO QUE QUIERES.',
  }

  const videoSrc = lang === 'en' ? '/media/elvia-transition-en.mp4' : '/media/elvia-transition-es.mp4'
  const isExecutive = edition === 'executive'
  const bottomFade = isExecutive ? 'to-[#F4F8FB]' : 'to-[#FAF9F6]'

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      const reduced = Boolean(mq.matches)
      setReducedMotion(reduced)
      if (reduced) setSettled(true)
    }
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  useEffect(() => {
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      setSettled(true)
      return undefined
    }
    const video = videoRef.current
    if (!video) return undefined

    setSettled(false)
    if (isVisibleRef.current) {
      video.currentTime = 0
      video.play?.()?.catch?.(() => {})
    }
    return undefined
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
            setSettled(false)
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

  const handleTimeUpdate = (e) => {
    if (!settled && e.currentTarget.currentTime >= 4.1) {
      setSettled(true)
    }
  }

  return (
    <section
      ref={containerRef}
      data-testid="brand-transition"
      aria-label={bt.ariaLabel}
      className="relative bg-white pt-5 pb-10 sm:pt-8 sm:pb-12 overflow-hidden"
    >
      <div className="max-w-[420px] sm:max-w-[680px] lg:max-w-[720px] w-full mx-auto px-4 sm:px-6">
        <div className="relative w-full aspect-video bg-white">
          {!reducedMotion && (
            <video
              key={videoSrc}
              ref={videoRef}
              src={videoSrc}
              muted
              playsInline
              preload="metadata"
              aria-label={bt.ariaLabel}
              onTimeUpdate={handleTimeUpdate}
              onEnded={() => setSettled(true)}
              className={`absolute inset-0 w-full h-full object-contain bg-white select-none pointer-events-none transition-opacity duration-500 ease-out ${
                settled ? 'opacity-0' : 'opacity-100'
              }`}
            />
          )}

          {/* Difuminado externo hacia #FFFFFF sobre una capa hermana para no forzar software-compositing sobre <video> */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: 'radial-gradient(ellipse 92% 90% at 50% 50%, transparent 74%, #FFFFFF 100%)',
            }}
          />

          {/* Cierre vectorial oficial (SVG + tipografía Elms Sans) con nitidez 4K al detenerse */}
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center gap-3 px-3 text-center transition-opacity duration-500 ease-out ${
              settled ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <img
              src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
              alt="ELVIA"
              className="w-[52%] max-w-[330px] h-auto object-contain"
            />
            <p className="text-xs sm:text-sm font-medium tracking-[0.11em] uppercase leading-snug">
              <span className="text-[#007A7D] font-semibold">{tagline.accent}</span>{' '}
              <span className="text-[#0B1F36] font-medium">{tagline.rest}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Transición suave hacia el fondo de la siguiente sección fuera del plano del video */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-b from-white ${bottomFade}`}
      />
    </section>
  )
}
