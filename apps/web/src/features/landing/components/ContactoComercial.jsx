// features/landing/components/ContactoComercial.jsx
// Formulario comercial luminoso con controles táctiles >= 48px (ES / EN).
import { CheckCircle, EnvelopeSimple, ArrowRight } from '@phosphor-icons/react'

export default function ContactoComercial({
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
  const c = t.contacto
  const isExecutive = edition === 'executive'
  const sectionBg = isExecutive ? 'bg-[#F4F8FB]' : 'bg-[#FAF9F6]'
  const btnRadius = isExecutive ? 'rounded-xl' : 'rounded-full'

  const inputClass = 'w-full min-h-[48px] rounded-xl bg-white border border-[#0B1F36]/15 px-3.5 py-2.5 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors'

  return (
    <section id="contacto-comercial" className={`${sectionBg} py-14 sm:py-20 scroll-mt-20`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Columna izquierda: proceso de activación */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs sm:text-[13px] font-semibold text-[#007A7D]">
                {c.eyebrow}
              </p>
              <h2 className="text-2xl sm:text-4xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-[1.16] mt-2">
                {c.title}
              </h2>
              <p className="text-sm sm:text-base text-[#4A5B6D] mt-3 leading-relaxed">
                {c.subtitle}
              </p>
            </div>

            <div className="space-y-4 pt-2 border-t border-[#0B1F36]/[0.08]">
              <p className="text-xs font-semibold text-[#64748B]">
                {c.stepsTitle}
              </p>
              {c.steps.map((step) => (
                <div key={step.num} className="flex items-start gap-3.5">
                  <span className="w-8 h-8 rounded-lg bg-white border border-[#0B1F36]/12 text-[#007A7D] text-xs font-semibold tabular-nums flex items-center justify-center shrink-0">
                    {step.num}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#0B1F36]">{step.title}</p>
                    <p className="text-xs text-[#4A5B6D] mt-0.5 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#0B1F36]/[0.08] flex items-center gap-2 text-xs text-[#4A5B6D]">
              <EnvelopeSimple size={16} weight="regular" className="text-[#007A7D] shrink-0" />
              <span>{c.directEmailLabel}</span>
              <a
                href="mailto:comercial@elvia.lat"
                className="font-semibold text-[#0B1F36] hover:text-[#007A7D] underline underline-offset-2"
              >
                comercial@elvia.lat
              </a>
            </div>
          </div>

          {/* Columna derecha: formulario en papel blanco */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl bg-white border border-[#0B1F36]/10 p-5 sm:p-8">
              <h3 className="text-lg font-semibold text-[#0B1F36] tracking-[-0.015em] mb-5">
                {c.formTitle}
              </h3>

              {contactoEnviado ? (
                <div className="text-center py-8 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#EBF8F8] text-[#007A7D] flex items-center justify-center mx-auto">
                    <CheckCircle size={26} weight="regular" />
                  </div>
                  <p className="text-lg font-semibold text-[#0B1F36]">{c.successTitle}</p>
                  <p className="text-sm text-[#4A5B6D] max-w-md mx-auto leading-relaxed">{c.successDesc}</p>
                  <button
                    type="button"
                    onClick={onResetEnviado}
                    className={`mt-2 inline-flex items-center justify-center min-h-[44px] px-5 ${btnRadius} text-xs font-semibold text-[#0B1F36] bg-[#FAF9F6] border border-[#0B1F36]/15 hover:bg-[#F4F8FB] transition-colors`}
                  >
                    {c.successAnother}
                  </button>
                </div>
              ) : (
                <form onSubmit={enviarContactoComercial} className="space-y-4">
                  <div>
                    <p className="block text-xs font-semibold text-[#0B1F36] mb-2">{c.tipoLabel}</p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {c.tipos.map((tipo) => {
                        const active = contactoForm.tipo === tipo.value
                        return (
                          <button
                            key={tipo.value}
                            type="button"
                            onClick={() => setContactoForm((f) => ({ ...f, tipo: tipo.value }))}
                            className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                              active
                                ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                                : 'bg-[#FAF9F6] text-[#4A5B6D] border-[#0B1F36]/12 hover:text-[#0B1F36]'
                            }`}
                          >
                            {tipo.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="landing-nombre" className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                        {c.nombreLabel}
                      </label>
                      <input
                        id="landing-nombre"
                        type="text"
                        required
                        value={contactoForm.nombre}
                        onChange={(e) => setContactoForm((f) => ({ ...f, nombre: e.target.value }))}
                        placeholder={c.nombrePlaceholder}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="landing-empresa" className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                        {c.empresaLabel}
                      </label>
                      <input
                        id="landing-empresa"
                        type="text"
                        required
                        value={contactoForm.empresa}
                        onChange={(e) => setContactoForm((f) => ({ ...f, empresa: e.target.value }))}
                        placeholder={c.empresaPlaceholder}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="landing-email" className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                        {c.emailLabel}
                      </label>
                      <input
                        id="landing-email"
                        type="email"
                        required
                        value={contactoForm.email}
                        onChange={(e) => setContactoForm((f) => ({ ...f, email: e.target.value }))}
                        placeholder={c.emailPlaceholder}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="landing-telefono" className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                        {c.telefonoLabel}
                      </label>
                      <input
                        id="landing-telefono"
                        type="tel"
                        value={contactoForm.telefono}
                        onChange={(e) => setContactoForm((f) => ({ ...f, telefono: e.target.value }))}
                        placeholder={c.telefonoPlaceholder}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="landing-mensaje" className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                      {c.mensajeLabel}
                    </label>
                    <textarea
                      id="landing-mensaje"
                      rows={3}
                      value={contactoForm.mensaje}
                      onChange={(e) => setContactoForm((f) => ({ ...f, mensaje: e.target.value }))}
                      placeholder={c.mensajePlaceholder}
                      className="w-full rounded-xl bg-white border border-[#0B1F36]/15 px-3.5 py-3 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors resize-none"
                    />
                  </div>

                  {contactoError && (
                    <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                      {contactoError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={contactoEnviando}
                    className={`w-full min-h-[48px] px-6 ${btnRadius} text-sm font-semibold bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors disabled:opacity-50 flex items-center justify-center gap-2`}
                  >
                    <span>{contactoEnviando ? c.submitting : c.submit}</span>
                    <ArrowRight size={16} weight="bold" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
