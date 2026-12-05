// features/cv/components/WizardModals.jsx
// Modales de pie del wizard: placeholder sin reemplazar, confirmación de idioma y cancelar.
// Extraído verbatim desde pages/CVDesdeCero.jsx (Fase 3).
import { Warning, UploadSimple } from '@phosphor-icons/react'
import { Trans, useTranslation } from 'react-i18next'
import { useCVWizard } from '../CVWizardContext'

export default function WizardModals() {
  const { t } = useTranslation('cv')
  const {
    alertaPlaceholder, setAlertaPlaceholder,
    alertaIdioma, setAlertaIdioma, cvIdioma, generarCV,
    showCancelModal, setShowCancelModal, modoForzado, user, navigate,
  } = useCVWizard()
  const langLabel = cvIdioma
    ? t(`languages.${cvIdioma}`, cvIdioma.toUpperCase())
    : ''
  return (
    <>
      {/* ── Modal: placeholder sin reemplazar ────────────────────────────── */}
      {alertaPlaceholder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-7">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                <Warning size={22} weight="duotone" className="text-amber-500" />
              </div>
              <h3 className="text-base font-bold text-slate-800">{t('wizard.modals.placeholder.title', 'Marcadores sin completar')}</h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              <Trans
                i18nKey="cv:wizard.modals.placeholder.body"
                defaults="El texto contiene marcadores sin completar (como <code1>[X%]</code1> o <code2>[#]</code2>). Reemplázalos con valores reales o elimínalos antes de aplicar."
                components={{
                  code1: <code className="bg-amber-50 text-amber-700 font-mono text-xs px-1.5 py-0.5 rounded" />,
                  code2: <code className="bg-amber-50 text-amber-700 font-mono text-xs px-1.5 py-0.5 rounded" />,
                }}
              />
            </p>
            <button
              onClick={() => setAlertaPlaceholder(false)}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              {t('wizard.modals.placeholder.understood', 'Entendido')}
            </button>
          </div>
        </div>
      )}

      {/* ── Modal confirmación de idioma antes de generar ─────────────────── */}
      {alertaIdioma && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-7">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                <Warning size={20} weight="duotone" className="text-amber-500" />
              </div>
              <h3 className="text-base font-bold text-slate-800">{t('wizard.modals.languageConfirm.title', 'CV en otro idioma')}</h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              <Trans
                i18nKey="cv:wizard.modals.languageConfirm.body"
                defaults="Detectamos que tu CV está redactado en <strong>{{lang}}</strong>. El CV generado saldrá en ese idioma. ¿Confirmas o prefieres generarlo en español?"
                values={{ lang: langLabel }}
                components={{ strong: <strong /> }}
              />
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => generarCV('es')}
                className="py-2.5 rounded-xl border-2 border-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-50 transition-colors cursor-pointer">
                {t('wizard.modals.languageConfirm.generateSpanish', 'Generar en español')}
              </button>
              <button
                onClick={() => generarCV(cvIdioma)}
                className="py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-bold transition-colors cursor-pointer">
                {t('wizard.modals.languageConfirm.continueInLang', { lang: langLabel, defaultValue: `Continuar en ${langLabel}` })}
              </button>
            </div>
            <button onClick={() => setAlertaIdioma(false)}
              className="mt-3 w-full text-xs text-slate-400 hover:text-slate-600 cursor-pointer">
              {t('common.cancel', 'Cancelar')}
            </button>
          </div>
        </div>
      )}

      {/* ── Modal cancelar wizard ────────────────────────────────────────────── */}
      {showCancelModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-7">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                <Warning size={20} weight="fill" className="text-amber-600" />
              </div>
              <h3 className="text-base font-black text-slate-800">{t('wizard.modals.cancel.title', '¿Salir del formulario?')}</h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              {modoForzado === 'upload'
                ? t('wizard.modals.cancel.bodyUpload', 'Perderás el progreso de optimización de este CV. Puedes volver al pilar Optimizador de CV y subir un CV distinto cuando quieras.')
                : t('wizard.modals.cancel.bodyScratch', 'Perderás lo que llevas escrito en este CV desde cero. Si ya tienes un CV listo, puedes subirlo desde el pilar Optimizador de CV y dejar que ELVIA lo trabaje por ti.')}
            </p>
            <div className="flex flex-col gap-2">
              {modoForzado !== 'upload' && (
                <button
                  onClick={() => {
                    if (user) sessionStorage.removeItem(`cv_draft_${user.id}`)
                    setShowCancelModal(false)
                    navigate('/cv-desde-cero', { state: { mode: 'upload' }, replace: true })
                  }}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <UploadSimple size={14} weight="bold" /> {t('wizard.modals.cancel.exitAndUpload', 'Salir y subir mi CV')}
                </button>
              )}
              <button
                onClick={() => {
                  if (user) sessionStorage.removeItem(`cv_draft_${user.id}`)
                  setShowCancelModal(false)
                  navigate('/proyecto-laboral')
                }}
                className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-bold transition-colors cursor-pointer border border-rose-200"
              >
                {t('wizard.modals.cancel.exitWithoutSaving', 'Salir sin guardar')}
              </button>
              <button
                onClick={() => setShowCancelModal(false)}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-colors cursor-pointer"
              >
                {t('wizard.modals.cancel.backToForm', 'Volver al formulario')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
