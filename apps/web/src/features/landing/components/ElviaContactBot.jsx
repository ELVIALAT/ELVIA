// features/landing/components/ElviaContactBot.jsx
// Bot flotante 100% estático (cero IA, cero consumo de tokens) que permite abrir
// el formulario de contacto sin bloquear ni interrumpir la navegación en la landing.
import { useEffect, useState } from 'react'
import { ArrowRight, ChatCircleText, CheckCircle, X } from '@phosphor-icons/react'

export default function ElviaContactBot({
  t,
  edition = 'editorial',
  contactoForm,
  setContactoForm,
  contactoEnviando,
  contactoEnviado,
  contactoError,
  enviarContactoComercial,
  onResetEnviado,
}) {
  const [open, setOpen] = useState(false)
  const [contactInView, setContactInView] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return
    const target = document.getElementById('contacto-comercial')
    if (!target) return
    const observer = new IntersectionObserver(
      (entries) => {
        const anyVisible = entries.some((entry) => entry.isIntersecting)
        setContactInView(anyVisible)
      },
      { threshold: 0.15 }
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [])
  const bot = t.assistantBot
  const c = t.contacto
  const isExecutive = edition === 'executive'
  const btnRadius = isExecutive ? 'rounded-xl' : 'rounded-full'

  const inputClass =
    'w-full min-h-[48px] rounded-xl bg-white border border-[#0B1F36]/15 px-3 py-2 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors'

  return (
    <div
      data-testid="elvia-contact-bot"
      className="fixed right-4 sm:right-5 bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-6 z-40 flex flex-col items-end gap-3 pointer-events-none"
    >
      {open && (
        <aside
          aria-label={bot.title}
          className="pointer-events-auto w-[min(calc(100vw-2rem),376px)] max-h-[min(560px,80vh)] flex flex-col rounded-2xl bg-white border border-[#0B1F36]/15 shadow-[0_24px_56px_-20px_rgba(11,31,54,0.28)] overflow-hidden"
        >
          <div className="px-4 py-3 bg-[#0B1F36] text-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/LOGOS/ELVIA_logo_dark_bg.svg"
                alt="ELVIA"
                className="h-5 w-auto object-contain shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold leading-tight truncate">{bot.title}</p>
                <p className="text-xs text-white/75 leading-tight truncate">{bot.subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={bot.closeAria}
              className="min-h-[48px] min-w-[48px] -mr-2 rounded-xl inline-flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <X size={18} weight="bold" />
            </button>
          </div>

          <div className="p-4 overflow-y-auto space-y-3.5 bg-[#FAF9F6]">
            <div className="rounded-xl bg-white border border-[#0B1F36]/10 px-3.5 py-3 text-[13px] text-[#0B1F36] leading-relaxed">
              {bot.greeting}
            </div>

            {contactoEnviado ? (
              <div className="rounded-xl bg-white border border-[#0B1F36]/10 p-4 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-full bg-[#EBF8F8] text-[#007A7D] flex items-center justify-center mx-auto">
                  <CheckCircle size={22} weight="regular" />
                </div>
                <p className="text-sm font-semibold text-[#0B1F36]">{c.successTitle}</p>
                <p className="text-xs text-[#4A5B6D] leading-relaxed">{c.successDesc}</p>
                <button
                  type="button"
                  onClick={onResetEnviado}
                  className={`w-full min-h-[48px] px-4 ${btnRadius} text-xs font-semibold text-[#0B1F36] bg-[#F4F8FB] border border-[#0B1F36]/15 hover:bg-[#EBF8F8]/60 transition-colors`}
                >
                  {c.successAnother}
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => enviarContactoComercial(e, { quickBot: true })} className="space-y-2.5">
                <div>
                  <label htmlFor="bot-nombre" className="block text-xs font-semibold text-[#0B1F36] mb-1">
                    {c.nombreLabel}
                  </label>
                  <input
                    id="bot-nombre"
                    type="text"
                    required
                    value={contactoForm.nombre}
                    onChange={(e) => setContactoForm((f) => ({ ...f, nombre: e.target.value }))}
                    placeholder={c.nombrePlaceholder}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="bot-empresa" className="block text-xs font-semibold text-[#0B1F36] mb-1">
                    {c.empresaLabel}
                  </label>
                  <input
                    id="bot-empresa"
                    type="text"
                    required
                    value={contactoForm.empresa}
                    onChange={(e) => setContactoForm((f) => ({ ...f, empresa: e.target.value }))}
                    placeholder={c.empresaPlaceholder}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="bot-email" className="block text-xs font-semibold text-[#0B1F36] mb-1">
                    {c.emailLabel}
                  </label>
                  <input
                    id="bot-email"
                    type="email"
                    required
                    value={contactoForm.email}
                    onChange={(e) => setContactoForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder={c.emailPlaceholder}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="bot-telefono" className="block text-xs font-semibold text-[#0B1F36] mb-1">
                    {c.telefonoLabel}
                  </label>
                  <input
                    id="bot-telefono"
                    type="tel"
                    required
                    value={contactoForm.telefono}
                    onChange={(e) => setContactoForm((f) => ({ ...f, telefono: e.target.value }))}
                    placeholder={c.telefonoPlaceholder}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="bot-mensaje" className="block text-xs font-semibold text-[#0B1F36] mb-1">
                    {c.mensajeLabel}
                  </label>
                  <textarea
                    id="bot-mensaje"
                    rows={2}
                    value={contactoForm.mensaje}
                    onChange={(e) => setContactoForm((f) => ({ ...f, mensaje: e.target.value }))}
                    placeholder={c.mensajePlaceholder}
                    className="w-full rounded-xl bg-white border border-[#0B1F36]/15 px-3 py-2.5 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors resize-none"
                  />
                </div>

                {contactoError && (
                  <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    {contactoError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={contactoEnviando}
                  className={`w-full min-h-[48px] px-4 ${btnRadius} text-sm font-semibold bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2`}
                >
                  <span>{contactoEnviando ? c.submitting : c.submit}</span>
                  <ArrowRight size={15} weight="bold" />
                </button>
              </form>
            )}
          </div>
        </aside>
      )}

      {!open && !contactInView && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={bot.openAria}
          className="pointer-events-auto min-h-[48px] px-4 rounded-full bg-[#0B1F36] text-white border border-white/15 shadow-[0_14px_34px_-10px_rgba(11,31,54,0.45)] hover:bg-[#132C4A] transition-colors inline-flex items-center gap-2.5 text-[13px] font-semibold"
        >
          <ChatCircleText size={20} weight="regular" className="text-[#00B4B8] shrink-0" />
          <span>{bot.fabLabel}</span>
        </button>
      )}
    </div>
  )
}
