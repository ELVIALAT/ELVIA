// features/landing/components/ContactoComercial.jsx
// Bloque 6 consolidado en dos franjas limpias:
// 1) id="activa-portal": Puesta en marcha < 48 h en 3 pasos claros.
// 2) id="contacto-comercial": Fondo blanco puro (#FFFFFF) con formulario consultivo "Déjanos conocer tus necesidades"
//    (Compañía con campos obligatorios de calificación / Universidad con mensaje consultivo) y el video Flow 1080p al costado.
import { CheckCircle, ArrowRight } from '@phosphor-icons/react'
import BrandTransition from './BrandTransition'

export default function ContactoComercial({
  lang = 'es',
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
  const activationBg = isExecutive ? 'bg-[#F4F8FB]' : 'bg-[#FAF9F6]'
  const btnRadius = isExecutive ? 'rounded-xl' : 'rounded-full'
  const isUniversity = contactoForm.tipo === 'Universidad'

  const inputClass =
    'w-full min-h-[48px] rounded-xl bg-white border border-[#0B1F36]/15 px-3.5 py-2.5 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors'

  const toggleNivel = (nivel) => {
    setContactoForm((prev) => {
      const current = Array.isArray(prev.niveles) ? prev.niveles : []
      const exists = current.includes(nivel)
      return {
        ...prev,
        niveles: exists ? current.filter((n) => n !== nivel) : [...current, nivel],
      }
    })
  }

  return (
    <>
      {/* Franja separada: Activa el portal de tu compañía en 3 pasos */}
      <section
        id="activa-portal"
        className={`${activationBg} py-12 sm:py-16 border-t border-[#0B1F36]/[0.08] scroll-mt-20`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center mb-8 sm:mb-10">
            <p className="text-xs font-semibold tracking-[0.06em] uppercase text-[#007A7D] mb-2">
              {c.eyebrow}
            </p>
            <h2 className="text-2xl sm:text-[2.35rem] font-semibold text-[#0B1F36] tracking-[-0.035em] leading-[1.13]">
              {`${c.titleLead} ${c.titleAccent}`}
            </h2>
            <p className="text-sm sm:text-base text-[#4A5B6D] mt-2.5 leading-relaxed">
              {c.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {c.steps.map((step, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white border border-[#0B1F36]/10 p-5 sm:p-6 shadow-[0_12px_32px_-24px_rgba(11,31,54,0.10)] flex flex-col gap-2"
              >
                <span className="w-8 h-8 rounded-full bg-[#EBF8F8] border border-[#00B4B8]/30 text-[#007A7D] text-xs font-semibold tabular-nums inline-flex items-center justify-center">
                  {`0${idx + 1}`}
                </span>
                <h3 className="text-base font-semibold text-[#0B1F36] tracking-[-0.015em] pt-1">
                  {step.title}
                </h3>
                <p className="text-sm text-[#4A5B6D] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Franja blanca pura: Formulario consultivo (5 cols) + Video Flow 1080p sin bordes al costado (7 cols) */}
      <section
        id="contacto-comercial"
        className="bg-white py-12 sm:py-16 lg:py-20 border-t border-[#0B1F36]/[0.08] scroll-mt-20"
      >
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Formulario comercial */}
            <div className="lg:col-span-5 order-2 lg:order-1">
              <div className="rounded-2xl bg-white border border-[#0B1F36]/12 p-5 sm:p-7 shadow-[0_18px_44px_-28px_rgba(11,31,54,0.10)]">
                <h3 className="text-lg sm:text-xl font-semibold text-[#0B1F36] tracking-[-0.02em] mb-4 sm:mb-5">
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
                      className={`mt-2 inline-flex items-center justify-center min-h-[48px] px-5 ${btnRadius} text-xs font-semibold text-[#0B1F36] bg-[#FAF9F6] border border-[#0B1F36]/15 hover:bg-[#F4F8FB] transition-colors`}
                    >
                      {c.successAnother}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={enviarContactoComercial} noValidate className="space-y-4">
                    <div>
                      <p className="block text-xs font-semibold text-[#0B1F36] mb-2">{c.tipoLabel}</p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {c.tipos.map((tipo) => {
                          const active = contactoForm.tipo === tipo.value
                          return (
                            <button
                              key={tipo.value}
                              type="button"
                              aria-pressed={active}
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

                    {isUniversity && (
                      <div className="rounded-xl bg-[#F4F8FB] border border-[#00B4B8]/35 px-4 py-3 text-xs sm:text-sm text-[#0B1F36] leading-relaxed">
                        {c.universityNotice}
                      </div>
                    )}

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
                          {isUniversity ? c.universidadLabel : c.empresaLabel}
                        </label>
                        <input
                          id="landing-empresa"
                          type="text"
                          required
                          value={contactoForm.empresa}
                          onChange={(e) => setContactoForm((f) => ({ ...f, empresa: e.target.value }))}
                          placeholder={isUniversity ? c.universidadPlaceholder : c.empresaPlaceholder}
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
                          required
                          value={contactoForm.telefono}
                          onChange={(e) => setContactoForm((f) => ({ ...f, telefono: e.target.value }))}
                          placeholder={c.telefonoPlaceholder}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    {!isUniversity && (
                      <div className="space-y-4 pt-1">
                        <div>
                          <p className="block text-xs font-semibold text-[#0B1F36] mb-2">{c.intentLabel}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {[
                              { value: 'si', label: c.intentYes },
                              { value: 'no', label: c.intentNo },
                            ].map((opt) => {
                              const active = contactoForm.contratarProximos3Meses === opt.value
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    setContactoForm((f) => ({
                                      ...f,
                                      contratarProximos3Meses: opt.value,
                                      ...(opt.value === 'no' ? { personas: '', cuando: '', niveles: [] } : {}),
                                    }))
                                  }
                                  className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                                    active
                                      ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                                      : 'bg-[#FAF9F6] text-[#4A5B6D] border-[#0B1F36]/12 hover:text-[#0B1F36]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        {contactoForm.contratarProximos3Meses === 'no' && (
                          <div className="rounded-xl bg-[#F4F8FB] border border-[#00B4B8]/35 px-4 py-3 text-xs sm:text-sm text-[#0B1F36] leading-relaxed">
                            {c.intentInfoNote}
                          </div>
                        )}

                        {contactoForm.contratarProximos3Meses === 'si' && (
                          <>
                            <div>
                              <p className="block text-xs font-semibold text-[#0B1F36] mb-2">{c.personasLabel}</p>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {c.personasOptions.map((opt) => {
                                  const active = contactoForm.personas === opt
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() => setContactoForm((f) => ({ ...f, personas: opt }))}
                                      className={`min-h-[48px] px-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                                        active
                                          ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                                          : 'bg-[#FAF9F6] text-[#4A5B6D] border-[#0B1F36]/12 hover:text-[#0B1F36]'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>

                            <div>
                              <p className="block text-xs font-semibold text-[#0B1F36] mb-2">{c.cuandoLabel}</p>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {c.cuandoOptions.map((opt) => {
                                  const active = contactoForm.cuando === opt
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() => setContactoForm((f) => ({ ...f, cuando: opt }))}
                                      className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                                        active
                                          ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                                          : 'bg-[#FAF9F6] text-[#4A5B6D] border-[#0B1F36]/12 hover:text-[#0B1F36]'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <p className="text-xs font-semibold text-[#0B1F36]">{c.nivelesLabel}</p>
                                <span className="text-xs font-medium text-[#007A7D]">{c.nivelesHint}</span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {c.nivelesOptions.map((opt) => {
                                  const active = Array.isArray(contactoForm.niveles) && contactoForm.niveles.includes(opt)
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() => toggleNivel(opt)}
                                      className={`min-h-[48px] px-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                                        active
                                          ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                                          : 'bg-[#FAF9F6] text-[#4A5B6D] border-[#0B1F36]/12 hover:text-[#0B1F36]'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label htmlFor="landing-referral" className="block text-xs font-semibold text-[#0B1F36]">
                          {c.referralLabel}
                        </label>
                        {contactoForm.codigoReferido && (
                          <span className="text-[11px] font-semibold text-[#007A7D] bg-[#EBF8F8] px-2.5 py-0.5 rounded-full">
                            {c.referralAppliedBadge}
                          </span>
                        )}
                      </div>
                      <input
                        id="landing-referral"
                        type="text"
                        maxLength={32}
                        value={contactoForm.codigoReferido || ''}
                        onChange={(e) =>
                          setContactoForm((f) => ({ ...f, codigoReferido: e.target.value.toUpperCase() }))
                        }
                        placeholder={c.referralPlaceholder}
                        className={inputClass}
                      />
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

            {/* Video Flow 1080p sin bordes sobre el mismo lienzo blanco puro (~720px en escritorio) */}
            <div className="lg:col-span-7 order-1 lg:order-2 flex items-center justify-center">
              <BrandTransition variant="inline" lang={lang} t={t} edition={edition} />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
