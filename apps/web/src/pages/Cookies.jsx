// Política de Cookies — ELVIA® (Bilingüe ES / EN, alineada a nuestra arquitectura real sin rastreadores publicitarios)
import { Link } from 'react-router-dom'
import { ArrowLeft, Cookie, GlobeSimple } from '@phosphor-icons/react'
import { useLandingLocale } from '../features/landing/useLandingLocale'

const CONTENT = {
  es: {
    back: 'Volver al inicio',
    badge: 'Política de Cookies',
    title: 'Política de Cookies y Almacenamiento Local',
    updated: 'Última actualización: 01/12/2026',
    intro:
      'Esta Política explica cómo ELVIA® ("nosotros") utiliza cookies y almacenamiento local del navegador (localStorage / sessionStorage) de forma mínima, transparente y respetuosa con tu privacidad. Debe leerse junto con nuestra Política de Privacidad.',
    sections: [
      {
        num: '1',
        titulo: '¿Qué son las cookies y el almacenamiento local?',
        body: [
          'Son pequeños registros que el navegador guarda de forma segura en tu dispositivo para mantener tu sesión iniciada, proteger tu cuenta contra accesos indebidos y recordar preferencias básicas de idioma o interfaz.',
        ],
      },
      {
        num: '2',
        titulo: 'Cookies y almacenamiento estrictamente necesarios',
        bullets: [
          'Autenticación y sesión segura (Supabase Auth y tokens de acceso).',
          'Protección perimetral y anti-bot en formularios de acceso (Cloudflare Turnstile).',
          'Flujos críticos de seguridad como recuperación de contraseña (sessionStorage) y verificación de doble factor (MFA).',
        ],
        note: 'Sin estos mecanismos esenciales la plataforma no puede autenticar sesiones ni operar de forma segura.',
      },
      {
        num: '3',
        titulo: 'Preferencias funcionales',
        bullets: [
          'Idioma elegido en la plataforma (ES / EN).',
          'Preferencia de audio del Simulador de Entrevistas (silenciado o voz activa).',
          'Registro de tu elección en el aviso de cookies.',
        ],
      },
      {
        num: '4',
        titulo: 'Analítica respetuosa con la privacidad (cero cookies publicitarias)',
        body: [
          'ELVIA® utiliza Cloudflare Web Analytics para medir rendimiento y disponibilidad de forma agregada, sin cookies de seguimiento, sin fingerprinting y sin recopilar datos personales (PII).',
          'NO instalamos píxeles de publicidad, retargeting ni redes de anuncios de terceros (como Meta Pixel o Google Ads), ni compartimos tu navegación con intermediarios comerciales.',
        ],
      },
      {
        num: '5',
        titulo: 'Cómo gestionar o eliminar el almacenamiento',
        body: [
          'Puedes administrar tu preferencia desde el aviso inicial de ELVIA® y también borrar o bloquear cookies y almacenamiento local en cualquier momento desde la configuración de tu navegador (Chrome, Edge, Safari o Firefox).',
        ],
      },
      {
        num: '6',
        titulo: 'Cambios y contacto',
        body: [
          'Si actualizamos esta política, publicaremos la nueva fecha de vigencia en esta página.',
          'Contacto: privacidad@elvia.lat · soporte@elvia.lat · www.elvia.lat',
        ],
      },
    ],
    footerRights: 'Todos los derechos reservados',
  },
  en: {
    back: 'Back to home',
    badge: 'Cookie Policy',
    title: 'Cookie & Local Storage Policy',
    updated: 'Last updated: December 1, 2026',
    intro:
      'This Policy explains how ELVIA® ("we") uses cookies and browser storage (localStorage / sessionStorage) in a minimal, transparent, privacy-first manner. It should be read alongside our Privacy Policy.',
    sections: [
      {
        num: '1',
        titulo: 'What are cookies and local storage?',
        body: [
          'They are small records stored securely by your browser to keep your session authenticated, protect accounts against automated abuse, and remember basic interface or language preferences.',
        ],
      },
      {
        num: '2',
        titulo: 'Strictly Necessary Cookies & Storage',
        bullets: [
          'Account login and secure session tokens (Supabase Auth).',
          'Perimeter security and anti-bot protection on authentication forms (Cloudflare Turnstile).',
          'Critical security flows such as password recovery (sessionStorage) and Two-Factor Authentication (TOTP MFA).',
        ],
        note: 'Without these essential mechanisms, ELVIA® cannot authenticate sessions or operate securely.',
      },
      {
        num: '3',
        titulo: 'Functional Preferences',
        bullets: [
          'Selected display language (ES / EN).',
          'Interview Simulator audio mute/unmute preference.',
          'Saved cookie consent choice.',
        ],
      },
      {
        num: '4',
        titulo: 'Privacy-First Analytics (Zero Advertising Trackers)',
        body: [
          'ELVIA® uses Cloudflare Web Analytics to measure aggregate site reliability and performance—without tracking cookies, without cross-site fingerprinting, and without collecting Personal Identifiable Information (PII).',
          'We do NOT deploy advertising pixels, retargeting scripts, or third-party ad networks (such as Meta Pixel or Google Ads), and we never sell or share browsing activity.',
        ],
      },
      {
        num: '5',
        titulo: 'How to Manage or Clear Browser Storage',
        body: [
          'You can choose your preference in the ELVIA® cookie banner and clear or block cookies and local storage at any time through your browser settings (Chrome, Edge, Safari, or Firefox).',
        ],
      },
      {
        num: '6',
        titulo: 'Updates & Contact',
        body: [
          'Whenever we update this policy, we revise the "Last updated" date at the top of this page.',
          'Contact: privacidad@elvia.lat · soporte@elvia.lat · www.elvia.lat',
        ],
      },
    ],
    footerRights: 'All rights reserved',
  },
}

export default function Cookies() {
  const { lang, setLang } = useLandingLocale()
  const c = CONTENT[lang] || CONTENT.es

  return (
    <div className="min-h-screen bg-[#F5F8FC]">
      <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#0B1F36] transition-colors">
            <ArrowLeft size={16} weight="bold" />
            {c.back}
          </Link>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 p-0.5" role="group" aria-label="Language">
              <GlobeSimple size={13} className="text-[#0891B2] ml-2 mr-1 hidden sm:inline" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLang('es')}
                aria-pressed={lang === 'es'}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                  lang === 'es' ? 'bg-[#0B1F36] text-white' : 'text-slate-600 hover:text-[#0B1F36]'
                }`}
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                  lang === 'en' ? 'bg-[#0B1F36] text-white' : 'text-slate-600 hover:text-[#0B1F36]'
                }`}
              >
                EN
              </button>
            </div>
            <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA®" className="h-8 w-auto object-contain" />
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-teal-50 border border-teal-200 px-4 py-1.5 rounded-full mb-4">
            <Cookie size={17} weight="duotone" className="text-[#0891B2]" />
            <span className="text-xs font-bold uppercase tracking-widest text-[#0891B2]">{c.badge}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0B1F36] mb-2">{c.title}</h1>
          <p className="text-xs sm:text-sm text-slate-500">{c.updated}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 mb-6 shadow-xs">
          <p className="text-sm text-slate-600 leading-relaxed">{c.intro}</p>
        </div>

        <div className="space-y-4">
          {c.sections.map((sec) => (
            <div key={sec.num} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100 bg-slate-50/70">
                <span className="flex items-center justify-center w-7 h-7 rounded-full bg-[#0B1F36] text-[#14B8C4] text-xs font-bold shrink-0">
                  {sec.num}
                </span>
                <h2 className="font-bold text-[#0B1F36]">{sec.titulo}</h2>
              </div>

              <div className="px-6 py-5 space-y-3 text-sm text-slate-600 leading-relaxed">
                {sec.body && sec.body.map((p, i) => <p key={i}>{p}</p>)}
                {sec.bullets && (
                  <ul className="list-disc pl-5 space-y-1.5">
                    {sec.bullets.map((b, i) => <li key={i}>{b}</li>)}
                  </ul>
                )}
                {sec.note && <p className="italic text-xs text-slate-500">{sec.note}</p>}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 text-center text-xs text-slate-400 border-t border-slate-200 pt-6">
          <p>© {new Date().getFullYear()} ELVIA® · {c.footerRights} · privacidad@elvia.lat</p>
        </div>
      </div>
    </div>
  )
}
