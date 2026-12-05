// Pie de página
import { useTranslation } from 'react-i18next'

export default function Footer() {
  const { t } = useTranslation('modules')
  return (
    <footer className="bg-white border-t border-gray-200 mt-auto">
      <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-gray-500">
        <p>{t('common.footer.copyright', { year: new Date().getFullYear() })}</p>
        <div className="flex gap-4">
          <a href="#" className="hover:text-primary transition-colors">{t('common.footer.terms')}</a>
          <a href="#" className="hover:text-primary transition-colors">{t('common.footer.privacy')}</a>
        </div>
      </div>
    </footer>
  )
}
