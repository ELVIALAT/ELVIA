// pages/LandingPropuestaV2.jsx
// Propuesta comparativa aislada en /propuesta-v2 (Dirección A: Editorial Humana & Luminosa).
// No modifica la landing actual (/) y configura <meta name="robots" content="noindex, nofollow">.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CaretDown,
  Check,
  List,
  X,
} from '@phosphor-icons/react'
import { landingApi } from '../features/landing/api'
import { ES as LANDING_ES } from '../features/landing/i18n/es'
import { EN as LANDING_EN } from '../features/landing/i18n/en'
import BrandTransition from '../features/landing/components/BrandTransition'
import SuiteHerramientasSection from '../features/landing/components/SuiteHerramientasSection'
import ElviaBridgeCanvas from '../features/landing-v2/ElviaBridgeCanvas'
import CommunityNetworkCanvas from '../features/landing-v2/CommunityNetworkCanvas'
import { V2_COPY } from '../features/landing-v2/copy'
import {
  IconAutoconocimiento,
  IconBienestar,
  IconCompania,
  IconEmprendimiento,
  IconFinanzas,
  IconPrivacidad,
  IconVacantes,
} from '../components/icons/ElviaIcons'

const PILLAR_ICONS = {
  autoconocimiento: IconAutoconocimiento,
  finanzas: IconFinanzas,
  bienestar: IconBienestar,
  ia: IconVacantes,
  rutas: IconEmprendimiento,
}

function sanitizeReferralCode(raw) {
  if (typeof raw !== 'string') return ''
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32)
}

function getStoredLang() {
  if (typeof window === 'undefined') return 'es'
  try {
    const saved = window.localStorage?.getItem('elvia_landing_lang')
    if (saved === 'en' || saved === 'es') return saved
  } catch {
    // noop
  }
  return typeof navigator !== 'undefined' && String(navigator.language || '').toLowerCase().startsWith('en')
    ? 'en'
    : 'es'
}

export default function LandingPropuestaV2() {
  const navigate = useNavigate()
  const location = useLocation()

  const [lang, setLangState] = useState(getStoredLang)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activePillarId, setActivePillarId] = useState('autoconocimiento')
  const [showSecuritySpecs, setShowSecuritySpecs] = useState(false)

  const setLang = useCallback((next) => {
    const clean = next === 'en' ? 'en' : 'es'
    setLangState(clean)
    try {
      window.localStorage?.setItem('elvia_landing_lang', clean)
    } catch {
      // noop
    }
  }, [])

  const t = V2_COPY[lang] || V2_COPY.es

  const v2OrbitT = useMemo(() => {
    const base = lang === 'en' ? LANDING_EN : LANDING_ES
    const centerLabel = lang === 'en' ? 'Person' : 'Persona'
    return {
      ...base,
      orbit: {
        ...base.orbit,
        hubShortLabel: centerLabel,
        hubMobileLabel: centerLabel,
        center: {
          ...base.orbit.center,
          shortLabel: centerLabel,
        },
      },
    }
  }, [lang])

  const initialReferralCode = useMemo(() => {
    const rawSearch = location?.search || (typeof window !== 'undefined' ? window.location.search : '')
    const params = new URLSearchParams(rawSearch || '')
    return sanitizeReferralCode(params.get('ref') || '')
  }, [location?.search])

  const [contactoForm, setContactoForm] = useState({
    tipo: 'Compañía',
    nombre: '',
    empresa: '',
    email: '',
    telefono: '',
    contratarProximos3Meses: '',
    personas: '',
    cuando: '',
    niveles: [],
    codigoReferido: initialReferralCode,
    mensaje: '',
  })
  const [contactoEnviando, setContactoEnviando] = useState(false)
  const [contactoEnviado, setContactoEnviado] = useState(false)
  const [contactoError, setContactoError] = useState('')

  useEffect(() => {
    document.title = t.seo.title
    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) metaDesc.setAttribute('content', t.seo.description)
  }, [t.seo.title, t.seo.description])

  useEffect(() => {
    let robotsMeta = document.querySelector('meta[name="robots"]')
    const existed = Boolean(robotsMeta)
    const previousContent = robotsMeta?.getAttribute('content') || ''
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta')
      robotsMeta.setAttribute('name', 'robots')
      document.head.appendChild(robotsMeta)
    }
    robotsMeta.setAttribute('content', 'noindex, nofollow')
    return () => {
      if (!existed) {
        robotsMeta.remove()
      } else if (previousContent) {
        robotsMeta.setAttribute('content', previousContent)
      } else {
        robotsMeta.removeAttribute('content')
      }
    }
  }, [])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  const scrollToSection = useCallback((id) => {
    setMenuOpen(false)
    document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }, [])

  const toggleNivel = (opt) => {
    setContactoForm((prev) => {
      const list = Array.isArray(prev.niveles) ? prev.niveles : []
      const exists = list.includes(opt)
      return {
        ...prev,
        niveles: exists ? list.filter((item) => item !== opt) : [...list, opt],
      }
    })
  }

  const enviarContactoComercial = async (e) => {
    e.preventDefault()
    setContactoError('')
    const c = t.contacto
    if (
      !contactoForm.nombre.trim() ||
      !contactoForm.empresa.trim() ||
      !contactoForm.email.trim() ||
      !contactoForm.telefono.trim()
    ) {
      setContactoError(c.errorRequired)
      return
    }
    const isCompany = contactoForm.tipo === 'Compañía'
    if (isCompany && !contactoForm.contratarProximos3Meses) {
      setContactoError(c.errorIntentRequired)
      return
    }
    if (
      isCompany &&
      contactoForm.contratarProximos3Meses === 'si' &&
      (!contactoForm.personas ||
        !contactoForm.cuando ||
        !Array.isArray(contactoForm.niveles) ||
        contactoForm.niveles.length === 0)
    ) {
      setContactoError(c.errorCompanyQualifying)
      return
    }

    setContactoEnviando(true)
    try {
      const detailLines = [`[Propuesta v2 · ${contactoForm.tipo} · Idioma: ${lang.toUpperCase()}]`]
      if (isCompany) {
        if (contactoForm.contratarProximos3Meses === 'no') {
          detailLines.push('Intención: Solo información (sin contratación en próximos 3 meses)')
        } else {
          detailLines.push('Intención: Interesado en contratar en próximos 3 meses')
          detailLines.push(`Personas en reestructura/salidas: ${contactoForm.personas}`)
          detailLines.push(`Cuándo: ${contactoForm.cuando}`)
          detailLines.push(`Nivel jerárquico: ${contactoForm.niveles.join(', ')}`)
        }
      }
      const cleanReferral = sanitizeReferralCode(contactoForm.codigoReferido || '')
      if (cleanReferral) detailLines.push(`Código de referido: ${cleanReferral}`)
      if (contactoForm.mensaje.trim()) detailLines.push(contactoForm.mensaje.trim())

      await landingApi.sendContactoComercial({
        nombre: contactoForm.nombre.trim(),
        empresa: contactoForm.empresa.trim(),
        email: contactoForm.email.trim(),
        telefono: contactoForm.telefono.trim(),
        mensaje: detailLines.join('\n'),
        referral_code: cleanReferral,
      })

      setContactoEnviado(true)
      setContactoForm((prev) => ({
        ...prev,
        nombre: '',
        empresa: '',
        email: '',
        telefono: '',
        contratarProximos3Meses: '',
        personas: '',
        cuando: '',
        niveles: [],
        codigoReferido: '',
        mensaje: '',
      }))
    } catch {
      setContactoError(c.errorSend)
    } finally {
      setContactoEnviando(false)
    }
  }

  const activePillar =
    t.pillars.items.find((item) => item.id === activePillarId) || t.pillars.items[0]
  const ActivePillarIcon = PILLAR_ICONS[activePillar.id] || IconAutoconocimiento
  const isUniversity = contactoForm.tipo === 'Universidad'

  const inputClass =
    'w-full min-h-[48px] rounded-xl bg-white border border-[#0E1726]/15 px-3.5 py-2.5 text-sm text-[#0E1726] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00A8AC]/30 focus:border-[#007A7D] transition-colors'

  const navItems = [
    { id: 'v2-metodo', label: t.nav.metodo },
    { id: 'v2-ecosistema', label: t.nav.ecosistema },
    { id: 'v2-diferenciales', label: t.nav.diferenciales },
    { id: 'v2-comunidad', label: t.nav.comunidad },
    { id: 'contacto-comercial', label: t.nav.contacto },
  ]

  return (
    <div
      data-testid="landing-propuesta-v2"
      className="min-h-screen bg-white text-[#0E1726] font-sans antialiased selection:bg-[#FBF5F2] selection:text-[#0E1726] overflow-x-clip"
    >
      {/* Backdrop móvil al tocar fuera del menú */}
      {menuOpen && (
        <div
          data-testid="v2-mobile-nav-backdrop"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-[#0E1726]/35 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* Header editorial limpio en blanco galería */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#0E1726]/[0.08] pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center py-1 shrink-0" aria-label="ELVIA">
            <img
              src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
              alt="ELVIA"
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Principal">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="min-h-[48px] px-3 inline-flex items-center whitespace-nowrap text-sm font-medium text-[#4A5B6D] hover:text-[#0E1726] transition-colors"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div
              className="inline-flex items-center rounded-full p-0.5 bg-[#F6F7F6] border border-[#0E1726]/10"
              role="group"
              aria-label="Language"
            >
              {['es', 'en'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={`min-h-[48px] min-w-[48px] px-3 rounded-full text-xs font-semibold tracking-wide transition-colors ${
                    lang === code
                      ? 'bg-[#0E1726] text-white'
                      : 'text-[#4A5B6D] hover:text-[#0E1726]'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigate('/acceso-empresas')}
              className="hidden md:inline-flex items-center gap-2 min-h-[48px] px-5 rounded-full text-xs font-semibold bg-[#0E1726] text-white hover:bg-[#19283F] transition-colors whitespace-nowrap"
            >
              <IconCompania size={15} accent="#00A8AC" />
              <span>{t.nav.accesoEmpresas}</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? t.nav.closeMenuLabel : t.nav.menuLabel}
              aria-expanded={menuOpen}
              className="lg:hidden inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl text-[#0E1726] hover:bg-[#F6F7F6] transition-colors"
            >
              {menuOpen ? <X size={22} /> : <List size={22} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="lg:hidden border-t border-[#0E1726]/[0.08] bg-white px-4 pt-3 pb-5 space-y-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="flex items-center w-full min-h-[48px] text-left px-3.5 rounded-xl text-sm font-medium text-[#0E1726] hover:bg-[#F6F7F6] transition-colors"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 mt-2 border-t border-[#0E1726]/[0.08] flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => { setMenuOpen(false); navigate('/acceso-empresas') }}
                className="w-full min-h-[48px] px-4 rounded-full text-sm font-semibold bg-[#0E1726] text-white inline-flex items-center justify-center gap-2"
              >
                <IconCompania size={16} accent="#00A8AC" />
                <span>{t.nav.accesoEmpresas}</span>
              </button>
              <button
                type="button"
                onClick={() => { setMenuOpen(false); navigate('/') }}
                className="w-full min-h-[48px] px-4 rounded-full text-sm font-semibold border border-[#0E1726]/15 text-[#0E1726] bg-white"
              >
                {t.nav.verActual}
              </button>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Bloque 1: Hero editorial continuo con animación propia Arco Puente ELVIA (cero botones extra ni fotos IA) */}
        <section id="v2-hero" className="bg-white pt-10 pb-12 sm:pt-16 sm:pb-16 lg:pt-20 lg:pb-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-12">
            <div className="max-w-4xl space-y-4 sm:space-y-5">
              <h1 className="text-[2.2rem] sm:text-5xl lg:text-[3.85rem] font-semibold text-[#0E1726] tracking-[-0.035em] leading-[1.06]">
                {t.hero.headline}
              </h1>
              <p className="max-w-[62ch] text-base sm:text-lg text-[#4A5B6D] leading-relaxed">
                {t.hero.subtitle}
              </p>
            </div>

            <ElviaBridgeCanvas t={t.hero.bridge} />
          </div>
        </section>

        {/* Bloque 2: Trayectoria real con divisores editoriales finos (cero cajas repetidas) */}
        <section id="v2-metodo" className="bg-[#F6F7F6] border-y border-[#0E1726]/[0.08] py-14 sm:py-20 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <h2 className="max-w-3xl text-2xl sm:text-[2.2rem] font-semibold text-[#0E1726] tracking-[-0.03em] leading-[1.15]">
              {t.trackRecord.heading}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#0E1726]/12">
              {t.trackRecord.metrics.map((metric, idx) => (
                <div
                  key={idx}
                  className="py-5 sm:py-2 sm:px-6 first:pt-0 first:sm:pl-0 last:pb-0 last:sm:pr-0 space-y-2"
                >
                  <p className="text-4xl sm:text-[2.85rem] font-semibold text-[#0E1726] tracking-[-0.035em] leading-none tabular-nums">
                    {metric.value}
                  </p>
                  <p className="text-sm text-[#4A5B6D] leading-snug max-w-[26ch]">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>

            <p className="text-xs sm:text-sm text-[#64748B] max-w-[70ch] leading-relaxed pt-2 border-t border-[#0E1726]/[0.08]">
              {t.trackRecord.footnote}
            </p>
          </div>
        </section>

        {/* Bloque 3: Rueda Orbital de Ecosistema centrada en "Persona" */}
        <div id="v2-ecosistema" className="scroll-mt-20">
          <SuiteHerramientasSection t={v2OrbitT} edition="editorial" />
        </div>

        {/* Bloque 4: Contraste interactivo asimétrico ("Más allá de un CV con IA") */}
        <section id="v2-diferenciales" className="bg-white py-14 sm:py-20 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-3">
              <h2 className="text-2xl sm:text-[2.35rem] font-semibold text-[#0E1726] tracking-[-0.035em] leading-[1.12]">
                {t.pillars.heading}
              </h2>
              <p className="text-sm sm:text-base text-[#4A5B6D] max-w-[60ch] leading-relaxed">
                {t.pillars.lead}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div
                role="tablist"
                aria-label={t.pillars.heading}
                className="lg:col-span-5 divide-y divide-[#0E1726]/10 border-y border-[#0E1726]/10"
              >
                {t.pillars.items.map((item) => {
                  const selected = item.id === activePillar.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActivePillarId(item.id)}
                      className={`w-full min-h-[48px] py-4 px-3 text-left flex items-center justify-between gap-4 transition-colors ${
                        selected
                          ? 'bg-[#FBF5F2] border-l-[3px] border-l-[#D96B43]'
                          : 'bg-white hover:bg-[#F6F7F6] border-l-[3px] border-l-transparent'
                      }`}
                    >
                      <div className="flex items-baseline gap-3 min-w-0">
                        <span className={`text-xs font-semibold tabular-nums ${selected ? 'text-[#D96B43]' : 'text-[#64748B]'}`}>
                          {item.num}
                        </span>
                        <span className="text-sm sm:text-base font-semibold text-[#0E1726] truncate">
                          {item.label}
                        </span>
                      </div>
                      <span className={`text-xs font-medium shrink-0 ${selected ? 'text-[#007A7D]' : 'text-[#64748B]'}`}>
                        {item.tag}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div
                role="tabpanel"
                aria-label={activePillar.label}
                className="lg:col-span-7 rounded-3xl bg-[#F6F7F6] border border-[#0E1726]/[0.08] p-6 sm:p-10 space-y-6"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-white border border-[#0E1726]/10 flex items-center justify-center text-[#0E1726]">
                    <ActivePillarIcon size={24} accent="#00A8AC" />
                  </div>
                  <span className="text-xs font-semibold text-[#D96B43] tabular-nums">
                    {`${activePillar.num} / 05 · ${activePillar.tag}`}
                  </span>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xl sm:text-2xl font-semibold text-[#0E1726] tracking-[-0.025em] leading-snug">
                    {activePillar.title}
                  </h3>
                  <p className="text-sm sm:text-base text-[#4A5B6D] leading-relaxed">
                    {activePillar.desc}
                  </p>
                </div>

                <ul className="space-y-3 pt-4 border-t border-[#0E1726]/[0.08]">
                  {activePillar.points.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm font-medium text-[#0E1726]">
                      <Check size={16} weight="bold" className="text-[#007A7D] shrink-0 mt-1" />
                      <span className="leading-relaxed">{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Bloque 5: Comunidad y Red de Aliados (Headhunters + TA + Reclutamiento) */}
        <section id="v2-comunidad" className="bg-[#0E1726] text-white py-14 sm:py-20 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-5">
                <h2 className="text-2xl sm:text-[2.4rem] font-semibold text-white tracking-[-0.03em] leading-[1.1]">
                  {t.community.heading}
                </h2>
                <p className="text-sm sm:text-base text-white/80 max-w-[55ch] leading-relaxed">
                  {t.community.lead}
                </p>
              </div>
              <div className="lg:col-span-6">
                <CommunityNetworkCanvas t={t.community.network} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 border-t border-white/12">
              {t.community.pillars.map((item) => (
                <div key={item.num} className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#D96B43] tabular-nums">
                    {item.num}
                  </p>
                  <h3 className="text-base sm:text-lg font-semibold text-white leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-white/75 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bloque 6: Marca empleadora, Indicador ELVIA y Confidencialidad */}
        <section className="bg-[#FBF5F2] border-b border-[#0E1726]/[0.08] py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-3">
              <h2 className="text-2xl sm:text-[2.25rem] font-semibold text-[#0E1726] tracking-[-0.03em] leading-[1.12]">
                {t.company.heading}
              </h2>
              <p className="text-sm sm:text-base text-[#4A5B6D] max-w-[60ch] leading-relaxed">
                {t.company.lead}
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 pb-8 border-b border-[#0E1726]/10">
              {t.company.kpis.map((kpi, idx) => (
                <div key={idx} className="space-y-1.5">
                  <p className="text-3xl sm:text-4xl font-semibold text-[#007A7D] tracking-[-0.03em] leading-none tabular-nums">
                    {kpi.value}
                  </p>
                  <p className="text-sm font-semibold text-[#0E1726] leading-snug">
                    {kpi.label}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {kpi.source}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
              <div className="rounded-3xl bg-white border border-[#0E1726]/10 p-6 sm:p-8 space-y-4">
                <h3 className="text-lg sm:text-xl font-semibold text-[#0E1726] leading-snug">
                  {t.company.indicadorTitle}
                </h3>
                <p className="text-sm text-[#4A5B6D] leading-relaxed">
                  {t.company.indicadorDesc}
                </p>
                <ul className="space-y-2 pt-2">
                  {t.company.indicadorPoints.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm font-medium text-[#0E1726]">
                      <Check size={15} weight="bold" className="text-[#D96B43] shrink-0 mt-1" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-3xl bg-white border border-[#0E1726]/10 p-6 sm:p-8 space-y-4">
                <div className="flex items-start gap-3">
                  <IconPrivacidad size={24} accent="#00A8AC" className="text-[#0E1726] shrink-0 mt-0.5" />
                  <h3 className="text-lg sm:text-xl font-semibold text-[#0E1726] leading-snug">
                    {t.company.privacyTitle}
                  </h3>
                </div>
                <p className="text-sm text-[#4A5B6D] leading-relaxed">
                  {t.company.privacyDesc}
                </p>
                <button
                  type="button"
                  onClick={() => setShowSecuritySpecs((s) => !s)}
                  aria-expanded={showSecuritySpecs}
                  className="min-h-[48px] px-4 rounded-xl bg-[#F6F7F6] border border-[#0E1726]/12 text-xs sm:text-sm font-semibold text-[#0E1726] hover:border-[#007A7D]/40 transition-colors inline-flex items-center gap-2"
                >
                  <span>
                    {showSecuritySpecs ? t.company.privacyToggleClose : t.company.privacyToggleOpen}
                  </span>
                  <CaretDown
                    size={14}
                    weight="bold"
                    className={`transition-transform ${showSecuritySpecs ? 'rotate-180' : ''}`}
                  />
                </button>
                {showSecuritySpecs && (
                  <ul className="space-y-2 pt-2 border-t border-[#0E1726]/[0.08]">
                    {t.company.privacySpecs.map((spec, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-[#4A5B6D]">
                        <Check size={14} weight="bold" className="text-[#007A7D] shrink-0 mt-1" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Bloque 7: Implementación sencilla en 3 pasos */}
        <section className="bg-[#F6F7F6] border-b border-[#0E1726]/[0.08] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <h2 className="text-xl sm:text-2xl font-semibold text-[#0E1726] tracking-[-0.025em]">
              {t.implementation.heading}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#0E1726]/12">
              {t.implementation.steps.map((step) => (
                <div
                  key={step.num}
                  className="py-4 md:py-0 md:px-6 first:pt-0 first:md:pl-0 last:pb-0 last:md:pr-0 space-y-1.5"
                >
                  <p className="text-xs font-semibold text-[#D96B43] tabular-nums">{step.num}</p>
                  <h3 className="text-base font-semibold text-[#0E1726]">{step.title}</h3>
                  <p className="text-sm text-[#4A5B6D] leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bloque 8: Formulario progresivo de 3 meses + Video Flow 1080p */}
        <section id="contacto-comercial" className="bg-white py-14 sm:py-20 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-3">
              <h2 className="text-2xl sm:text-[2.25rem] font-semibold text-[#0E1726] tracking-[-0.03em] leading-[1.12]">
                {t.contacto.heading}
              </h2>
              <p className="text-sm sm:text-base text-[#4A5B6D] max-w-[58ch] leading-relaxed">
                {t.contacto.lead}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-5 order-2 lg:order-1">
                <div className="rounded-3xl bg-[#F6F7F6] border border-[#0E1726]/10 p-5 sm:p-7">
                  <h3 className="text-lg font-semibold text-[#0E1726] mb-4">
                    {t.contacto.formTitle}
                  </h3>

                  {contactoEnviado ? (
                    <div className="py-6 text-center space-y-3">
                      <p className="text-base font-semibold text-[#0E1726]">
                        {t.contacto.successTitle}
                      </p>
                      <p className="text-sm text-[#4A5B6D]">
                        {t.contacto.successDesc}
                      </p>
                      <button
                        type="button"
                        onClick={() => setContactoEnviado(false)}
                        className="w-full min-h-[48px] px-5 rounded-full bg-white border border-[#0E1726]/15 text-sm font-semibold text-[#0E1726]"
                      >
                        {t.contacto.successAnother}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={enviarContactoComercial} className="space-y-4">
                      <div>
                        <p className="block text-xs font-semibold text-[#0E1726] mb-2">{t.contacto.tipoLabel}</p>
                        <div className="grid grid-cols-2 gap-2">
                          {t.contacto.tipos.map((tipo) => {
                            const active = contactoForm.tipo === tipo.value
                            return (
                              <button
                                key={tipo.value}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setContactoForm((f) => ({ ...f, tipo: tipo.value }))}
                                className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                                  active
                                    ? 'bg-[#0E1726] text-white border-[#0E1726]'
                                    : 'bg-white text-[#4A5B6D] border-[#0E1726]/15 hover:text-[#0E1726]'
                                }`}
                              >
                                {tipo.label}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {isUniversity && (
                        <div className="rounded-xl bg-white border border-[#00A8AC]/35 px-4 py-3 text-xs sm:text-sm text-[#0E1726] leading-relaxed">
                          {t.contacto.universityNotice}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label htmlFor="v2-nombre" className="block text-xs font-semibold text-[#0E1726] mb-1.5">
                            {t.contacto.nombreLabel}
                          </label>
                          <input
                            id="v2-nombre"
                            type="text"
                            required
                            value={contactoForm.nombre}
                            onChange={(e) => setContactoForm((f) => ({ ...f, nombre: e.target.value }))}
                            placeholder={t.contacto.nombrePlaceholder}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label htmlFor="v2-empresa" className="block text-xs font-semibold text-[#0E1726] mb-1.5">
                            {isUniversity ? t.contacto.universidadLabel : t.contacto.empresaLabel}
                          </label>
                          <input
                            id="v2-empresa"
                            type="text"
                            required
                            value={contactoForm.empresa}
                            onChange={(e) => setContactoForm((f) => ({ ...f, empresa: e.target.value }))}
                            placeholder={isUniversity ? t.contacto.universidadPlaceholder : t.contacto.empresaPlaceholder}
                            className={inputClass}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label htmlFor="v2-email" className="block text-xs font-semibold text-[#0E1726] mb-1.5">
                            {t.contacto.emailLabel}
                          </label>
                          <input
                            id="v2-email"
                            type="email"
                            required
                            value={contactoForm.email}
                            onChange={(e) => setContactoForm((f) => ({ ...f, email: e.target.value }))}
                            placeholder={t.contacto.emailPlaceholder}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label htmlFor="v2-telefono" className="block text-xs font-semibold text-[#0E1726] mb-1.5">
                            {t.contacto.telefonoLabel}
                          </label>
                          <input
                            id="v2-telefono"
                            type="tel"
                            required
                            value={contactoForm.telefono}
                            onChange={(e) => setContactoForm((f) => ({ ...f, telefono: e.target.value }))}
                            placeholder={t.contacto.telefonoPlaceholder}
                            className={inputClass}
                          />
                        </div>
                      </div>

                      {!isUniversity && (
                        <div className="space-y-4">
                          <div>
                            <p className="block text-xs font-semibold text-[#0E1726] mb-2">{t.contacto.intentLabel}</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {[
                                { value: 'si', label: t.contacto.intentYes },
                                { value: 'no', label: t.contacto.intentNo },
                              ].map((opt) => {
                                const active = contactoForm.contratarProximos3Meses === opt.value
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() =>
                                      setContactoForm((f) => ({
                                        ...f,
                                        contratarProximos3Meses: opt.value,
                                        ...(opt.value === 'no' ? { personas: '', cuando: '', niveles: [] } : {}),
                                      }))
                                    }
                                    className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                                      active
                                        ? 'bg-[#0E1726] text-white border-[#0E1726]'
                                        : 'bg-white text-[#4A5B6D] border-[#0E1726]/15 hover:text-[#0E1726]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                )
                              })}
                            </div>
                          </div>

                          {contactoForm.contratarProximos3Meses === 'no' && (
                            <div className="rounded-xl bg-white border border-[#00A8AC]/35 px-4 py-3 text-xs sm:text-sm text-[#0E1726]">
                              {t.contacto.intentInfoNote}
                            </div>
                          )}

                          {contactoForm.contratarProximos3Meses === 'si' && (
                            <>
                              <div>
                                <p className="block text-xs font-semibold text-[#0E1726] mb-2">{t.contacto.personasLabel}</p>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                  {t.contacto.personasOptions.map((opt) => {
                                    const active = contactoForm.personas === opt
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => setContactoForm((f) => ({ ...f, personas: opt }))}
                                        className={`min-h-[48px] px-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                                          active
                                            ? 'bg-[#0E1726] text-white border-[#0E1726]'
                                            : 'bg-white text-[#4A5B6D] border-[#0E1726]/15'
                                        }`}
                                      >
                                        {opt}
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>

                              <div>
                                <p className="block text-xs font-semibold text-[#0E1726] mb-2">{t.contacto.cuandoLabel}</p>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  {t.contacto.cuandoOptions.map((opt) => {
                                    const active = contactoForm.cuando === opt
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => setContactoForm((f) => ({ ...f, cuando: opt }))}
                                        className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                                          active
                                            ? 'bg-[#0E1726] text-white border-[#0E1726]'
                                            : 'bg-white text-[#4A5B6D] border-[#0E1726]/15'
                                        }`}
                                      >
                                        {opt}
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>

                              <div>
                                <div className="flex items-center justify-between gap-2 mb-2">
                                  <p className="text-xs font-semibold text-[#0E1726]">{t.contacto.nivelesLabel}</p>
                                  <span className="text-xs font-medium text-[#007A7D]">{t.contacto.nivelesHint}</span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                  {t.contacto.nivelesOptions.map((opt) => {
                                    const active = Array.isArray(contactoForm.niveles) && contactoForm.niveles.includes(opt)
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => toggleNivel(opt)}
                                        className={`min-h-[48px] px-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                                          active
                                            ? 'bg-[#0E1726] text-white border-[#0E1726]'
                                            : 'bg-white text-[#4A5B6D] border-[#0E1726]/15'
                                        }`}
                                      >
                                        {opt}
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label htmlFor="v2-referral" className="block text-xs font-semibold text-[#0E1726]">
                            {t.contacto.referralLabel}
                          </label>
                          {contactoForm.codigoReferido && (
                            <span className="text-xs font-medium text-[#007A7D]">
                              {t.contacto.referralAppliedBadge}
                            </span>
                          )}
                        </div>
                        <input
                          id="v2-referral"
                          type="text"
                          maxLength={32}
                          value={contactoForm.codigoReferido || ''}
                          onChange={(e) =>
                            setContactoForm((f) => ({ ...f, codigoReferido: e.target.value.toUpperCase() }))
                          }
                          placeholder={t.contacto.referralPlaceholder}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label htmlFor="v2-mensaje" className="block text-xs font-semibold text-[#0E1726] mb-1.5">
                          {t.contacto.mensajeLabel}
                        </label>
                        <textarea
                          id="v2-mensaje"
                          rows={2}
                          value={contactoForm.mensaje}
                          onChange={(e) => setContactoForm((f) => ({ ...f, mensaje: e.target.value }))}
                          placeholder={t.contacto.mensajePlaceholder}
                          className="w-full rounded-xl bg-white border border-[#0E1726]/15 px-3.5 py-2.5 text-sm text-[#0E1726] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00A8AC]/30 focus:border-[#007A7D] transition-colors resize-none"
                        />
                      </div>

                      {contactoError && (
                        <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                          {contactoError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={contactoEnviando}
                        className="w-full min-h-[48px] px-6 rounded-full text-sm font-semibold bg-[#0E1726] text-white hover:bg-[#19283F] transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
                      >
                        <span>{contactoEnviando ? t.contacto.submitting : t.contacto.submit}</span>
                        <ArrowRight size={16} weight="bold" />
                      </button>
                    </form>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 order-1 lg:order-2 flex items-center justify-center">
                <BrandTransition
                  variant="inline"
                  lang={lang}
                  t={{
                    brandTransition: {
                      ariaLabel: 'Transición ELVIA: Eleva tu valor, conecta tu presente con el futuro que quieres',
                      actOne: lang === 'en' ? 'ELEVATE YOUR VALUE' : 'ELEVA TU VALOR',
                    },
                    brandTagline: {
                      accent: lang === 'en' ? 'CONNECT' : 'CONECTA',
                      rest: lang === 'en'
                        ? 'YOUR PRESENT WITH THE FUTURE YOU WANT.'
                        : 'TU PRESENTE CON EL FUTURO QUE QUIERES.',
                    },
                  }}
                  edition="editorial"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#F6F7F6] border-t border-[#0E1726]/[0.08] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#64748B]">
          <p>{t.footer.note}</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/" className="font-semibold text-[#0E1726] hover:underline">
              {t.footer.backCurrent}
            </Link>
            <Link to="/privacidad" className="hover:text-[#0E1726]">
              {t.footer.privacidad}
            </Link>
            <Link to="/cookies" className="hover:text-[#0E1726]">
              {t.footer.cookies}
            </Link>
            <Link to="/acceso-empresas" className="hover:text-[#0E1726]">
              {t.footer.accesoEmpresas}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
