// features/landing/components/BannerOnboarding.jsx
// Aviso luminoso para usuarios autenticados con perfil inicial pendiente.
import { Warning, ArrowRight } from '@phosphor-icons/react'

export default function BannerOnboarding({ navigate }) {
  return (
    <div className="bg-amber-50/90 border-b border-amber-200/80 px-4 sm:px-6 py-2.5 flex items-center justify-center sm:justify-between gap-3 relative z-40 flex-wrap">
      <div className="flex items-center gap-2.5">
        <Warning size={18} weight="regular" className="text-amber-700 shrink-0" />
        <p className="text-xs sm:text-sm text-amber-950 font-medium">
          Completa tu perfil para desbloquear todas las herramientas de la plataforma.
        </p>
      </div>
      <button
        type="button"
        onClick={() => navigate('/onboarding')}
        className="min-h-[48px] text-xs sm:text-sm font-semibold bg-[#0B1F36] text-white px-4 py-2 rounded-full hover:bg-[#132C4A] transition-colors inline-flex items-center gap-1.5 shrink-0"
      >
        <span>Continuar</span>
        <ArrowRight size={14} weight="bold" />
      </button>
    </div>
  )
}
