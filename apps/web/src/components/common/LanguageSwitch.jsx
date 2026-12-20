import { Globe } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '../../context/LocaleStore'

export default function LanguageSwitch({ variant = 'light', className = '', onSelect }) {
  const { locale, setLocale, canUserOverride, savingLocale } = useLocale()
  const { t } = useTranslation('common')

  if (!canUserOverride) return null

  const handleSelect = (next) => {
    setLocale(next)
    onSelect?.(next)
  }

  const isDark = variant === 'dark'
  const wrapCls = isDark
    ? 'inline-flex items-center gap-0.5 sm:gap-1 rounded-full border border-white/25 bg-white/10 p-0.5 text-white backdrop-blur-sm'
    : 'inline-flex items-center gap-0.5 sm:gap-1 rounded-full border border-slate-200 bg-slate-100/90 p-0.5 text-slate-700'

  const btnCls = (active) => {
    if (isDark) {
      return active
        ? 'rounded-full bg-white px-2 py-0.5 text-[10px] sm:px-2.5 sm:py-1 sm:text-[11px] font-bold text-[#0B1F36] shadow-sm transition'
        : 'rounded-full px-2 py-0.5 text-[10px] sm:px-2.5 sm:py-1 sm:text-[11px] font-semibold text-white/80 hover:text-white transition cursor-pointer'
    }
    return active
      ? 'rounded-full bg-[#0B1F36] px-2 py-0.5 text-[10px] sm:px-2.5 sm:py-1 sm:text-[11px] font-bold text-white shadow-sm transition'
      : 'rounded-full px-2 py-0.5 text-[10px] sm:px-2.5 sm:py-1 sm:text-[11px] font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer'
  }

  return (
    <div
      role="group"
      aria-label={t('language.ariaLabel')}
      className={`${wrapCls} ${className}`}
    >
      <Globe
        size={13}
        weight="duotone"
        className={`ml-1.5 hidden sm:inline shrink-0 ${isDark ? 'text-white/80' : 'text-slate-500'}`}
      />
      <button
        type="button"
        disabled={savingLocale}
        aria-pressed={locale === 'es'}
        onClick={() => handleSelect('es')}
        className={btnCls(locale === 'es')}
      >
        {t('language.es')}
      </button>
      <button
        type="button"
        disabled={savingLocale}
        aria-pressed={locale === 'en'}
        onClick={() => handleSelect('en')}
        className={btnCls(locale === 'en')}
      >
        {t('language.en')}
      </button>
    </div>
  )
}
