import React, { useState } from 'react'
import {
  Check,
  CopySimple,
  EnvelopeSimple,
  LinkedinLogo,
  ShareNetwork,
  Trophy,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'

function resolveShareBaseUrl() {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin
  }
  return 'https://elvia.lat'
}

export default function ReferralShareModal({ referral, onClose }) {
  const [copiedField, setCopiedField] = useState('')

  if (!referral) return null

  const shareUrl = `${resolveShareBaseUrl()}/?ref=${encodeURIComponent(referral.code)}#contacto-comercial`
  const isCommission = referral.reward_preference === 'commission_pct'
  const benefitText = isCommission
    ? `${referral.commission_pct ?? 5}% de comisión sobre el proyecto referido`
    : `+${referral.bonus_seats || 4} cupos de cortesía para tu organización`

  const shareMessage =
    `Te comparto acceso preferencial a ELVIA, plataforma corporativa de outplacement y transición laboral. ` +
    `Usa mi código de referido ${referral.code} al solicitar una demostración aquí: ${shareUrl}`

  const copyText = async (text, field, successLabel) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      }
      setCopiedField(field)
      toast.success(successLabel)
      setTimeout(() => setCopiedField((cur) => (cur === field ? '' : cur)), 2200)
    } catch {
      toast.error('No se pudo copiar al portapapeles')
    }
  }

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Invitación ELVIA · Programa de Referidos',
          text: shareMessage,
          url: shareUrl,
        })
        return
      } catch {
        // Si el usuario cancela o no está disponible, copiar enlace como fallback
      }
    }
    await copyText(shareMessage, 'message', 'Mensaje e invitación listos en tu portapapeles')
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`
  const linkedinHref = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`
  const emailSubject = encodeURIComponent(`Invitación ELVIA · Código ${referral.code}`)
  const emailBody = encodeURIComponent(shareMessage)
  const emailHref = `mailto:?subject=${emailSubject}&body=${emailBody}`

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Compartir código ${referral.code}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F36]/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#0B1F36] border border-[#00B4B8]/30 shadow-2xl overflow-hidden text-white">
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#00B4B8]">
            <Trophy size={14} weight="duotone" />
            {referral.referrer_type === 'ambassador' ? 'Embajador ELVIA' : 'HR Champion · Referidos'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de compartir"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        {/* Hero body */}
        <div className="px-6 pb-6 space-y-5 text-center">
          <div>
            <h3 className="text-xl font-extrabold tracking-tight text-white">
              Comparte tu invitación ELVIA
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              {referral.referrer_contact_name}
              {referral.referrer?.name ? ` · ${referral.referrer.name}` : ' · Embajador externo'}
            </p>
          </div>

          {/* Code pill estilo Muse */}
          <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 flex items-center justify-between gap-3">
            <span className="font-mono text-lg sm:text-xl font-black tracking-[0.2em] text-white select-all mx-auto">
              {referral.code}
            </span>
            <button
              type="button"
              onClick={() => copyText(referral.code, 'code', 'Código copiado al portapapeles')}
              aria-label="Copiar código"
              className="shrink-0 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#00B4B8] transition-colors cursor-pointer"
            >
              {copiedField === 'code' ? <Check size={18} weight="bold" /> : <CopySimple size={18} weight="bold" />}
            </button>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Cuando una empresa o contacto abre este enlace y solicita una demostración en el formulario de aterrizaje,
            el código queda vinculado automáticamente a tu cuenta.
          </p>

          {/* Direct link */}
          <div className="rounded-xl bg-[#071526] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left">
            <span className="text-[11px] font-mono text-slate-300 truncate">{shareUrl}</span>
            <button
              type="button"
              onClick={() => copyText(shareUrl, 'url', 'Enlace con ?ref= copiado')}
              className="shrink-0 text-[11px] font-bold text-[#00B4B8] hover:text-white px-2 py-1 rounded-lg bg-[#00B4B8]/15 cursor-pointer"
            >
              {copiedField === 'url' ? '¡Copiado!' : 'Copiar link'}
            </button>
          </div>

          {/* Reward & Leads box */}
          <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-left space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider font-bold text-[#00B4B8]">
                Beneficio configurado
              </span>
              <span className="text-[11px] font-bold text-emerald-300">
                {referral.leads_count || 0} leads recibidos
              </span>
            </div>
            <p className="text-sm font-bold text-white">{benefitText}</p>
            <p className="text-[11px] text-slate-400">
              Reglas por volumen: 1–20 (5% o 4 cupos) · 21–50 (10% o 8 cupos) · 51+ (15% o 10 cupos).
            </p>
          </div>

          {/* Muse-style circular share actions */}
          <div className="pt-2 border-t border-white/10 grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex flex-col items-center gap-1.5 group cursor-pointer"
            >
              <span className="w-11 h-11 rounded-full bg-white/10 group-hover:bg-white/20 flex items-center justify-center text-white transition-colors">
                <ShareNetwork size={18} weight="bold" />
              </span>
              <span className="text-[11px] text-slate-300">Compartir</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 group"
            >
              <span className="w-11 h-11 rounded-full bg-emerald-500/20 group-hover:bg-emerald-500/35 flex items-center justify-center text-emerald-300 transition-colors">
                <WhatsappLogo size={20} weight="fill" />
              </span>
              <span className="text-[11px] text-slate-300">WhatsApp</span>
            </a>

            <a
              href={linkedinHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 group"
            >
              <span className="w-11 h-11 rounded-full bg-sky-500/20 group-hover:bg-sky-500/35 flex items-center justify-center text-sky-300 transition-colors">
                <LinkedinLogo size={20} weight="fill" />
              </span>
              <span className="text-[11px] text-slate-300">LinkedIn</span>
            </a>

            <a
              href={emailHref}
              className="flex flex-col items-center gap-1.5 group"
            >
              <span className="w-11 h-11 rounded-full bg-indigo-500/20 group-hover:bg-indigo-500/35 flex items-center justify-center text-indigo-300 transition-colors">
                <EnvelopeSimple size={20} weight="fill" />
              </span>
              <span className="text-[11px] text-slate-300">Correo</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
