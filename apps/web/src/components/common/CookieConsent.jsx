// components/common/CookieConsent.jsx
// Aviso de cookies bilingüe (ES / EN) sincronizado con el selector de idioma de ELVIA
// y fiel a nuestra arquitectura real (cookies esenciales + analítica sin PII, cero ad trackers).
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Cookie, X } from '@phosphor-icons/react'
import { STORAGE_KEY, detectBrowserLang } from '../../features/landing/useLandingLocale'

function readLang(i18nLang) {
  if (i18nLang === 'es' || i18nLang === 'en') return i18nLang
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'es' || saved === 'en') return saved
  } catch { /* noop */ }
  return detectBrowserLang() || 'es'
}

export default function CookieConsent() {
  const { t, i18n } = useTranslation('modules')
  const [isVisible, setIsVisible] = useState(false)
  const [lang, setLang] = useState(() => readLang(i18n.language))

  useEffect(() => {
    const consent = localStorage.getItem('elvia_cookie_consent')
    if (!consent) {
      const timer = setTimeout(() => setIsVisible(true), 1500)
      return () => clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    if (i18n.language === 'es' || i18n.language === 'en') {
      setLang(i18n.language)
    }
  }, [i18n.language])

  useEffect(() => {
    const onLangChange = (e) => {
      const next = e?.detail || readLang(i18n.language)
      if (next === 'es' || next === 'en') setLang(next)
    }
    window.addEventListener('elvia-lang-change', onLangChange)
    return () => window.removeEventListener('elvia-lang-change', onLangChange)
  }, [i18n.language])

  const handleAccept = () => {
    localStorage.setItem('elvia_cookie_consent', 'accepted')
    setIsVisible(false)
  }

  const handleDecline = () => {
    localStorage.setItem('elvia_cookie_consent', 'declined')
    setIsVisible(false)
  }

  if (!isVisible) return null

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[100] p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        <div className="relative bg-[#0B1F36]/95 border border-white/15 shadow-2xl rounded-2xl p-4 md:p-5 flex flex-col md:flex-row items-center justify-between gap-4 backdrop-blur-xl">
          <div className="flex items-start gap-3.5 flex-1 pr-6 md:pr-0">
            <div className="p-2.5 rounded-xl bg-[#14B8C4]/15 hidden sm:block shrink-0">
              <Cookie size={22} className="text-[#14B8C4]" weight="duotone" />
            </div>
            <div className="space-y-1">
              <h3 className="text-white text-sm font-bold flex items-center gap-2">
                <Cookie size={18} className="sm:hidden text-[#14B8C4]" weight="duotone" />
                {t('common.cookieConsent.title', { lng: lang })}
              </h3>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-3xl">
                {t('common.cookieConsent.body', { lng: lang })}{' '}
                <Link
                  to="/cookies"
                  className="underline underline-offset-4 font-semibold text-[#5eead4] hover:text-white transition-colors"
                >
                  {t('common.cookieConsent.link', { lng: lang })}
                </Link>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0">
            <button
              type="button"
              onClick={handleDecline}
              className="flex-1 md:flex-none px-4 py-2 text-xs font-semibold text-slate-200 hover:text-white border border-white/20 hover:border-white/40 rounded-xl transition-colors"
            >
              {t('common.cookieConsent.decline', { lng: lang })}
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="flex-1 md:flex-none px-6 py-2 text-xs font-bold bg-[#14B8C4] text-[#0B1F36] hover:bg-[#22d3ee] rounded-xl shadow-sm transition-colors"
            >
              {t('common.cookieConsent.accept', { lng: lang })}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsVisible(false)}
            aria-label={t('common.cookieConsent.closeAria', { lng: lang })}
            className="absolute top-3 right-3 text-slate-400 hover:text-white transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
