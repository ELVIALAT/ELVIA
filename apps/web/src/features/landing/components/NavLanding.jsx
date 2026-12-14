// features/landing/components/NavLanding.jsx
// Navbar luminoso Mobile-First: logotipo vectorial oficial para fondos claros,
// sincronización inteligente de pestañas por ancla (#mentor-experto, #comunidad, #para-quien)
// y objetivos táctiles >= 48px en todos los controles interactivos.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { List, X, ArrowRight, User } from '@phosphor-icons/react'
import { IconCompania } from '../../../components/icons/ElviaIcons'

export default function NavLanding({
  user,
  navigate,
  lang,
  setLang,
  t,
  edition = 'editorial',
  onNavigateSection,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [overDarkSection, setOverDarkSection] = useState(true)
  const isExecutive = edition === 'executive'

  useEffect(() => {
    const updateScrollState = () => {
      const y = window.scrollY || 0
      setScrolled(y > 12)
      const heroEl = document.getElementById('landing-hero')
      const heroRect = heroEl?.getBoundingClientRect?.()
      if (heroRect && heroRect.height > 0) {
        const inHero = heroRect.bottom > 72
        let inDarkSecurity = false
        if (isExecutive) {
          const segEl = document.getElementById('seguridad')
          const segRect = segEl?.getBoundingClientRect?.()
          if (segRect && segRect.height > 0) {
            inDarkSecurity = segRect.top <= 68 && segRect.bottom > 24
          }
        }
        setOverDarkSection(inHero || inDarkSecurity)
        return
      }
      setOverDarkSection(y <= 420)
    }

    updateScrollState()
    window.addEventListener('scroll', updateScrollState, { passive: true })
    window.addEventListener('resize', updateScrollState, { passive: true })
    return () => {
      window.removeEventListener('scroll', updateScrollState)
      window.removeEventListener('resize', updateScrollState)
    }
  }, [isExecutive])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  const links = [
    { href: '#solucion', label: t.nav.solucion },
    { href: '#para-quien', label: t.nav.audiencias },
    { href: '#mentor-experto', label: t.nav.mentor },
    { href: '#comunidad', label: t.nav.comunidad },
    { href: '#seguridad', label: t.nav.seguridad },
  ]

  const scrollTo = (href) => {
    setMenuOpen(false)
    if (onNavigateSection) {
      onNavigateSection(href)
      return
    }
    const id = href.replace('#', '')
    document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  const isDarkNav = overDarkSection
  const showBorder = scrolled || menuOpen

  const headerSurface = isDarkNav
    ? (showBorder
        ? 'bg-[#0B1F36]/95 backdrop-blur-md border-white/10'
        : 'bg-[#0B1F36] border-transparent')
    : isExecutive
      ? 'bg-white/95 backdrop-blur-md border-[#0B1F36]/[0.08]'
      : 'bg-[#FAF9F6]/95 backdrop-blur-md border-[#0B1F36]/[0.08]'

  const drawerSurface = isDarkNav
    ? 'bg-[#0B1F36] border-white/10'
    : (isExecutive ? 'bg-white border-[#0B1F36]/[0.08]' : 'bg-[#FAF9F6] border-[#0B1F36]/[0.08]')

  const btnRadius = isExecutive ? 'rounded-xl' : 'rounded-full'

  return (
    <>
      {menuOpen && (
        <div
          data-testid="mobile-nav-backdrop"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-[#0B1F36]/35 backdrop-blur-[2px] xl:hidden"
        />
      )}
      <header className={`sticky top-0 z-50 border-b transition-colors duration-200 ${headerSurface} pt-[env(safe-area-inset-top)]`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 xl:px-5 2xl:px-8 h-16 sm:h-[68px] flex items-center justify-between gap-2 2xl:gap-3">
        <Link to="/" className="flex items-center py-1 shrink-0" aria-label="ELVIA">
          <img
            src={isDarkNav ? '/LOGOS/ELVIA_logo_dark_bg.svg' : '/LOGOS/ELVIA_logo_fondo_transparente.svg'}
            alt="ELVIA"
            className="h-7 sm:h-8 w-auto object-contain"
          />
        </Link>

        <nav className="hidden xl:flex items-center gap-0.5 2xl:gap-2" aria-label="Principal">
          {links.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => scrollTo(item.href)}
              className={`min-h-[48px] px-2 2xl:px-3 inline-flex items-center whitespace-nowrap text-[13px] 2xl:text-sm font-medium transition-colors ${
                isDarkNav ? 'text-white/80 hover:text-white' : 'text-[#4A5B6D] hover:text-[#0B1F36]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0 gap-1.5 2xl:gap-2.5">
          <div
            className={`inline-flex items-center rounded-full p-0.5 border transition-colors ${
              isDarkNav ? 'bg-white/[0.08] border-white/15' : 'bg-white border-[#0B1F36]/12'
            }`}
            role="group"
            aria-label="Language"
          >
            <button
              type="button"
              onClick={() => setLang('es')}
              aria-pressed={lang === 'es'}
              className={`min-h-[48px] min-w-[40px] 2xl:min-w-[48px] px-2.5 2xl:px-3 rounded-full text-xs font-semibold tracking-wide transition-colors ${
                lang === 'es'
                  ? (isDarkNav ? 'bg-white text-[#0B1F36]' : 'bg-[#0B1F36] text-white')
                  : (isDarkNav ? 'text-white/80 hover:text-white' : 'text-[#4A5B6D] hover:text-[#0B1F36]')
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`min-h-[48px] min-w-[40px] 2xl:min-w-[48px] px-2.5 2xl:px-3 rounded-full text-xs font-semibold tracking-wide transition-colors ${
                lang === 'en'
                  ? (isDarkNav ? 'bg-white text-[#0B1F36]' : 'bg-[#0B1F36] text-white')
                  : (isDarkNav ? 'text-white/80 hover:text-white' : 'text-[#4A5B6D] hover:text-[#0B1F36]')
              }`}
            >
              EN
            </button>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className={`hidden sm:inline-flex items-center gap-1.5 min-h-[48px] px-4 ${btnRadius} text-xs font-semibold transition-colors ${
                isDarkNav
                  ? 'bg-white text-[#0B1F36] hover:bg-[#F4F8FB]'
                  : 'bg-[#0B1F36] text-white hover:bg-[#132C4A]'
              }`}
            >
              {t.nav.dashboard}
              <ArrowRight size={14} weight="bold" />
            </button>
          ) : (
            <div className="hidden md:flex items-center gap-1.5 2xl:gap-2">
              <button
                type="button"
                onClick={() => navigate('/auth')}
                className={`inline-flex items-center gap-1.5 min-h-[48px] px-3 2xl:px-4 ${btnRadius} text-xs font-semibold border transition-colors whitespace-nowrap ${
                  isDarkNav
                    ? 'text-white bg-white/[0.06] border-white/20 hover:bg-white/12'
                    : 'text-[#0B1F36] bg-white border-[#0B1F36]/15 hover:border-[#0B1F36]/30 hover:bg-[#0B1F36]/[0.03]'
                }`}
              >
                <User size={14} weight="regular" className={isDarkNav ? 'text-white' : 'text-[#0B1F36]'} />
                {t.nav.accesoUsuarios}
              </button>
              <button
                type="button"
                onClick={() => navigate('/acceso-empresas')}
                className={`inline-flex items-center gap-1.5 min-h-[48px] px-3 2xl:px-4 ${btnRadius} text-xs font-semibold transition-colors whitespace-nowrap ${
                  isDarkNav
                    ? 'text-[#0B1F36] bg-white hover:bg-[#F4F8FB]'
                    : 'text-white bg-[#0B1F36] hover:bg-[#132C4A]'
                }`}
              >
                <IconCompania size={15} accent={isDarkNav ? '#007A7D' : '#00B4B8'} />
                {t.nav.accesoEmpresas}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? (t.nav.closeMenuLabel || t.nav.menuLabel) : t.nav.menuLabel}
            aria-expanded={menuOpen}
            className={`xl:hidden inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl transition-colors ${
              isDarkNav ? 'text-white hover:bg-white/10' : 'text-[#0B1F36] hover:bg-[#0B1F36]/[0.05]'
            }`}
          >
            {menuOpen ? <X size={22} weight="regular" /> : <List size={22} weight="regular" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className={`xl:hidden border-t ${drawerSurface} px-4 pt-3 pb-5 space-y-1.5`}>
          {links.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => scrollTo(item.href)}
              className={`flex items-center w-full min-h-[48px] text-left px-3.5 rounded-xl text-sm font-medium transition-colors ${
                isDarkNav ? 'text-white hover:bg-white/10' : 'text-[#0B1F36] hover:bg-[#0B1F36]/[0.04]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className={`pt-3 mt-2 border-t flex flex-col gap-2.5 ${isDarkNav ? 'border-white/10' : 'border-[#0B1F36]/[0.08]'}`}>
            {user ? (
              <button
                type="button"
                onClick={() => { setMenuOpen(false); navigate('/dashboard') }}
                className={`w-full min-h-[48px] px-4 ${btnRadius} text-sm font-semibold inline-flex items-center justify-center gap-2 ${
                  isDarkNav ? 'bg-white text-[#0B1F36]' : 'bg-[#0B1F36] text-white'
                }`}
              >
                {t.nav.dashboard}
                <ArrowRight size={15} weight="bold" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); navigate('/auth') }}
                  className={`w-full min-h-[48px] px-4 ${btnRadius} text-sm font-semibold border inline-flex items-center justify-center gap-2 ${
                    isDarkNav
                      ? 'text-white bg-white/[0.06] border-white/20'
                      : 'text-[#0B1F36] bg-white border-[#0B1F36]/15'
                  }`}
                >
                  <User size={16} weight="regular" className={isDarkNav ? 'text-white' : 'text-[#0B1F36]'} />
                  {t.nav.accesoUsuarios}
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); navigate('/acceso-empresas') }}
                  className={`w-full min-h-[48px] px-4 ${btnRadius} text-sm font-semibold inline-flex items-center justify-center gap-2 ${
                    isDarkNav
                      ? 'text-[#0B1F36] bg-white'
                      : 'text-white bg-[#0B1F36]'
                  }`}
                >
                  <IconCompania size={17} accent={isDarkNav ? '#007A7D' : '#00B4B8'} />
                  {t.nav.accesoEmpresas}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
    </>
  )
}
