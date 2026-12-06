// features/landing/components/BrandTransition.jsx
// Transición cinematográfica bilingüe con videos Flow Full HD 1080p nativos (ES/EN):
// soporta modo tarjeta arquitectónica en el Split Hero ('hero-card') y modo banda luminosa ('section'),
// manteniendo renderizado hardware sin mix-blend-multiply ni maskImage y auto-replay al entrar al viewport.
import { useEffect, useRef, useState } from 'react'

export default function BrandTransition({ lang = 'es', t, edition = 'editorial', variant = 'section' }) {
  const containerRef = useRef(null)
  const videoRef = useRef(null)
  const isVisibleRef = useRef(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  const bt = t?.brandTransition || {
    ariaLabel: 'Transición ELVIA: Eleva tu valor, conecta tu presente con el futuro que quieres',
  }
  const tagline = t?.brandTagline || {
    accent: 'CONECTA',
    rest: 'TU PRESENTE CON EL FUTURO QUE QUIERES.',
  }

  const isHeroCard = variant === 'hero-card'
  const videoSrc = lang === 'en' ? '/media/elvia-transition-en.mp4?v=2' : '/media/elvia-transition-es.mp4?v=2'
  const isExecutive = edition === 'executive'
  const bottomFade = isExecutive ? 'to-[#F4F8FB]' : 'to-[#FAF9F6]'

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      setReducedMotion(Boolean(mq.matches))
    }
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  useEffect(() => {
    if (reducedMotion || typeof IntersectionObserver === 'undefined') return undefined
    const video = videoRef.current
    if (!video) return undefined

    if (isVisibleRef.current || isHeroCard) {
      video.currentTime = 0
      video.play?.()?.catch?.(() => {})
    }
    return undefined
  }, [videoSrc, reducedMotion, isHeroCard])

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

  const mediaFrame = reducedMotion ? (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center bg-white">
      <img
        src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
        alt="ELVIA"
        className="w-[58%] max-w-[330px] h-auto object-contain select-none"
      />
      <p className="text-xs sm:text-sm font-medium tracking-[0.06em] uppercase leading-snug">
        <span className="text-[#00B4B8] font-semibold">{tagline.accent}</span>{' '}
        <span className="text-[#0B1F36] font-medium">{tagline.rest}</span>
      </p>
    </div>
  ) : (
    <>
      <video
        key={videoSrc}
        ref={videoRef}
        src={videoSrc}
        autoPlay={isHeroCard}
        muted
        playsInline
        preload={isHeroCard ? 'auto' : 'metadata'}
        aria-label={bt.ariaLabel}
        className="absolute inset-0 w-full h-full object-contain bg-white select-none pointer-events-none"
      />
      {/* Difuminado externo hacia #FFFFFF sobre capa hermana para preservar nitidez nativa del video */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse 92% 90% at 50% 50%, transparent 74%, #FFFFFF 100%)',
        }}
      />
      <span className="sr-only">
        {tagline.accent} {tagline.rest}
      </span>
    </>
  )

  if (isHeroCard) {
    return (
      <div
        ref={containerRef}
        data-testid="brand-transition"
        aria-label={bt.ariaLabel}
        className="w-full max-w-[580px] lg:max-w-none mx-auto bg-white rounded-2xl border border-white/20 shadow-[0_28px_64px_-22px_rgba(0,0,0,0.48)] p-2.5 sm:p-3.5 overflow-hidden"
      >
        <div className="relative w-full aspect-video bg-white rounded-xl overflow-hidden">
          {mediaFrame}
        </div>
      </div>
    )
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
          {mediaFrame}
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
