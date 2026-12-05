// Selector de idioma de salida del CV
import { useTranslation } from 'react-i18next'

const LANGUAGE_CODES = ['es', 'en', 'pt']

export default function LanguageSelector({ value, onChange }) {
  const { t } = useTranslation('modules')

  return (
    <div className="flex items-center gap-2">
      <label className="text-sm font-medium text-gray-700">{t('common.languageSelector.label')}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary"
      >
        <option value="">{t('common.languageSelector.detected')}</option>
        {LANGUAGE_CODES.map((code) => (
          <option key={code} value={code}>{t(`common.languageSelector.languages.${code}`)}</option>
        ))}
      </select>
    </div>
  )
}
