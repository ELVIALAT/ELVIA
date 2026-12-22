// Expertos.jsx — Mentor Experto: asesoría 1-a-1 humana y confidencial
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import {
  UsersThree, ShieldCheck, Lock, Info, X,
  CheckCircle, Clock, ListChecks, Warning, Seal
} from '@phosphor-icons/react'

// ─── Modal de Política de Privacidad ─────────────────────────────────────────
function ModalPrivacidad({ onClose }) {
  const { t } = useTranslation('modules')
  const rawItems = t('experts.privacyModal.s2Items', { returnObjects: true })
  const s2Items = Array.isArray(rawItems) ? rawItems : []

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-start justify-center p-4 overflow-y-auto"
      onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-8" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center">
              <ShieldCheck size={18} weight="duotone" className="text-emerald-600" />
            </div>
            <div>
              <h2 className="font-black text-slate-800 text-base">{t('experts.privacyModal.title')}</h2>
              <p className="text-xs text-slate-400">{t('experts.privacyModal.subtitle')}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm text-slate-600 leading-relaxed">
          <p className="text-xs text-slate-400 italic">{t('experts.privacyModal.updated')}</p>

          <div>
            <h3 className="font-bold text-slate-800 mb-1">{t('experts.privacyModal.s1Title')}</h3>
            <p><Trans i18nKey="experts.privacyModal.s1Body" ns="modules" components={{ b: <strong /> }} /></p>
          </div>

          <div>
            <h3 className="font-bold text-slate-800 mb-1">{t('experts.privacyModal.s2Title')}</h3>
            <p>{t('experts.privacyModal.s2Intro')}</p>
            <ul className="mt-2 space-y-1 ml-4">
              {s2Items.map(item => (
                <li key={item} className="flex gap-2"><span className="text-emerald-500 shrink-0 mt-0.5">•</span>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-slate-800 mb-1">{t('experts.privacyModal.s3Title')}</h3>
            <p><Trans i18nKey="experts.privacyModal.s3Body" ns="modules" components={{ b: <strong /> }} /></p>
          </div>

          <div>
            <h3 className="font-bold text-slate-800 mb-1">{t('experts.privacyModal.s4Title')}</h3>
            <p><Trans i18nKey="experts.privacyModal.s4Body" ns="modules" components={{ b: <strong /> }} /></p>
          </div>

          <div>
            <h3 className="font-bold text-slate-800 mb-1">{t('experts.privacyModal.s5Title')}</h3>
            <p>
              <Trans i18nKey="experts.privacyModal.s5Body" ns="modules" components={{ b: <strong /> }} />{' '}
              <a href="mailto:privacidad@elvia.lat" className="text-emerald-600 font-semibold hover:underline">privacidad@elvia.lat</a>
            </p>
          </div>

          <div>
            <h3 className="font-bold text-slate-800 mb-1">{t('experts.privacyModal.s6Title')}</h3>
            <p><Trans i18nKey="experts.privacyModal.s6Body" ns="modules" components={{ b: <strong /> }} /></p>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex gap-3">
            <ShieldCheck size={16} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-xs text-emerald-700 leading-relaxed">
              {t('experts.privacyModal.notice')}
            </p>
          </div>
        </div>

        <div className="px-6 pb-6">
          <button onClick={onClose}
            className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 transition-colors cursor-pointer">
            {t('experts.privacyModal.acceptButton')}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────
export default function Expertos() {
  const { t } = useTranslation('modules')
  const [servicio, setServicio] = useState('')
  const [detalle, setDetalle]  = useState('')
  const [modalPriv, setModalPriv] = useState(false)
  const [enviado, setEnviado]  = useState(false)

  const puedeEnviar = servicio && detalle.trim().length >= 20

  const handleEnviar = () => {
    if (!puedeEnviar) return
    const subject = t('experts.form.mailtoSubject', { service: servicio })
    const body = t('experts.form.mailtoBody', { service: servicio, details: detalle })
    const mailto = `mailto:expertos@elvia.lat?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    window.open(mailto, '_blank')
    setEnviado(true)
    setTimeout(() => setEnviado(false), 4000)
  }

  const SERVICE_KEYS = [
    'asesoria_entrevista',
    'asesoria_carta_oferta',
    'revision_cv',
    'analisis_vacante',
    'transicion_laboral',
  ]

  const rawCovered = t('experts.hero.coveredItems', { returnObjects: true })
  const coveredItems = Array.isArray(rawCovered) ? rawCovered : []
  const rawExcluded = t('experts.hero.excludedItems', { returnObjects: true })
  const excludedItems = Array.isArray(rawExcluded) ? rawExcluded : []

  return (
    <div className="min-h-screen bg-slate-50 pb-16" style={{ fontFamily: "'Elms Sans', sans-serif" }}>
      {modalPriv && <ModalPrivacidad onClose={() => setModalPriv(false)} />}

      {/* Hero */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 md:px-10 py-10 md:py-14">
          <div className="grid lg:grid-cols-2 gap-12 items-center">

            {/* Copy */}
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold uppercase tracking-widest border border-emerald-200">
                <UsersThree weight="duotone" size={15} />
                {t('experts.hero.badge')}
              </div>

              <h1 className="text-3xl md:text-4xl font-black text-slate-900 leading-tight">
                {t('experts.hero.titleLine1')} <br/>
                <span className="text-emerald-600">{t('experts.hero.titleLine2')}</span>
              </h1>

              <p className="text-slate-500 text-base leading-relaxed">
                <Trans i18nKey="experts.hero.subtitle" ns="modules" components={{ b: <strong className="text-slate-700" /> }} />
              </p>

              {/* Scope — qué incluye / no incluye */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
                  <p className="text-xs font-black text-emerald-600 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                    <CheckCircle size={13} weight="fill" /> {t('experts.hero.coveredTitle')}
                  </p>
                  <ul className="space-y-1.5">
                    {coveredItems.map(i => (
                      <li key={i} className="flex items-start gap-1.5 text-xs text-emerald-800">
                        <span className="text-emerald-500 shrink-0 mt-0.5">✓</span>{i}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                    <Warning size={13} weight="fill" /> {t('experts.hero.excludedTitle')}
                  </p>
                  <ul className="space-y-1.5">
                    {excludedItems.map(i => (
                      <li key={i} className="flex items-start gap-1.5 text-xs text-slate-500">
                        <span className="text-slate-400 shrink-0 mt-0.5">✗</span>{i}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Stats */}
              <div className="flex items-center gap-6 pt-2 border-t border-slate-100">
                {[
                  { icon: Clock, label: t('experts.hero.stats.durationLabel'), sub: t('experts.hero.stats.durationSub') },
                  { icon: ShieldCheck, label: t('experts.hero.stats.qualityLabel'), sub: t('experts.hero.stats.qualitySub') },
                  { icon: Lock, label: t('experts.hero.stats.privacyLabel'), sub: t('experts.hero.stats.privacySub') },
                ].map(s => (
                  <div key={s.label} className="flex items-center gap-2">
                    <s.icon size={20} weight="duotone" className="text-emerald-500 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-slate-800">{s.label}</p>
                      <p className="text-[10px] text-slate-400">{s.sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Video */}
            <div className="relative hidden lg:block">
              <div className="absolute inset-0 bg-gradient-to-tr from-emerald-200/40 to-teal-100/40 blur-3xl rounded-3xl -z-10 scale-105" />
              <div className="rounded-3xl overflow-hidden border border-slate-200 shadow-xl bg-slate-100 relative">
                <img
                  src="/Avatar-Elvia-HD.webp"
                  alt={t('experts.hero.imageAlt')}
                  className="w-full h-auto object-cover"
                />
                
              </div>
              {/* Floating badge */}
              <div className="absolute -bottom-4 -left-4 bg-white rounded-2xl shadow-lg border border-slate-200 px-4 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <UsersThree size={18} weight="duotone" className="text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs font-black text-slate-800">{t('experts.hero.floatingTitle')}</p>
                  <p className="text-[10px] text-slate-400">{t('experts.hero.floatingSub')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Formulario de solicitud */}
      <div className="max-w-2xl mx-auto px-4 md:px-6 mt-10">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 bg-slate-50 flex items-center gap-3">
            <ListChecks size={20} weight="duotone" className="text-emerald-600" />
            <div>
              <h2 className="font-black text-slate-800 text-base">{t('experts.form.title')}</h2>
              <p className="text-xs text-slate-400">{t('experts.form.subtitle')}</p>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Aviso de confidencialidad */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex gap-2.5">
              <Info size={15} weight="fill" className="text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700 leading-relaxed">
                <Trans i18nKey="experts.form.confidentialityWarning" ns="modules" components={{ b: <strong /> }} />
              </p>
            </div>

            {/* Selector de servicio */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
                {t('experts.form.serviceLabel')}
              </label>
              <select
                value={servicio}
                onChange={e => setServicio(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-300/50 focus:border-emerald-400 bg-white cursor-pointer"
              >
                <option value="">{t('experts.form.servicePlaceholder')}</option>
                {SERVICE_KEYS.map(key => {
                  const label = t(`experts.form.services.${key}`)
                  return <option key={key} value={label}>{label}</option>
                })}
              </select>
            </div>

            {/* Detalle del requerimiento */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
                {t('experts.form.detailsLabel')}
              </label>
              <textarea
                value={detalle}
                onChange={e => setDetalle(e.target.value)}
                rows={5}
                placeholder={t('experts.form.detailsPlaceholder')}
                className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-300/50 focus:border-emerald-400 resize-none leading-relaxed"
              />
              <p className={`text-[10px] mt-1 text-right ${detalle.length < 20 ? 'text-slate-300' : 'text-emerald-500 font-semibold'}`}>
                {t('experts.form.charCount', { count: detalle.length })} {detalle.length < 20 ? t('experts.form.minChars') : '✓'}
              </p>
            </div>

            {/* Sello de confidencialidad + botón */}
            <div className="space-y-3 pt-2">
              {/* Sello */}
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0">
                  <Lock size={18} weight="fill" className="text-white" />
                </div>
                <div>
                  <p className="text-sm font-black text-emerald-800">{t('experts.form.sealTitle')}</p>
                  <p className="text-xs text-emerald-600 leading-relaxed mt-0.5">
                    <Trans i18nKey="experts.form.sealBody" ns="modules" components={{ b: <strong /> }} />
                  </p>
                </div>
              </div>

              {/* Disclaimer link */}
              <button
                onClick={() => setModalPriv(true)}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer w-full justify-center"
              >
                <Info size={12} />
                {t('experts.form.privacyLink')}
              </button>

              {/* Botón de envío deshabilitado — Próximamente */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="w-full py-4 rounded-xl font-bold text-base bg-slate-200 text-slate-600 cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {t('experts.form.submitButton')}
                </button>
                <p className="text-xs text-center text-slate-500">
                  {t('experts.form.comingSoonHint', 'Estamos habilitando nuestra agenda de mentores certificados. Muy pronto podrás reservar tu sesión aquí.')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
