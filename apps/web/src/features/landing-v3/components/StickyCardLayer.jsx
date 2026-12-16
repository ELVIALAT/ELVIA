// features/landing-v3/components/StickyCardLayer.jsx
// Motor de tarjetas apiladas con sobreposición al hacer scroll en escritorio (lg+):
// Cada capa se fija dinámicamente (top = min(0, viewportHeight - cardHeight)) para que
// nunca recorte contenido alto, mientras la siguiente tarjeta curva se desliza por encima.
import { useEffect, useRef, useState } from 'react'

export default function StickyCardLayer({
  children,
  zIndex = 10,
  roundedTop = true,
  sticky = true,
  depthBlur = true,
  bgClass = 'bg-white',
  className = '',
}) {
  const ref = useRef(null)
  const contentRef = useRef(null)
  const veilRef = useRef(null)
  const [stickyStyle, setStickyStyle] = useState({})
  const isDarkSurface =
    bgClass.includes('#0B1F36') || bgClass.includes('#031D48') || bgClass.includes('bg-slate-9')

  useEffect(() => {
    if (!sticky || typeof window === 'undefined') {
      setStickyStyle({})
      return undefined
    }

    const updatePosition = () => {
      const el = ref.current
      if (!el || window.innerWidth < 1024) {
        setStickyStyle({})
        return
      }
      const vh = window.innerHeight || 900
      const cardHeight = el.offsetHeight || vh
      const top = Math.min(0, Math.round(vh - cardHeight))
      setStickyStyle({
        position: 'sticky',
        top: `${top}px`,
      })
    }

    updatePosition()

    let ro = null
    if (typeof ResizeObserver !== 'undefined' && ref.current) {
      ro = new ResizeObserver(updatePosition)
      ro.observe(ref.current)
    }

    window.addEventListener('resize', updatePosition, { passive: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', updatePosition)
    }
  }, [sticky])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const el = ref.current
    const contentEl = contentRef.current
    const veilEl = veilRef.current
    if (!el || !contentEl || !veilEl) return undefined

    const resetStyles = () => {
      contentEl.style.filter = ''
      contentEl.style.transform = ''
      contentEl.style.transformOrigin = ''
      contentEl.style.opacity = ''
      contentEl.style.willChange = ''
      veilEl.style.opacity = '0'
    }

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!depthBlur || prefersReducedMotion) {
      resetStyles()
      return undefined
    }

    let nextCard = el.nextElementSibling
    while (nextCard && !nextCard.hasAttribute('data-sticky-deck-card')) {
      nextCard = nextCard.nextElementSibling
    }

    if (!nextCard) {
      resetStyles()
      return undefined
    }

    const updateDepth = () => {
      if (window.innerWidth < 1024) {
        resetStyles()
        return
      }

      const vh = window.innerHeight || 900
      const coveredPx = vh - nextCard.getBoundingClientRect().top
      const startPx = sticky ? 64 : 120
      const rangePx = Math.max(240, vh * 0.72)
      const raw = (coveredPx - startPx) / rangePx
      const progress = Math.max(0, Math.min(1, raw))
      const eased = progress * progress * (3 - 2 * progress)

      if (eased <= 0.002) {
        resetStyles()
        return
      }

      contentEl.style.willChange = sticky ? 'filter, opacity, transform' : 'filter, opacity'
      contentEl.style.filter = `blur(${(eased * 6).toFixed(2)}px)`
      contentEl.style.opacity = (1 - eased * 0.26).toFixed(3)

      if (sticky) {
        contentEl.style.transform = `scale(${(1 - eased * 0.025).toFixed(4)})`
        contentEl.style.transformOrigin = '50% 35%'
      } else {
        contentEl.style.transform = ''
        contentEl.style.transformOrigin = ''
      }

      veilEl.style.opacity = (eased * (isDarkSurface ? 0.22 : 0.12)).toFixed(3)
    }

    let rafId = 0
    const scheduleUpdate = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        updateDepth()
      })
    }

    updateDepth()
    window.addEventListener('scroll', scheduleUpdate, { passive: true })
    window.addEventListener('resize', scheduleUpdate, { passive: true })

    return () => {
      window.removeEventListener('scroll', scheduleUpdate)
      window.removeEventListener('resize', scheduleUpdate)
      if (rafId) {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [depthBlur, isDarkSurface, sticky])

  const topFrameClass = roundedTop
    ? 'rounded-t-[44px] sm:rounded-t-[72px] lg:rounded-t-[96px] -mt-8 lg:-mt-12 shadow-[0_-24px_60px_-20px_rgba(3,29,72,0.24)]'
    : ''

  return (
    <div
      ref={ref}
      data-sticky-deck-card="true"
      style={{ zIndex, ...stickyStyle }}
      className={`relative overflow-hidden ${bgClass} ${topFrameClass} ${className}`}
    >
      <div ref={contentRef} className="transition-[filter] duration-75 ease-out">
        {children}
      </div>
      <div
        ref={veilRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-30 ${isDarkSurface ? 'bg-[#040D1A]' : 'bg-[#0B1F36]'}`}
        style={{ opacity: 0 }}
      />
    </div>
  )
}
