// pages/LandingPropuestaV2.jsx
// Landing 2 (/propuesta-v2): Evolución con poda quirúrgica de texto sobre la identidad visual oficial ELVIA
// (#0B1F36 / #FAF9F6 / #007A7D / #00B4B8), manteniendo '/' intacto para comparación directa y noindex.
// Incluye el recorrido de 3 diferenciales visibles (PlataformaDiferencialesPreview) y acceso al Blog Corporativo (/blog).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, BookOpen, List, X } from '@phosphor-icons/react'
import { landingApi } from '../features/landing/api'
import HeroSection from '../features/landing/components/HeroSection'
import ExperienciaComprobadaSection from '../features/landing/components/ExperienciaComprobadaSection'
import SuiteHerramientasSection from '../features/landing/components/SuiteHerramientasSection'
import ValorConsolidadoSection from '../features/landing/components/ValorConsolidadoSection'
import SeguridadSection from '../features/landing/components/SeguridadSection'
import ContactoComercial from '../features/landing/components/ContactoComercial'
import PlataformaDiferencialesPreview from '../features/landing-v2/PlataformaDiferencialesPreview'
import { V2_COPY, buildLanding2PrunedT } from '../features/landing-v2/copy'
import { BLOG_ARTICLES } from '../features/blog/articles'
import { IconCompania } from '../components/icons/ElviaIcons'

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
  const [valorTab, setValorTab] = useState('metodo')

  const setLang = useCallback((next) => {
    const clean = next === 'en' ? 'en' : 'es'
    setLangState(clean)
    try {
      window.localStorage?.setItem('elvia_landing_lang', clean)
    } catch {
      // noop
    }
  }, [])

  const v2 = V2_COPY[lang] || V2_COPY.es
  const prunedT = useMemo(() => buildLanding2PrunedT(lang), [lang])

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
    document.title = v2.seo.title
    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) metaDesc.setAttribute('content', v2.seo.description)
  }, [v2.seo.title, v2.seo.description])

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

  const handleNavAction = useCallback(
    (item) => {
      setMenuOpen(false)
      if (item.to) {
        navigate(item.to)
        return
      }
      if (item.valorTab) {
        setValorTab(item.valorTab)
      }
      document.getElementById(item.id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    },
    [navigate]
  )

  const enviarContactoComercial = async (e) => {
    e.preventDefault()
    setContactoError('')
    const c = prunedT.contacto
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
      const detailLines = [`[Landing 2 · ${contactoForm.tipo} · Idioma: ${lang.toUpperCase()}]`]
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

  const navItems = [
    { id: 'solucion', label: v2.nav.solucion },
    { id: 'v2-plataforma-preview', label: v2.nav.plataforma },
    { id: 'valor-elvia', label: v2.nav.marca, valorTab: 'instituciones' },
    { id: 'valor-elvia', label: v2.nav.comunidad, valorTab: 'comunidad' },
    { to: '/blog', label: v2.nav.blog },
    { id: 'seguridad', label: v2.nav.seguridad },
  ]

  return (
    <div
      data-testid="landing-propuesta-v2"
      data-landing-edition="editorial"
      data-landing-focus="hr_corporate"
      className="min-h-screen bg-[#FAF9F6] text-[#0B1F36] font-sans antialiased selection:bg-[#EBF8F8] selection:text-[#0B1F36] relative overflow-x-clip"
    >
      {menuOpen && (
        <div
          data-testid="v2-mobile-nav-backdrop"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-[#0B1F36]/45 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* Header oficial ELVIA sobre azul marino */}
      <header className="sticky top-0 z-50 bg-[#0B1F36] border-b border-transparent pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          <Link to="/propuesta-v2" className="flex items-center py-1 shrink-0" aria-label="ELVIA">
            <img
              src="/LOGOS/ELVIA_logo_dark_bg.svg"
              alt="ELVIA"
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Principal">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavAction(item)}
                className="min-h-[48px] px-2.5 inline-flex items-center whitespace-nowrap text-xs xl:text-sm font-medium text-white/80 hover:text-white transition-colors"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div
              className="inline-flex items-center rounded-full p-0.5 bg-white/10 border border-white/15"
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
                      ? 'bg-white text-[#0B1F36]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigate('/acceso-empresas')}
              className="hidden md:inline-flex items-center gap-2 min-h-[48px] px-4 rounded-full text-xs font-semibold bg-white text-[#0B1F36] hover:bg-[#F4F8FB] transition-colors whitespace-nowrap"
            >
              <IconCompania size={15} accent="#007A7D" />
              <span>{v2.nav.accesoEmpresas}</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? v2.nav.closeMenuLabel : v2.nav.menuLabel}
              aria-expanded={menuOpen}
              className="lg:hidden inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl text-white hover:bg-white/10 transition-colors"
            >
              {menuOpen ? <X size={22} /> : <List size={22} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="lg:hidden border-t border-white/10 bg-[#0B1F36] px-4 pt-3 pb-5 space-y-1.5">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavAction(item)}
                className="flex items-center w-full min-h-[48px] text-left px-3.5 rounded-xl text-sm font-medium text-white hover:bg-white/10 transition-colors"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 mt-2 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/acceso-empresas')
                }}
                className="w-full min-h-[48px] px-4 rounded-full text-sm font-semibold bg-white text-[#0B1F36] inline-flex items-center justify-center gap-2"
              >
                <IconCompania size={16} accent="#007A7D" />
                <span>{v2.nav.accesoEmpresas}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/')
                }}
                className="w-full min-h-[48px] px-4 rounded-full text-sm font-semibold border border-white/25 text-white bg-transparent"
              >
                {v2.nav.verActual}
              </button>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* 1. Hero con cajas Persona y Compañía resaltadas (incluyendo ESG) */}
        <HeroSection t={prunedT} edition="editorial" focus="hr_corporate" elevateValueBoxes />

        {/* 2. Rueda Orbital centrada en Persona */}
        <SuiteHerramientasSection t={prunedT} edition="editorial" />

        {/* 3. Tres vistas diferenciales: Persona (Finanzas/Bienestar reales), Diferentes caminos de búsqueda, Portal RR. HH. + Indicador ELVIA */}
        <PlataformaDiferencialesPreview t={v2.diffPreview} />

        {/* 4. Valor consolidado (Marca empleadora sin fuentes externas + ESG prominente + Indicador ELVIA + Comunidad) */}
        <ValorConsolidadoSection
          t={prunedT}
          edition="editorial"
          activeTab={valorTab}
          onTabChange={setValorTab}
          showKpiSources={false}
          prominentEsg
        />

        {/* 5. Confidencialidad humana + ficha técnica */}
        <SeguridadSection t={prunedT} edition="editorial" />

        {/* 6. Franja editorial hacia el Blog Corporativo B2B (/blog) */}
        <section
          id="v2-blog-preview"
          data-testid="v2-blog-preview"
          className="bg-[#F4F8FB] border-t border-[#0B1F36]/[0.08] py-12 sm:py-16"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
                  <BookOpen size={15} />
                  <span>{v2.blogStrip.eyebrow}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#0B1F36] tracking-[-0.03em]">
                  {v2.blogStrip.title}
                </h2>
                <p className="text-sm text-[#4A5B6D] leading-relaxed">
                  {v2.blogStrip.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/blog')}
                className="min-h-[48px] px-5 rounded-full bg-[#0B1F36] text-white text-xs sm:text-sm font-semibold hover:bg-[#19283F] transition-colors inline-flex items-center justify-center gap-2 shrink-0"
              >
                <span>{v2.blogStrip.ctaAll}</span>
                <ArrowRight size={15} weight="bold" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {BLOG_ARTICLES.slice(0, 3).map((article) => {
                const loc = article[lang] || article.es
                return (
                  <button
                    key={article.slug}
                    type="button"
                    onClick={() => navigate(`/blog/${article.slug}`)}
                    className="min-h-[48px] rounded-2xl bg-white border border-[#0B1F36]/10 p-5 text-left hover:border-[#007A7D]/45 transition-colors flex flex-col justify-between gap-3 shadow-[0_12px_30px_-24px_rgba(11,31,54,0.12)]"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#007A7D]">{loc.categoryLabel}</p>
                      <h3 className="text-base font-semibold text-[#0B1F36] leading-snug">
                        {loc.title}
                      </h3>
                      <p className="text-xs text-[#4A5B6D] leading-relaxed line-clamp-2">
                        {loc.excerpt}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#0B1F36] inline-flex items-center gap-1.5">
                      <span>{v2.blogStrip.readArticle}</span>
                      <ArrowRight size={13} weight="bold" className="text-[#007A7D]" />
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* 7. Experiencia comprobada compacta al cierre informativo antes del contacto */}
        <ExperienciaComprobadaSection t={prunedT} edition="editorial" compact />

        {/* 8. Arranque < 48 h + Formulario progresivo 3 meses + Video Flow 1080p */}
        <ContactoComercial
          lang={lang}
          t={prunedT}
          edition="editorial"
          contactoForm={contactoForm}
          setContactoForm={setContactoForm}
          contactoEnviando={contactoEnviando}
          contactoEnviado={contactoEnviado}
          contactoError={contactoError}
          enviarContactoComercial={enviarContactoComercial}
          onResetEnviado={() => setContactoEnviado(false)}
        />
      </main>

      <footer className="border-t border-[#0B1F36]/[0.08] bg-white py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#64748B]">
          <span>© {new Date().getFullYear()} ELVIA · CONECTA TU PRESENTE CON EL FUTURO QUE QUIERES.</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/" className="font-semibold text-[#007A7D] hover:text-[#0B1F36]">
              {v2.footer.compareCurrent}
            </Link>
            <Link to="/blog" className="hover:text-[#0B1F36]">Blog</Link>
            <Link to="/privacidad" className="hover:text-[#0B1F36]">{prunedT.footer.privacidad}</Link>
            <Link to="/cookies" className="hover:text-[#0B1F36]">{prunedT.footer.cookies}</Link>
            <Link to="/acceso-empresas" className="hover:text-[#0B1F36]">{prunedT.footer.accesoEmpresas}</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
