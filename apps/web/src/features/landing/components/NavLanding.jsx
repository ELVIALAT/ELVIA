// features/landing/components/NavLanding.jsx
// Navbar ejecutivo B2B: logo oficial ELVIA® con arco cyan intacto, toggle ES | EN,
// y accesos claramente diferenciados para Usuarios vs. Empresas (RRHH) sin botón de demo.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { List, X, ArrowRight, GlobeSimple, User, Buildings } from '@phosphor-icons/react'

export default function NavLanding({ user, navigate, lang, setLang, t }) {
  const [menuOpen, setMenuOpen] = useState(false)

  const links = [
    { href: '#solucion', label: t.nav.solucion },
    { href: '#mentor-experto', label: t.nav.mentor },
    { href: '#comunidad', label: t.nav.comunidad },
    { href: '#para-quien', label: t.nav.audiencias },
    { href: '#seguridad', label: t.nav.seguridad },
  ]

  const scrollTo = (href) => {
    setMenuOpen(false)
    const id = href.replace('#', '')
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <header className="sticky top-0 z-50 bg-[#0B1F36]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
        {/* Logo oficial ELVIA® con arco cyan preservado sobre fondo Navy */}
        <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="ELVIA®">
          <img
            src="/LOGOS/ELVIA_logo_dark_bg.svg"
            alt="ELVIA®"
            className="h-8 sm:h-9 w-auto object-contain"
          />
        </Link>

        {/* Navegación desktop */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Principal">
          {links.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => scrollTo(item.href)}
              className="text-sm font-medium text-slate-200 hover:text-[#14B8C4] transition-colors"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Controles derecha: Toggle idioma + Accesos diferenciados */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Toggle ES | EN */}
          <div
            className="inline-flex items-center rounded-full bg-white/10 border border-white/15 p-0.5"
            role="group"
            aria-label="Language"
          >
            <GlobeSimple size={14} className="text-[#14B8C4] ml-2 mr-1 hidden sm:inline" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setLang('es')}
              aria-pressed={lang === 'es'}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide transition-colors ${
                lang === 'es' ? 'bg-[#14B8C4] text-[#0B1F36]' : 'text-slate-200 hover:text-white'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide transition-colors ${
                lang === 'en' ? 'bg-[#14B8C4] text-[#0B1F36]' : 'text-slate-200 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#14B8C4] text-[#0B1F36] hover:bg-[#22d3ee] transition-colors"
            >
              {t.nav.dashboard}
              <ArrowRight size={14} weight="bold" />
            </button>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/auth')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-100 bg-white/5 border border-white/20 hover:border-white/40 hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                <User size={14} weight="duotone" className="text-slate-300" />
                {t.nav.accesoUsuarios}
              </button>
              <button
                type="button"
                onClick={() => navigate('/empresa-admin')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#5eead4] bg-[#14B8C4]/15 border border-[#14B8C4]/50 hover:bg-[#14B8C4]/25 transition-colors whitespace-nowrap"
              >
                <Buildings size={14} weight="duotone" className="text-[#14B8C4]" />
                {t.nav.accesoEmpresas}
              </button>
            </div>
          )}

          {/* Hamburguesa móvil */}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={t.nav.menuLabel}
            aria-expanded={menuOpen}
            className="lg:hidden p-2 rounded-xl text-slate-200 hover:bg-white/10 transition-colors"
          >
            {menuOpen ? <X size={22} /> : <List size={22} />}
          </button>
        </div>
      </div>

      {/* Menú móvil desplegable */}
      {menuOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#0B1F36] px-4 py-4 space-y-2">
          {links.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => scrollTo(item.href)}
              className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-slate-200 hover:bg-white/10"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
            {user ? (
              <button
                type="button"
                onClick={() => { setMenuOpen(false); navigate('/dashboard') }}
                className="w-full py-2.5 rounded-xl text-sm font-bold bg-[#14B8C4] text-[#0B1F36]"
              >
                {t.nav.dashboard}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); navigate('/auth') }}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-white/10 border border-white/20 flex items-center justify-center gap-2"
                >
                  <User size={16} weight="duotone" />
                  {t.nav.accesoUsuarios}
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); navigate('/empresa-admin') }}
                  className="w-full py-2.5 rounded-xl text-sm font-bold text-[#5eead4] bg-[#14B8C4]/15 border border-[#14B8C4]/50 flex items-center justify-center gap-2"
                >
                  <Buildings size={16} weight="duotone" />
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
