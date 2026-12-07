// features/landing/components/FooterLanding.jsx
// Pie de página luminoso con logotipo vectorial oficial y enlaces táctiles limpios (sin separadores '|' en móvil).
import { Link } from 'react-router-dom'

export default function FooterLanding({ t }) {
  const f = t?.footer || {
    tagline: 'Claridad humana y estructura ejecutiva para cada transición profesional.',
    privacidad: 'Privacidad',
    cookies: 'Cookies',
    accesoUsuarios: 'Acceso Usuarios',
    accesoEmpresas: 'Acceso Empresas',
    rights: 'Todos los derechos reservados.',
  }

  return (
    <footer className="relative z-10 border-t border-[#0B1F36]/[0.08] bg-white pb-[max(2.25rem,env(safe-area-inset-bottom))]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
        <div className="flex flex-col items-center md:items-start gap-2.5">
          <Link to="/" aria-label="ELVIA" className="inline-flex items-center">
            <img
              src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
              alt="ELVIA"
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </Link>
          <p
            className="font-medium tracking-[0.015em] sm:tracking-[0.05em] uppercase text-center md:text-left whitespace-nowrap leading-snug"
            style={{ fontSize: 'clamp(9.5px, 2.55vw, 13px)' }}
          >
            <span className="text-[#007A7D] font-semibold">{t?.brandTagline?.accent || 'CONECTA'}</span>{' '}
            <span className="text-[#64748B]">{t?.brandTagline?.rest || 'TU PRESENTE CON EL FUTURO QUE QUIERES.'}</span>
          </p>
        </div>

        <div className="flex flex-col items-center md:items-end gap-2">
          <nav
            aria-label="Legal"
            className="flex flex-wrap items-center justify-center md:justify-end gap-x-5 gap-y-2 text-xs font-medium text-[#4A5B6D]"
          >
            <Link
              to="/blog"
              className="min-h-[48px] px-3.5 inline-flex items-center rounded-full bg-[#EBF8F8] border border-[#00B4B8]/35 font-semibold text-[#0B1F36] hover:text-[#007A7D] transition-colors"
            >
              {f.blog || 'Blog Corporativo'}
            </Link>
            <Link to="/privacidad" className="min-h-[48px] inline-flex items-center hover:text-[#0B1F36] transition-colors">
              {f.privacidad}
            </Link>
            <Link to="/cookies" className="min-h-[48px] inline-flex items-center hover:text-[#0B1F36] transition-colors">
              {f.cookies}
            </Link>
            <Link to="/auth" className="min-h-[48px] inline-flex items-center hover:text-[#0B1F36] transition-colors">
              {f.accesoUsuarios}
            </Link>
            <Link to="/acceso-empresas" className="min-h-[48px] inline-flex items-center font-semibold text-[#007A7D] hover:text-[#0B1F36] transition-colors">
              {f.accesoEmpresas}
            </Link>
          </nav>
          <p className="text-xs text-[#64748B]">
            © {new Date().getFullYear()} ELVIA · {f.rights}
          </p>
        </div>
      </div>
    </footer>
  )
}
