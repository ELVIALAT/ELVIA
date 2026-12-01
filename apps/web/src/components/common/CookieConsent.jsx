// components/common/CookieConsent.jsx
// Aviso de cookies bilingüe (ES / EN) sincronizado con el selector de idioma de ELVIA®
// y fiel a nuestra arquitectura real (cookies esenciales + analítica sin PII, cero ad trackers).
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Cookie, X } from '@phosphor-icons/react'
import { STORAGE_KEY, detectBrowserLang } from '../../features/landing/useLandingLocale'

const COPY = {
  es: {
    title: 'Cookies y privacidad',
    body: 'Usamos cookies esenciales para seguridad, sesión y preferencias de idioma, sin rastreadores publicitarios de terceros. Consulta los detalles en nuestra',
    link: 'Política de Cookies',
    decline: 'Solo esenciales',
    accept: 'Aceptar',
  },
  en: {
    title: 'Cookies & privacy',
    body: 'We use essential cookies for security, session authentication, and language preferences—with zero third-party ad trackers. Read more in our',
    link: 'Cookie Policy',
    decline: 'Essential only',
    accept: 'Accept',
  },
}

function readLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'es' || saved === 'en') return saved
  } catch { /* noop */ }
  return detectBrowserLang() || 'es'
}

export default function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false)
  const [lang, setLang] = useState(readLang)

  useEffect(() => {
    const consent = localStorage.getItem('elvia_cookie_consent')
    if (!consent) {
      const timer = setTimeout(() => setIsVisible(true), 1500)
      return () => clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    const onLangChange = (e) => {
      const next = e?.detail || readLang()
      if (next === 'es' || next === 'en') setLang(next)
    }
    window.addEventListener('elvia-lang-change', onLangChange)
    return () => window.removeEventListener('elvia-lang-change', onLangChange)
  }, [])

  const handleAccept = () => {
    localStorage.setItem('elvia_cookie_consent', 'accepted')
    setIsVisible(false)
  }

  const handleDecline = () => {
    localStorage.setItem('elvia_cookie_consent', 'declined')
    setIsVisible(false)
  }

  if (!isVisible) return null
  const c = COPY[lang] || COPY.es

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
                {c.title}
              </h3>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-3xl">
                {c.body}{' '}
                <Link
                  to="/cookies"
                  className="underline underline-offset-4 font-semibold text-[#5eead4] hover:text-white transition-colors"
                >
                  {c.link}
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
              {c.decline}
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="flex-1 md:flex-none px-6 py-2 text-xs font-bold bg-[#14B8C4] text-[#0B1F36] hover:bg-[#22d3ee] rounded-xl shadow-sm transition-colors"
            >
              {c.accept}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsVisible(false)}
            aria-label="Cerrar"
            className="absolute top-3 right-3 text-slate-400 hover:text-white transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
