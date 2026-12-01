// pages/Landing2.jsx
// Landing pública V2 de ELVIA® (www.elvia.lat) — SaaS B2B Ejecutivo + i18n ES/EN sin PII.
// 0 llamadas directas a Supabase aquí (todo encapsulado en features/landing/api.js).
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useScroll, useSpring } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { landingApi } from '../features/landing/api'
import { useLandingLocale } from '../features/landing/useLandingLocale'

import NavLanding from '../features/landing/components/NavLanding'
import BannerOnboarding from '../features/landing/components/BannerOnboarding'
import HeroSection from '../features/landing/components/HeroSection'
import StatsStrip from '../features/landing/components/StatsStrip'
import ComparativaSection from '../features/landing/components/ComparativaSection'
import SuiteHerramientasSection from '../features/landing/components/SuiteHerramientasSection'
import MentorExpertoSection from '../features/landing/components/MentorExpertoSection'
import ComunidadSection from '../features/landing/components/ComunidadSection'
import AudienciasSection from '../features/landing/components/AudienciasSection'
import SeguridadSection from '../features/landing/components/SeguridadSection'
import ContactoComercial from '../features/landing/components/ContactoComercial'
import FooterLanding from '../features/landing/components/FooterLanding'

export default function Landing() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { perfil } = useProfile()
  const { lang, setLang, t } = useLandingLocale()

  const { scrollYProgress } = useScroll()
  const springScroll = useSpring(scrollYProgress, { stiffness: 110, damping: 30, restDelta: 0.001 })
  const onboardingIncompleto = Boolean(user && !perfil?.nombre1)

  const [contactoForm, setContactoForm] = useState({
    tipo: 'Empresa (B2B RRHH)',
    nombre: '',
    empresa: '',
    email: '',
    telefono: '',
    mensaje: '',
  })
  const [contactoEnviando, setContactoEnviando] = useState(false)
  const [contactoEnviado, setContactoEnviado] = useState(false)
  const [contactoError, setContactoError] = useState('')

  // Sincronizar SEO según idioma activo + overrides opcionales desde landing_config
  useEffect(() => {
    document.title = t.seo.title
    const meta = document.querySelector('meta[name="description"]')
    if (meta) meta.setAttribute('content', t.seo.description)
  }, [t.seo.title, t.seo.description])

  useEffect(() => {
    landingApi.trackVisit()
    landingApi.getLandingConfig().then((rows) => {
      if (!rows?.length) return
      const title = rows.find((c) => c.config_key === 'seo_title')?.config_value
      const desc = rows.find((c) => c.config_key === 'seo_meta_description')?.config_value
      if (lang === 'es' && title) document.title = title
      if (lang === 'es' && desc) {
        const meta = document.querySelector('meta[name="description"]')
        if (meta) meta.setAttribute('content', desc)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const enviarContactoComercial = async (e) => {
    e.preventDefault()
    setContactoError('')
    if (!contactoForm.nombre.trim() || !contactoForm.email.trim() || !contactoForm.empresa.trim()) {
      setContactoError(t.contacto.errorRequired)
      return
    }
    setContactoEnviando(true)
    try {
      const mensajeConContexto = `[${contactoForm.tipo} · Idioma: ${lang.toUpperCase()}]${
        contactoForm.mensaje.trim() ? `\n${contactoForm.mensaje.trim()}` : ''
      }`
      await landingApi.sendContactoComercial({
        nombre: contactoForm.nombre.trim(),
        empresa: contactoForm.empresa.trim(),
        email: contactoForm.email.trim(),
        telefono: contactoForm.telefono.trim(),
        mensaje: mensajeConContexto,
      })
      setContactoEnviado(true)
      setContactoForm((prev) => ({ ...prev, nombre: '', empresa: '', email: '', telefono: '', mensaje: '' }))
    } catch {
      setContactoError(t.contacto.errorSend)
    } finally {
      setContactoEnviando(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC] font-body text-slate-900 selection:bg-[#14B8C4]/25 relative overflow-x-hidden">
      {/* Barra de progreso superior en paleta oficial Navy → Cyan → Emerald */}
      <motion.div
        className="fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0B1F36] via-[#14B8C4] to-[#059669] z-[60] origin-left"
        style={{ scaleX: springScroll }}
      />

      <NavLanding user={user} navigate={navigate} lang={lang} setLang={setLang} t={t} />

      {onboardingIncompleto && <BannerOnboarding navigate={navigate} />}

      <main>
        <HeroSection t={t} />
        <StatsStrip t={t} />
        <ComparativaSection t={t} />
        <SuiteHerramientasSection t={t} lang={lang} />
        <MentorExpertoSection t={t} />
        <ComunidadSection t={t} />
        <AudienciasSection
          t={t}
          onSelectTipo={(tipo) => setContactoForm((prev) => ({ ...prev, tipo }))}
        />
        <SeguridadSection t={t} />
        <ContactoComercial
          t={t}
          contactoForm={contactoForm}
          setContactoForm={setContactoForm}
          contactoEnviando={contactoEnviando}
          contactoEnviado={contactoEnviado}
          contactoError={contactoError}
          enviarContactoComercial={enviarContactoComercial}
          onResetEnviado={() => setContactoEnviado(false)}
        />
      </main>

      <FooterLanding t={t} />
    </div>
  )
}
