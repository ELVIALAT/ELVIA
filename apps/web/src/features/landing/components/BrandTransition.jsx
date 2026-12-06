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
  const restWithoutPeriod = String(tagline.rest || '').replace(/\.$/, '')
  const hasPeriod = String(tagline.rest || '').endsWith('.')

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
    if (!settled && e.currentTarget.currentTime >= 5.4) {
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
        <div
          className="relative w-full aspect-video bg-white"
          style={{ containerType: 'inline-size' }}
        >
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
              className="absolute inset-0 w-full h-full object-contain bg-white select-none pointer-events-none opacity-100"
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

          {/* Cierre vectorial oficial (SVG + tipografía Elms Sans) alineado 1:1 en escala y posición con el frame final del video */}
          <div
            className={`absolute inset-0 bg-white transition-opacity duration-1000 ease-in-out ${
              settled ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <img
              src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
              alt="ELVIA"
              className="absolute top-[20.8%] left-[51%] -translate-x-1/2 w-[61%] h-auto object-contain select-none"
            />
            <p
              className="absolute top-[68.2%] left-1/2 font-black tracking-[-0.015em] uppercase leading-none whitespace-nowrap select-none"
              style={{
                fontSize: '4.85cqw',
                transform: 'translateX(-50%) scaleX(0.57)',
                transformOrigin: 'center top',
              }}
            >
              <span className="text-[#00B4B8]">{tagline.accent}</span>{' '}
              <span className="text-[#0B1F36]">{restWithoutPeriod}</span>
              {hasPeriod && <span className="sr-only">.</span>}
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
