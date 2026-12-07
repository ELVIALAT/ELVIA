// features/landing/components/HeroSection.jsx
// Bloque 1 consolidado: Hero monumental centrado sobre azul marino institucional (#0B1F36),
// con tagline oficial, copy enfocado en ecosistema autogestionado con gestión de proyectos y agilidad,
// y diferenciación explícita Para la persona vs Para tu compañía.
export default function HeroSection({ t, edition = 'editorial', focus = 'hr_corporate', elevateValueBoxes = false }) {
  const activeFocusCopy = t.hero.focuses?.[focus] || {
    titleLead: t.hero.titleLead,
    titleAccent: t.hero.titleAccent,
    subtitle: t.hero.subtitle,
  }

  const tagline = t.brandTagline || {
    accent: 'CONECTA',
    rest: 'TU PRESENTE CON EL FUTURO QUE QUIERES.',
  }

  return (
    <section
      id="landing-hero"
      className={`relative overflow-hidden bg-[#0B1F36] ${
        edition === 'executive' ? 'border-b border-white/10' : ''
      }`}
    >
      {/* Fondo azul marino institucional mate (#0B1F36) */}
      <div
        aria-hidden="true"
        data-hero-navy-backdrop="true"
        className="absolute inset-0 bg-[#0B1F36] pointer-events-none"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-16 sm:pb-20 lg:pt-20 lg:pb-24">
        <div className="max-w-4xl mx-auto text-center space-y-5 sm:space-y-6">
          <p className="text-[13px] font-medium tracking-[0.11em] uppercase">
            <span className="text-[#5EEAD4] font-semibold">{tagline.accent}</span>{' '}
            <span className="text-white/75">{tagline.rest}</span>
          </p>

          <h1 className="text-[1.95rem] sm:text-[2.95rem] lg:text-[3.5rem] font-semibold tracking-[-0.035em] leading-[1.08] text-white">
            {`${activeFocusCopy.titleLead} ${activeFocusCopy.titleAccent}`}
          </h1>

          <p className="text-base sm:text-lg text-white/80 leading-[1.55] max-w-3xl mx-auto">
            {activeFocusCopy.subtitle}
          </p>

          {/* Separación explícita de valor: Para la persona vs Para tu compañía */}
          <div className="max-w-4xl mx-auto pt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
            {(t.hero.valuePillars || []).map((pillar) => (
              <div
                key={pillar.who}
                className={
                  elevateValueBoxes
                    ? 'rounded-2xl bg-white/[0.11] border border-[#5EEAD4]/40 border-l-[3px] border-l-[#5EEAD4] shadow-[0_14px_34px_-16px_rgba(0,180,184,0.32)] px-5 py-5'
                    : 'rounded-xl bg-white/[0.06] border border-white/14 px-5 py-4'
                }
              >
                <p className={elevateValueBoxes ? 'text-sm font-semibold text-[#5EEAD4]' : 'text-[13px] font-semibold text-[#5EEAD4]'}>
                  {pillar.who}
                </p>
                <p className={`leading-relaxed mt-1.5 ${elevateValueBoxes ? 'text-sm sm:text-[15px] text-white/95' : 'text-sm text-white/90'}`}>
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Franja sobria de alcance regional, multilingüe y flexibilidad */}
          {Array.isArray(t.hero.reachBadges) && t.hero.reachBadges.length > 0 && (
            <div
              data-testid="hero-reach-strip"
              className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-2 text-[13px] text-white/80"
            >
              {t.hero.reachBadges.map((badge, idx) => (
                <span key={idx} className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#5EEAD4]" />
                  <span>{badge}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
