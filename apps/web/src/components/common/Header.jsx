// Header superior — glassmorphism, hamburger + usuario + badge de plan
import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../context/AuthContext'
import { useProfile } from '../../context/ProfileContext'
import { useTenant } from '../../context/TenantContext'
import { List, SignOut, Crown } from '@phosphor-icons/react'
import LanguageSwitch from './LanguageSwitch'

export default function Header({ onMenuToggle }) {
  const { t } = useTranslation('common')
  const { user, logout } = useAuth()
  const { perfil } = useProfile()
  const { tenant, isB2B, showTenantLogo, showElviaLogo, elviaProminent, showProgramBadge, programBadgeText, tenantResolved } = useTenant()
  const navigate = useNavigate()

  // Cabecera ejecutiva mate #0B1F36 (DESIGN.md); B2B añade acento fino de marca en el borde inferior
  const headerStyle = isB2B && tenant?.primary_color
    ? { borderBottom: `2px solid ${tenant.primary_color}` }
    : undefined

  const nombre = perfil?.nombre1
    ? `${perfil.nombre1}${perfil.apellido1 ? ' ' + perfil.apellido1 : ''}`
    : user?.email?.split('@')[0]

  // Header siempre muestra hamburguesa (móvil) y botón Cerrar sesión (móvil + desktop),
  // incluso mientras tenantResolved termina de cargar (evita barra superior vacía en 390px y onboarding).
  const activeHeaderClass = !tenantResolved
    ? 'sticky top-0 z-20 h-20 md:h-24 flex items-center px-3 md:px-5 gap-2 md:gap-4 bg-[#0B1F36] border-b border-white/10 shadow-sm'
    : 'sticky top-0 z-20 h-20 md:h-24 flex items-center px-3 md:px-5 gap-2 md:gap-4 bg-[#0B1F36] border-b border-white/10 shadow-sm'

  return (
    <header className={activeHeaderClass} style={tenantResolved ? headerStyle : undefined}>

      {/* Hamburguesa — móvil */}
      <button
        type="button"
        onClick={onMenuToggle}
        className="md:hidden p-2 -ml-1 rounded-xl text-white/90 hover:bg-white/10 transition-colors"
        aria-label={t('nav.openMenu')}
      >
        <List size={24} weight="bold" />
      </button>

      {/* Logo — solo en móvil; respeta branding_mode del tenant */}
      <Link to="/proyecto-laboral" className="flex items-center gap-1.5 min-w-0 md:hidden">
        {tenantResolved && isB2B && !elviaProminent ? (
          <>
            {showTenantLogo && (
              <span
                data-testid="header-tenant-logo-pill"
                className="inline-flex items-center justify-center rounded-lg bg-white/95 px-2 py-1 shadow-xs ring-1 ring-white/25 max-w-[104px] shrink-0"
              >
                <img
                  src={tenant.logo_url}
                  alt={tenant.name}
                  className="h-5 max-w-[88px] w-auto object-contain"
                />
              </span>
            )}
            {showElviaLogo && (
              <>
                {showTenantLogo && <div className="h-4 w-px bg-white/25 shrink-0" />}
                <img src="/LOGOS/ELVIA_logo_dark_bg.svg" alt="ELVIA" className="h-[18px] opacity-95 object-contain shrink-0" />
              </>
            )}
          </>
        ) : (
          <img src="/LOGOS/ELVIA_logo_dark_bg.svg" alt="ELVIA" className="h-9 w-auto object-contain py-1" />
        )}
      </Link>

      <div className="flex-1" />

      {/* Info usuario — móvil + desktop */}
      {user ? (
        <div className="flex items-center gap-2 md:gap-3">
          {/* Badge de programa del tenant (B2B con showProgramBadge) */}
          {tenantResolved && isB2B && showProgramBadge && (
            <div className="hidden md:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border bg-white/15 text-white border-white/20 backdrop-blur-sm">
              <Crown size={13} weight="duotone" />
              {programBadgeText}
            </div>
          )}

          <LanguageSwitch variant="dark" />

          {/* Avatar + nombre → acceso directo a /perfil */}
          <Link
            to="/perfil"
            title={t('nav.profileTitle')}
            aria-label={t('nav.profileAria')}
            className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white/10 transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <span className="text-xs font-bold text-white">
                {(perfil?.nombre1 || user.email)?.[0]?.toUpperCase()}
              </span>
            </div>
            <span className="hidden sm:inline text-sm font-medium text-white truncate max-w-[140px]">
              {nombre}
            </span>
          </Link>

          <button
            type="button"
            onClick={async () => { await logout(); navigate('/') }}
            aria-label={t('nav.signOut')}
            className="flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-xl border border-white/20 hover:bg-white/10 text-white/90 hover:text-white transition-all text-xs md:text-sm shrink-0"
          >
            <SignOut size={16} />
            <span className="hidden sm:inline">{t('nav.signOut')}</span>
          </button>
        </div>
      ) : (
        <div className="hidden md:flex items-center gap-2">
          <LanguageSwitch variant="dark" />
          <Link to="/auth"
            className="text-sm font-medium text-white/80 hover:text-white transition-colors px-4 py-2 rounded-xl hover:bg-white/10">
            {t('nav.signIn')}
          </Link>
        </div>
      )}
    </header>
  )
}
