import { useTranslation } from 'react-i18next'

export default function BotonesDescarga({ id, descargando, onDescargar, soloSiOptimizado = false, score = null }) {
  const { t } = useTranslation('cv')
  if (soloSiOptimizado && score !== null && score < 75) {
    return (
      <span className="text-xs text-gray-400 italic">
        {t('documents.downloadUnavailable', 'No disponible (compatibilidad < 75%)')}
      </span>
    )
  }
  return (
    <div className="flex gap-2 shrink-0">
      <button onClick={() => onDescargar(id, 'pdf')} disabled={!!descargando[id]}
        className="text-xs border border-gray-300 text-gray-600 hover:border-primary hover:text-primary rounded-lg px-3 py-1.5 transition-colors disabled:opacity-50">
        {descargando[id] === 'pdf' ? '...' : t('common.downloadPdfShort', '↓ PDF')}
      </button>
      <button onClick={() => onDescargar(id, 'word')} disabled={!!descargando[id]}
        className="text-xs border border-gray-300 text-gray-600 hover:border-primary hover:text-primary rounded-lg px-3 py-1.5 transition-colors disabled:opacity-50">
        {descargando[id] === 'word' ? '...' : t('common.downloadWordShort', '↓ Word')}
      </button>
    </div>
  )
}
