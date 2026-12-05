// features/interview/components/EntrevistaHeader.jsx
// Header del simulador (+ botón Salir durante la entrevista).
import { useTranslation } from 'react-i18next'
import { ArrowLeft } from '@phosphor-icons/react'
import { useEntrevistaCtx } from '../EntrevistaContext'

export default function EntrevistaHeader() {
  const { t } = useTranslation('interview')
  const { paso, setConfirmSalir } = useEntrevistaCtx()
  return (
    <div className="flex items-start justify-between mb-8">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <h1 className="text-2xl font-bold text-gray-900">{t('header.title')}</h1>
        </div>
        <p className="text-sm text-gray-500">{t('header.subtitle')}</p>
      </div>
      {paso === 'entrevista' && (
        <button onClick={() => setConfirmSalir(true)}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 border border-gray-200 hover:border-red-300 rounded-xl px-3 py-2 transition-colors">
          <ArrowLeft size={13} weight="bold" /> {t('header.exit')}
        </button>
      )}
    </div>
  )
}
