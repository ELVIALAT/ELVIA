// features/landing/components/FooterLanding.jsx
// Footer minimalista ejecutivo bilingüe con logo oficial SVG (arco cyan intacto)
// y accesos diferenciados para Usuarios y Empresas.
import { Link } from 'react-router-dom'

export default function FooterLanding({ t }) {
  const f = t?.footer || {
    tagline: 'Conecta tu presente con el futuro que quieres.',
    privacidad: 'Privacidad',
    cookies: 'Cookies',
    accesoUsuarios: 'Acceso Usuarios',
    accesoEmpresas: 'Acceso Empresas',
    rights: 'Todos los derechos reservados.',
  }

  return (
    <footer className="relative z-10 border-t border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex flex-col items-center md:items-start gap-2.5">
          <Link to="/" aria-label="ELVIA®">
            <img
              src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
              alt="ELVIA®"
              className="h-9 w-auto object-contain"
            />
          </Link>
          <p className="text-slate-500 text-xs font-medium tracking-wide text-center md:text-left">
            {f.tagline}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5 text-xs font-semibold text-slate-600">
          <Link to="/privacidad" className="hover:text-[#0891B2] transition-colors">
            {f.privacidad}
          </Link>
          <span className="text-slate-300">|</span>
          <Link to="/cookies" className="hover:text-[#0891B2] transition-colors">
            {f.cookies}
          </Link>
          <span className="text-slate-300">|</span>
          <Link to="/auth" className="hover:text-[#0891B2] transition-colors">
            {f.accesoUsuarios}
          </Link>
          <span className="text-slate-300">|</span>
          <Link to="/empresa-admin" className="text-[#0891B2] hover:text-[#0B1F36] transition-colors">
            {f.accesoEmpresas}
          </Link>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <span className="text-slate-400">
            © {new Date().getFullYear()} ELVIA® · {f.rights}
          </span>
        </div>
      </div>
    </footer>
  )
}
