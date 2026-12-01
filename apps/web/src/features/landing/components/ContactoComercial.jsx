// features/landing/components/ContactoComercial.jsx
// Sección 9: Formulario comercial B2B / Universidades / Profesionales bilingüe (ES / EN).
import { CheckCircle, EnvelopeSimple, PaperPlaneTilt } from '@phosphor-icons/react'

export default function ContactoComercial({
  t,
  contactoForm,
  setContactoForm,
  contactoEnviando,
  contactoEnviado,
  contactoError,
  enviarContactoComercial,
  onResetEnviado,
}) {
  const c = t.contacto

  return (
    <section id="contacto-comercial" className="bg-[#F5F8FC] py-16 sm:py-22 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Columna izquierda: 3 pasos de puesta en marcha */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#0891B2]">
                {c.eyebrow}
              </p>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B1F36] tracking-tight mt-2">
                {c.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
                {c.subtitle}
              </p>
            </div>

            <div className="space-y-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {c.stepsTitle}
              </p>
              {c.steps.map((step) => (
                <div key={step.num} className="flex items-start gap-3.5">
                  <span className="w-8 h-8 rounded-xl bg-[#0B1F36] text-[#14B8C4] text-xs font-black flex items-center justify-center shrink-0">
                    {step.num}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#0B1F36]">{step.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-200 flex items-center gap-2 text-xs text-slate-600">
              <EnvelopeSimple size={16} weight="duotone" className="text-[#0891B2] shrink-0" />
              <span>{c.directEmailLabel}</span>
              <a
                href="mailto:comercial@elvia.lat"
                className="font-bold text-[#0B1F36] hover:text-[#0891B2] underline underline-offset-2"
              >
                comercial@elvia.lat
              </a>
            </div>
          </div>

          {/* Columna derecha: Formulario */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8">
              <h3 className="text-lg font-extrabold text-[#0B1F36] mb-5">{c.formTitle}</h3>

              {contactoEnviado ? (
                <div className="text-center py-8 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#059669] flex items-center justify-center mx-auto">
                    <CheckCircle size={32} weight="fill" />
                  </div>
                  <p className="text-xl font-extrabold text-[#0B1F36]">{c.successTitle}</p>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">{c.successDesc}</p>
                  <button
                    type="button"
                    onClick={onResetEnviado}
                    className="mt-2 inline-flex items-center px-4 py-2 rounded-xl text-xs font-bold text-[#0891B2] bg-teal-50 border border-teal-200 hover:bg-teal-100 transition-colors"
                  >
                    {c.successAnother}
                  </button>
                </div>
              ) : (
                <form onSubmit={enviarContactoComercial} className="space-y-4">
                  {/* Selector de tipo de organización (Empresas / Universidades) */}
                  <div>
                    <p className="block text-xs font-bold text-slate-700 mb-2">{c.tipoLabel}</p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {c.tipos.map((tipo) => {
                        const active = contactoForm.tipo === tipo.value
                        return (
                          <button
                            key={tipo.value}
                            type="button"
                            onClick={() => setContactoForm((f) => ({ ...f, tipo: tipo.value }))}
                            className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors ${
                              active
                                ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                                : 'bg-[#F5F8FC] text-slate-700 border-slate-200 hover:border-[#14B8C4]'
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
                      <label htmlFor="landing-nombre" className="block text-xs font-bold text-slate-700 mb-1.5">
                        {c.nombreLabel}
                      </label>
                      <input
                        id="landing-nombre"
                        type="text"
                        required
                        value={contactoForm.nombre}
                        onChange={(e) => setContactoForm((f) => ({ ...f, nombre: e.target.value }))}
                        placeholder={c.nombrePlaceholder}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#14B8C4] focus:border-[#14B8C4]"
                      />
                    </div>
                    <div>
                      <label htmlFor="landing-empresa" className="block text-xs font-bold text-slate-700 mb-1.5">
                        {c.empresaLabel}
                      </label>
                      <input
                        id="landing-empresa"
                        type="text"
                        required
                        value={contactoForm.empresa}
                        onChange={(e) => setContactoForm((f) => ({ ...f, empresa: e.target.value }))}
                        placeholder={c.empresaPlaceholder}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#14B8C4] focus:border-[#14B8C4]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="landing-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                        {c.emailLabel}
                      </label>
                      <input
                        id="landing-email"
                        type="email"
                        required
                        value={contactoForm.email}
                        onChange={(e) => setContactoForm((f) => ({ ...f, email: e.target.value }))}
                        placeholder={c.emailPlaceholder}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#14B8C4] focus:border-[#14B8C4]"
                      />
                    </div>
                    <div>
                      <label htmlFor="landing-telefono" className="block text-xs font-bold text-slate-700 mb-1.5">
                        {c.telefonoLabel}
                      </label>
                      <input
                        id="landing-telefono"
                        type="tel"
                        value={contactoForm.telefono}
                        onChange={(e) => setContactoForm((f) => ({ ...f, telefono: e.target.value }))}
                        placeholder={c.telefonoPlaceholder}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#14B8C4] focus:border-[#14B8C4]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="landing-mensaje" className="block text-xs font-bold text-slate-700 mb-1.5">
                      {c.mensajeLabel}
                    </label>
                    <textarea
                      id="landing-mensaje"
                      rows={3}
                      value={contactoForm.mensaje}
                      onChange={(e) => setContactoForm((f) => ({ ...f, mensaje: e.target.value }))}
                      placeholder={c.mensajePlaceholder}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#14B8C4] focus:border-[#14B8C4] resize-none"
                    />
                  </div>

                  {contactoError && (
                    <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                      {contactoError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={contactoEnviando}
                    className="w-full py-3.5 rounded-xl text-sm font-bold bg-[#0B1F36] text-white hover:bg-[#123254] transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
                  >
                    <PaperPlaneTilt size={16} weight="fill" className="text-[#14B8C4]" />
                    {contactoEnviando ? c.submitting : c.submit}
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
