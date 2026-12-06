// features/landing/components/NavLanding.jsx
// Navbar luminoso Mobile-First: logotipo vectorial oficial para fondos claros,
// sincronización inteligente de pestañas por ancla (#mentor-experto, #comunidad, #para-quien)
// y objetivos táctiles >= 48px en todos los controles interactivos.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { List, X, ArrowRight, User, Buildings } from '@phosphor-icons/react'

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

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const links = [
    { href: '#solucion', label: t.nav.solucion },
    { href: '#mentor-experto', label: t.nav.mentor },
    { href: '#comunidad', label: t.nav.comunidad },
    { href: '#para-quien', label: t.nav.audiencias },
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

  const isExecutive = edition === 'executive'
  const showBorder = scrolled || menuOpen
  const headerSurface = isExecutive
    ? (showBorder ? 'bg-white/92 backdrop-blur-md border-[#0B1F36]/[0.08]' : 'bg-white border-transparent')
    : (showBorder ? 'bg-[#FAF9F6]/92 backdrop-blur-md border-[#0B1F36]/[0.08]' : 'bg-[#FAF9F6] border-transparent')
  const drawerSurface = isExecutive ? 'bg-white' : 'bg-[#FAF9F6]'
  const btnRadius = isExecutive ? 'rounded-xl' : 'rounded-full'

  return (
    <header className={`sticky top-0 z-50 border-b transition-colors duration-200 ${headerSurface} pt-[env(safe-area-inset-top)]`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[68px] flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center py-1 shrink-0" aria-label="ELVIA">
          <img
            src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
            alt="ELVIA"
            className="h-7 sm:h-8 w-auto object-contain"
          />
        </Link>

        <nav className="hidden lg:flex items-center gap-2" aria-label="Principal">
          {links.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => scrollTo(item.href)}
              className="min-h-[48px] px-3 inline-flex items-center text-sm font-medium text-[#4A5B6D] hover:text-[#0B1F36] transition-colors"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div
            className="inline-flex items-center rounded-full bg-white border border-[#0B1F36]/12 p-0.5"
            role="group"
            aria-label="Language"
          >
            <button
              type="button"
              onClick={() => setLang('es')}
              aria-pressed={lang === 'es'}
              className={`min-h-[48px] min-w-[48px] px-3 rounded-full text-xs font-semibold tracking-wide transition-colors ${
                lang === 'es'
                  ? 'bg-[#0B1F36] text-white'
                  : 'text-[#4A5B6D] hover:text-[#0B1F36]'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`min-h-[48px] min-w-[48px] px-3 rounded-full text-xs font-semibold tracking-wide transition-colors ${
                lang === 'en'
                  ? 'bg-[#0B1F36] text-white'
                  : 'text-[#4A5B6D] hover:text-[#0B1F36]'
              }`}
            >
              EN
            </button>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className={`hidden sm:inline-flex items-center gap-1.5 min-h-[48px] px-4 ${btnRadius} text-xs font-semibold bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors`}
            >
              {t.nav.dashboard}
              <ArrowRight size={14} weight="bold" />
            </button>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/auth')}
                className={`inline-flex items-center gap-1.5 min-h-[48px] px-4 ${btnRadius} text-xs font-semibold text-[#0B1F36] bg-white border border-[#0B1F36]/15 hover:border-[#0B1F36]/30 hover:bg-[#0B1F36]/[0.03] transition-colors whitespace-nowrap`}
              >
                <User size={14} weight="regular" className="text-[#0B1F36]" />
                {t.nav.accesoUsuarios}
              </button>
              <button
                type="button"
                onClick={() => navigate('/acceso-empresas')}
                className={`inline-flex items-center gap-1.5 min-h-[48px] px-4 ${btnRadius} text-xs font-semibold text-white bg-[#0B1F36] hover:bg-[#132C4A] transition-colors whitespace-nowrap`}
              >
                <Buildings size={14} weight="regular" className="text-[#00B4B8]" />
                {t.nav.accesoEmpresas}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? (t.nav.closeMenuLabel || t.nav.menuLabel) : t.nav.menuLabel}
            aria-expanded={menuOpen}
            className="lg:hidden inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl text-[#0B1F36] hover:bg-[#0B1F36]/[0.05] transition-colors"
          >
            {menuOpen ? <X size={22} weight="regular" /> : <List size={22} weight="regular" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className={`lg:hidden border-t border-[#0B1F36]/[0.08] ${drawerSurface} px-4 pt-3 pb-5 space-y-1.5`}>
          {links.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => scrollTo(item.href)}
              className="flex items-center w-full min-h-[48px] text-left px-3.5 rounded-xl text-sm font-medium text-[#0B1F36] hover:bg-[#0B1F36]/[0.04] transition-colors"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-3 mt-2 border-t border-[#0B1F36]/[0.08] flex flex-col gap-2.5">
            {user ? (
              <button
                type="button"
                onClick={() => { setMenuOpen(false); navigate('/dashboard') }}
                className={`w-full min-h-[48px] px-4 ${btnRadius} text-sm font-semibold bg-[#0B1F36] text-white inline-flex items-center justify-center gap-2`}
              >
                {t.nav.dashboard}
                <ArrowRight size={15} weight="bold" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); navigate('/auth') }}
                  className={`w-full min-h-[48px] px-4 ${btnRadius} text-sm font-semibold text-[#0B1F36] bg-white border border-[#0B1F36]/15 inline-flex items-center justify-center gap-2`}
                >
                  <User size={16} weight="regular" className="text-[#0B1F36]" />
                  {t.nav.accesoUsuarios}
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); navigate('/acceso-empresas') }}
                  className={`w-full min-h-[48px] px-4 ${btnRadius} text-sm font-semibold text-white bg-[#0B1F36] inline-flex items-center justify-center gap-2`}
                >
                  <Buildings size={16} weight="regular" className="text-[#00B4B8]" />
                  {t.nav.accesoEmpresas}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
