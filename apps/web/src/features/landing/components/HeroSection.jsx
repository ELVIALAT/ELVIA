// features/landing/components/HeroSection.jsx
// Hero ejecutivo SaaS B2B en Navy #0B1F36 + Cyan #14B8C4 + Emerald #059669
// con fotografía editorial humana y tarjetas flotantes de capacidades reales.
import { ArrowRight, CheckCircle, ShieldCheck, Sparkle, UsersThree } from '@phosphor-icons/react'

export default function HeroSection({ navigate, t }) {
  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="relative overflow-hidden bg-[#0B1F36] text-white">
      {/* Glow ambiental sutil en Cyan y Emerald */}
      <div
        className="pointer-events-none absolute -top-32 right-0 w-[520px] h-[520px] rounded-full opacity-20 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #14B8C4 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-40 -left-20 w-[440px] h-[440px] rounded-full opacity-15 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #059669 0%, transparent 70%)' }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Columna izquierda: Mensaje ejecutivo */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#14B8C4]/40 text-[#5eead4] text-xs font-semibold tracking-wide">
              <Sparkle size={14} weight="fill" className="text-[#14B8C4] shrink-0" />
              <span>{t.hero.eyebrow}</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-white">
              {t.hero.titleLine1}{' '}
              <span className="text-[#14B8C4]">{t.hero.titleHighlight}</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              {t.hero.subtitle}
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => scrollTo('contacto-comercial')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold bg-[#14B8C4] text-[#0B1F36] hover:bg-[#22d3ee] transition-all shadow-lg shadow-[#14B8C4]/25"
              >
                {t.hero.ctaPrimary}
                <ArrowRight size={16} weight="bold" />
              </button>

              <button
                type="button"
                onClick={() => scrollTo('solucion')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm font-semibold text-white bg-white/10 border border-white/20 hover:bg-white/15 transition-colors"
              >
                {t.hero.ctaSecondary}
              </button>

              <button
                type="button"
                onClick={() => navigate('/auth')}
                className="sm:hidden inline-flex items-center text-xs font-semibold text-slate-300 hover:text-white underline underline-offset-4 px-2 py-2"
              >
                {t.hero.ctaAccess}
              </button>
            </div>

            {/* Línea de confianza */}
            <div className="flex items-center gap-2 text-xs text-slate-300 pt-2">
              <ShieldCheck size={16} weight="fill" className="text-[#10b981] shrink-0" />
              <span>{t.hero.trustNote}</span>
            </div>
          </div>

          {/* Columna derecha: Fotografía editorial humana + tarjetas UI flotantes */}
          <div className="lg:col-span-6 relative">
            <div className="relative rounded-3xl overflow-hidden border border-white/15 shadow-2xl bg-slate-900">
              <img
                src="/media/hero-editorial.jpg"
                alt={t.hero.imageAlt}
                className="w-full h-[300px] sm:h-[400px] lg:h-[430px] object-cover object-center"
              />
              {/* Gradiente inferior sutil para legibilidad */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: 'linear-gradient(180deg, rgba(11,31,54,0.04) 45%, rgba(11,31,54,0.82) 100%)',
                }}
              />

              {/* Tarjetas de producto reales superpuestas en la base */}
              <div className="absolute inset-x-3 bottom-3 sm:inset-x-5 sm:bottom-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[#0B1F36]/85 backdrop-blur-md border border-white/15 px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    <CheckCircle size={13} weight="fill" className="text-[#10b981]" />
                    <span>{t.hero.floatingCard1Label}</span>
                  </div>
                  <p className="text-sm font-extrabold text-white mt-0.5">{t.hero.floatingCard1Value}</p>
                </div>

                <div className="rounded-2xl bg-[#0B1F36]/85 backdrop-blur-md border border-[#14B8C4]/40 px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#5eead4]">
                    <UsersThree size={13} weight="fill" className="text-[#14B8C4]" />
                    <span>{t.hero.floatingCard2Label}</span>
                  </div>
                  <p className="text-sm font-extrabold text-white mt-0.5">{t.hero.floatingCard2Value}</p>
                </div>

                <div className="rounded-2xl bg-[#0B1F36]/85 backdrop-blur-md border border-white/15 px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    <ShieldCheck size={13} weight="fill" className="text-[#10b981]" />
                    <span>{t.hero.floatingCard3Label}</span>
                  </div>
                  <p className="text-sm font-extrabold text-white mt-0.5">{t.hero.floatingCard3Value}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
