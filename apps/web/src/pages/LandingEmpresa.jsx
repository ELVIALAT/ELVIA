// LandingEmpresa — landing co-brandeada por tenant (B2B) bajo dirección de arte ELVIA v3
// Ruta: /empresas/:slug   y   /universidades/:slug
// Lee tenant desde TenantContext (auto-resolve por slug en URL)
import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  Quotes,
  ShieldCheck,
  WarningCircle,
} from '@phosphor-icons/react'
import {
  IconAutoconocimiento,
  IconBiblioteca,
  IconBienestar,
  IconCvHarvard,
  IconEntrevista,
  IconLinkedinPro,
  IconMetricas,
  IconPipeline,
  IconPrivacidad,
  IconSeguridadIA,
  IconVacantes,
} from '../components/icons/ElviaIcons'
import { OrganicBlobBadge } from '../features/landing-v3/components/OrganicPrimitives'
import { useTenant, DEFAULT_TENANT } from '../context/TenantContext'
import LanguageSwitch from '../components/common/LanguageSwitch'

function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return 0
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255)
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function readableOnLight(hex) {
  return luminance(hex) > 0.36 ? '#0B1F36' : '#FFFFFF'
}

export default function LandingEmpresa() {
  const { t } = useTranslation('navigation')
  const { slug } = useParams()
  const navigate = useNavigate()
  const { tenant, loading, isUniversity, isCorporate, showTenantLogo, showElviaLogo, elviaProminent, showProgramBadge, programBadgeText } = useTenant()

  // Tenant no encontrado o aún no resuelto
  const tenantResuelto = tenant?.slug === slug
  const noEncontrado = !loading && tenant?.id === null && slug

  useEffect(() => {
    if (tenantResuelto && tenant?.name) {
      document.title = t('landing.pageTitle', { name: tenant.name })
    }
    return () => { document.title = 'ELVIA' }
  }, [tenantResuelto, tenant, t])

  // ── Estados de carga ────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8FB]">
        <div className="w-10 h-10 border-2 border-[#0B1F36]/15 border-t-[#0B1F36] rounded-full animate-spin" />
      </div>
    )
  }

  if (noEncontrado) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8FB] px-6">
        <div className="w-full max-w-md bg-white rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] p-8 text-center">
          <WarningCircle size={56} weight="duotone" className="text-amber-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-[#0B1F36] mb-2">{t('landing.notFound.title')}</h1>
          <p className="text-sm text-[#4A5B6D] mb-6 leading-relaxed">
            {t('landing.notFound.descBefore')}
            <code className="px-2 py-0.5 bg-[#F4F8FB] rounded">{slug}</code>
            {t('landing.notFound.descAfter')}
          </p>
          <button
            onClick={() => navigate('/')}
            className="min-h-[48px] px-6 py-2.5 bg-[#0B1F36] text-white text-sm font-semibold rounded-full hover:bg-[#132C4A] transition-colors cursor-pointer"
          >
            {t('landing.notFound.cta')}
          </button>
        </div>
      </div>
    )
  }

  // ── Texto y branding ────────────────────────────────────────────────────
  const primary = tenant.primary_color || DEFAULT_TENANT.primary_color
  const accent = tenant.accent_color || DEFAULT_TENANT.accent_color
  const heroTitle = tenant.hero_title || t('landing.defaults.heroTitle')
  const heroSub = tenant.hero_subtitle || t('landing.defaults.heroSubtitle', { name: tenant.name })
  const sectorPath = isUniversity ? 'universidades' : 'empresas'

  // Garantizar contraste legible en Hero oscuro (#0B1F36) y botones sobre fondos claros
  const heroCtaBg = luminance(primary) > 0.14 ? primary : '#00B4B8'
  const heroCtaText = readableOnLight(heroCtaBg)
  const lightBtnText = readableOnLight(primary)
  const heroAccentColor = luminance(accent) > 0.18 ? accent : '#00B4B8'

  // ── Features dinámicas según el tenant ──────────────────────────────────
  const allFeatures = [
    { key: 'cv_optimizer', icon: IconCvHarvard, title: t('landing.featuresSection.items.cv_optimizer.title'), desc: t('landing.featuresSection.items.cv_optimizer.desc') },
    { key: 'cv_match', icon: IconVacantes, title: t('landing.featuresSection.items.cv_match.title'), desc: t('landing.featuresSection.items.cv_match.desc') },
    { key: 'jobs', icon: IconVacantes, title: t('landing.featuresSection.items.jobs.title'), desc: t('landing.featuresSection.items.jobs.desc') },
    { key: 'pipeline', icon: IconPipeline, title: t('landing.featuresSection.items.pipeline.title'), desc: t('landing.featuresSection.items.pipeline.desc') },
    { key: 'interview', icon: IconEntrevista, title: t('landing.featuresSection.items.interview.title'), desc: t('landing.featuresSection.items.interview.desc') },
    { key: 'linkedin', icon: IconLinkedinPro, title: t('landing.featuresSection.items.linkedin.title'), desc: t('landing.featuresSection.items.linkedin.desc') },
    { key: 'library', icon: IconBiblioteca, title: t('landing.featuresSection.items.library.title'), desc: t('landing.featuresSection.items.library.desc') },
    { key: 'wellbeing', icon: IconBienestar, title: t('landing.featuresSection.items.wellbeing.title'), desc: t('landing.featuresSection.items.wellbeing.desc') },
    { key: 'metrics', icon: IconMetricas, title: t('landing.featuresSection.items.metrics.title'), desc: t('landing.featuresSection.items.metrics.desc') },
  ]
  const enabled = tenant.enabled_features || {}
  const features = allFeatures.filter(f => enabled[f.key] !== false)

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#0B1F36] antialiased">

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* HEADER BLANCO CO-BRANDEADO (garantiza legibilidad de cualquier logo) */}
      {/* ════════════════════════════════════════════════════════════════ */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#0B1F36]/[0.08]">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-h-[48px]">
            {elviaProminent ? (
              <img
                src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
                alt="ELVIA"
                className="h-9 sm:h-10 object-contain"
              />
            ) : (
              <>
                {showTenantLogo && (
                  <img
                    src={tenant.logo_url}
                    alt={tenant.name}
                    className="h-10 sm:h-12 max-w-[200px] object-contain"
                  />
                )}
                {showElviaLogo && (
                  <>
                    <div className="h-6 w-px bg-[#0B1F36]/12" />
                    <div className="flex items-center gap-1.5 text-xs text-[#64748B] font-medium">
                      <span className="hidden sm:inline">{t('landing.header.operatedBy')}</span>
                      <img
                        src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
                        alt="ELVIA"
                        className="h-4 sm:h-5 object-contain opacity-85"
                      />
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitch variant="light" />
            <button
              type="button"
              onClick={() => navigate(`/${sectorPath}/${slug}/hr`)}
              className="hidden md:inline-flex items-center gap-1.5 min-h-[48px] px-3 rounded-full text-xs font-semibold text-[#4A5B6D] hover:text-[#0B1F36] hover:bg-[#F4F8FB] transition-colors cursor-pointer"
              title={t('landing.header.hrTitle')}
            >
              <ShieldCheck size={14} weight="duotone" />
              <span>{t('landing.header.hrAccess')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate(`/${sectorPath}/${slug}/login`)}
              className="hidden sm:inline-flex items-center min-h-[48px] px-4 rounded-full text-sm font-semibold text-[#0B1F36] border border-[#0B1F36]/15 hover:border-[#00B4B8] hover:bg-[#EBF8F8] transition-colors cursor-pointer"
            >
              {t('landing.header.signIn')}
            </button>
            <button
              type="button"
              onClick={() => navigate(`/${sectorPath}/${slug}/activar`)}
              className="inline-flex items-center justify-center min-h-[48px] text-sm font-semibold px-5 rounded-full shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
              style={{ background: primary, color: lightBtnText }}
            >
              {t('landing.header.activate')}
            </button>
          </div>
        </div>
      </header>

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* HERO INSTITUCIONAL #0B1F36                                        */}
      {/* ════════════════════════════════════════════════════════════════ */}
      <section className="relative bg-[#0B1F36] text-white overflow-hidden pt-12 sm:pt-16 lg:pt-20 pb-20 sm:pb-24 lg:pb-28">
        <span
          aria-hidden="true"
          className="hidden sm:block absolute top-8 right-10 w-5 h-5 rounded-full border border-white/25 pointer-events-none"
        />
        <span
          aria-hidden="true"
          className="hidden sm:block absolute bottom-14 left-8 w-2.5 h-2.5 rounded-full pointer-events-none"
          style={{ backgroundColor: heroAccentColor }}
        />

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-6 lg:px-10">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Texto */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-white/15 bg-white/[0.06] text-xs font-semibold tracking-[0.04em] uppercase mb-6 text-[#EBF8F8]">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: heroAccentColor }} />
                <span>{t('landing.hero.exclusiveBadge', { name: tenant.name })}</span>
              </div>

              <h1 className="text-[2rem] sm:text-5xl lg:text-[3.25rem] font-semibold leading-[1.08] tracking-[-0.03em] text-white mb-5">
                {heroTitle}
              </h1>

              <p className="text-base sm:text-lg text-white/80 leading-relaxed mb-8 max-w-2xl">
                {heroSub}
              </p>

              <div className="flex flex-col sm:flex-row gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate(`/${sectorPath}/${slug}/activar`)}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-full font-semibold text-sm shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
                  style={{ background: heroCtaBg, color: heroCtaText }}
                >
                  <span>{t('landing.hero.activate')}</span>
                  <ArrowRight size={16} weight="bold" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/${sectorPath}/${slug}/login`)}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-full bg-transparent border border-white/25 text-white font-semibold text-sm hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  {t('landing.hero.hasAccount')}
                </button>
              </div>

              {/* Confidencialidad badge */}
              <div className="mt-8 inline-flex items-start gap-3 rounded-[20px] bg-white/[0.06] border border-white/12 px-4 py-3 text-xs text-white/80 max-w-xl">
                <IconPrivacidad size={18} accent="#5EEAD4" className="text-white shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  <strong className="text-white font-semibold">{t('landing.hero.confidentialBold')}</strong>{' '}
                  {t('landing.hero.confidentialRest', { name: tenant.name })}
                </span>
              </div>
            </div>

            {/* Tarjeta Método ELVIA (blanca, limpia, sin orbes blur-3xl) */}
            <div className="lg:col-span-5">
              <div className="rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-20px_rgba(3,29,72,0.5)] bg-white text-[#0B1F36] p-7 sm:p-8 flex flex-col">
                <div className="mb-6">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EBF8F8] border border-[#00B4B8]/30 text-[10px] font-bold text-[#007A7D] uppercase tracking-[0.08em] mb-3">
                    {t('landing.methodCard.badge')}
                  </div>
                  <h2 className="text-2xl font-bold text-[#0B1F36] tracking-[-0.02em] leading-tight">
                    {t('landing.methodCard.title')}
                  </h2>
                  <p className="text-xs text-[#007A7D] font-semibold tracking-[0.06em] uppercase mt-1">
                    {t('landing.methodCard.subtitle')}
                  </p>
                  <p className="text-xs sm:text-[13px] text-[#4A5B6D] mt-3 leading-relaxed">
                    {t('landing.methodCard.descStart')}
                    <strong className="text-[#0B1F36] font-semibold">{t('landing.methodCard.descBold1')}</strong>
                    {t('landing.methodCard.descMid')}
                    <strong className="text-[#0B1F36] font-semibold">{t('landing.methodCard.descBold2')}</strong>
                    {t('landing.methodCard.descEnd')}
                  </p>
                </div>

                {/* Grilla 6 capacidades */}
                <div className="grid grid-cols-2 gap-3 mb-6">
                  {[
                    { title: t('landing.methodCard.capabilities.selfDiscoveryTitle'), desc: t('landing.methodCard.capabilities.selfDiscoveryDesc'), icon: IconAutoconocimiento },
                    { title: t('landing.methodCard.capabilities.strengthsTitle'), desc: t('landing.methodCard.capabilities.strengthsDesc'), icon: IconSeguridadIA },
                    { title: t('landing.methodCard.capabilities.valuePropTitle'), desc: t('landing.methodCard.capabilities.valuePropDesc'), icon: IconLinkedinPro },
                    { title: t('landing.methodCard.capabilities.toolsTitle'), desc: t('landing.methodCard.capabilities.toolsDesc'), icon: IconCvHarvard },
                    { title: t('landing.methodCard.capabilities.trackingTitle'), desc: t('landing.methodCard.capabilities.trackingDesc'), icon: IconMetricas },
                    { title: t('landing.methodCard.capabilities.peaceTitle'), desc: t('landing.methodCard.capabilities.peaceDesc'), icon: IconBienestar },
                  ].map((c, i) => {
                    const Icon = c.icon
                    return (
                      <div key={i} className="bg-[#F4F8FB] border border-[#0B1F36]/[0.06] rounded-[20px] p-3.5 flex flex-col items-center text-center">
                        <div className="w-9 h-9 rounded-[12px] bg-white border border-[#0B1F36]/[0.08] flex items-center justify-center mb-2 text-[#0B1F36]">
                          <Icon size={18} accent="#00B4B8" />
                        </div>
                        <h3 className="text-xs font-bold text-[#0B1F36] leading-tight mb-0.5">{c.title}</h3>
                        <p className="text-[11px] text-[#4A5B6D] font-medium leading-tight">{c.desc}</p>
                      </div>
                    )
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/${sectorPath}/${slug}/activar`)}
                  className="w-full flex items-center justify-center gap-2 min-h-[48px] py-3 px-6 rounded-full font-semibold text-sm shadow-sm hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
                  style={{ background: primary, color: lightBtnText }}
                >
                  <span>{t('landing.methodCard.cta')}</span>
                  <ArrowRight size={15} weight="bold" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* HOJA CURVA SUPERIOR (#F4F8FB): BIENVENIDA, MÓDULOS, PRIVACIDAD    */}
      {/* ════════════════════════════════════════════════════════════════ */}
      <div className="relative z-10 rounded-t-[44px] sm:rounded-t-[64px] -mt-8 bg-[#F4F8FB] overflow-hidden">

        {/* Mensaje de bienvenida del HR Director / Rector */}
        {tenant.welcome_message && (
          <section className="pt-12 sm:pt-16 px-5 sm:px-6 lg:px-10">
            <div className="max-w-4xl mx-auto rounded-[32px] bg-white border border-[#0B1F36]/[0.08] shadow-[0_18px_44px_-28px_rgba(11,31,54,0.12)] p-8 sm:p-10 text-center">
              <div className="flex justify-center mb-4">
                <OrganicBlobBadge tone="soft" size="md">
                  <Quotes size={22} weight="duotone" className="text-[#007A7D]" />
                </OrganicBlobBadge>
              </div>
              <p className="text-lg sm:text-xl text-[#0B1F36] leading-relaxed font-medium italic max-w-3xl mx-auto">
                {tenant.welcome_message}
              </p>
              <div className="mt-5 text-xs font-bold uppercase tracking-[0.08em] text-[#007A7D]">
                {isCorporate ? t('landing.welcomeMessage.corporate') : isUniversity ? t('landing.welcomeMessage.university') : t('landing.welcomeMessage.default')} · {tenant.name}
              </div>
            </div>
          </section>
        )}

        {/* Módulos habilitados */}
        <section className="py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10">
            <div className="max-w-2xl mb-10 sm:mb-12">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#007A7D] mb-2">
                {t('landing.featuresSection.eyebrow')}
              </p>
              <h2 className="text-3xl sm:text-[2.45rem] font-semibold text-[#0B1F36] tracking-[-0.03em] leading-[1.12] mb-3">
                {t('landing.featuresSection.heading', { count: features.length })}
              </h2>
              <p className="text-base text-[#4A5B6D] leading-relaxed">
                {t('landing.featuresSection.subheading')}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {features.map((f, i) => (
                <div
                  key={i}
                  className="group p-6 rounded-[28px] bg-white border border-[#0B1F36]/[0.08] hover:border-[#00B4B8]/50 shadow-[0_14px_34px_-26px_rgba(11,31,54,0.12)] transition-colors"
                >
                  <div className="w-11 h-11 rounded-[16px] bg-[#EBF8F8] border border-[#00B4B8]/25 flex items-center justify-center mb-4 text-[#0B1F36]">
                    <f.icon size={21} accent="#007A7D" />
                  </div>
                  <h3 className="text-base font-bold text-[#0B1F36] mb-1.5">{f.title}</h3>
                  <p className="text-sm text-[#4A5B6D] leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bloque de Confidencialidad en #0B1F36 */}
        <section className="px-5 sm:px-6 lg:px-10 pb-14 sm:pb-16">
          <div className="max-w-6xl mx-auto rounded-[36px] bg-[#0B1F36] text-white p-8 sm:p-12 shadow-[0_24px_60px_-24px_rgba(11,31,54,0.35)]">
            <div className="text-center mb-10 max-w-2xl mx-auto">
              <div className="w-14 h-14 rounded-[18px] bg-white/[0.08] border border-white/15 flex items-center justify-center mx-auto mb-4 text-white">
                <IconPrivacidad size={28} accent="#5EEAD4" />
              </div>
              <h2 className="text-3xl sm:text-[2.25rem] font-semibold text-white tracking-[-0.025em] mb-3" style={{ color: '#ffffff' }}>
                {t('landing.confidentiality.title')}
              </h2>
              <p className="text-sm sm:text-base text-white/80 leading-relaxed">
                {t('landing.confidentiality.subtitle', { name: tenant.name })}
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {[
                { icon: IconPrivacidad, title: t('landing.confidentiality.pillars.totalTitle'), desc: t('landing.confidentiality.pillars.totalDesc') },
                { icon: IconMetricas, title: t('landing.confidentiality.pillars.aggregatedTitle'), desc: t('landing.confidentiality.pillars.aggregatedDesc') },
                { icon: IconAutoconocimiento, title: t('landing.confidentiality.pillars.ownershipTitle'), desc: t('landing.confidentiality.pillars.ownershipDesc') },
              ].map((p, i) => (
                <div key={i} className="rounded-[24px] bg-white/[0.06] border border-white/12 p-6">
                  <div className="w-10 h-10 rounded-[14px] bg-[#00B4B8]/15 border border-[#00B4B8]/30 flex items-center justify-center mb-3 text-white">
                    <p.icon size={20} accent="#5EEAD4" />
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1.5" style={{ color: '#ffffff' }}>{p.title}</h3>
                  <p className="text-xs sm:text-[13px] text-white/75 leading-relaxed">{p.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Final */}
        <section className="px-5 sm:px-6 lg:px-10 pb-16 sm:pb-20">
          <div className="max-w-4xl mx-auto rounded-[36px] bg-white border border-[#0B1F36]/[0.08] shadow-[0_20px_50px_-28px_rgba(11,31,54,0.14)] p-8 sm:p-12 text-center">
            <h2 className="text-3xl sm:text-[2.35rem] font-semibold text-[#0B1F36] tracking-[-0.025em] leading-tight mb-4">
              {t('landing.finalCta.title')}
            </h2>
            <p className="text-base text-[#4A5B6D] mb-8 max-w-2xl mx-auto leading-relaxed">
              {t('landing.finalCta.subtitle', { name: tenant.name })}
            </p>
            <button
              type="button"
              onClick={() => navigate(`/${sectorPath}/${slug}/activar`)}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-8 py-3.5 rounded-full font-semibold text-sm shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
              style={{ background: primary, color: lightBtnText }}
            >
              <span>{t('landing.finalCta.button')}</span>
              <ArrowRight size={16} weight="bold" />
            </button>
          </div>
        </section>

        {/* Footer */}
        <footer className="bg-white border-t border-[#0B1F36]/[0.08] py-8">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-xs text-[#64748B]">
              {showProgramBadge && programBadgeText && <><span>{programBadgeText}</span><span>·</span></>}
              <span>{t('landing.footer.operatedBy')}</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-[#4A5B6D]">
              <a href="/privacidad" className="min-h-[48px] inline-flex items-center hover:text-[#0B1F36] transition-colors">
                {t('landing.footer.privacy')}
              </a>
              <a href="/cookies" className="min-h-[48px] inline-flex items-center hover:text-[#0B1F36] transition-colors">
                {t('landing.footer.cookies')}
              </a>
              <a href={`mailto:${tenant.support_email || 'soporte@elvia.lat'}`} className="min-h-[48px] inline-flex items-center font-semibold text-[#007A7D] hover:text-[#0B1F36] transition-colors">
                {tenant.support_email || 'soporte@elvia.lat'}
              </a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
