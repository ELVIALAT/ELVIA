// pages/Landing2.jsx
// Landing pública de ELVIA (www.elvia.lat) — Sistema de Diseño v1.0 ("Calma Ejecutiva y Claridad Humana").
// Soporta 2 ediciones luminosas ('editorial' | 'executive'), 2 enfoques comerciales ('hr_corporate' | 'exec_transition')
// y previsualización inmediata por query params (?preview_edition=...&preview_focus=...).
// 0 llamadas directas a Supabase aquí (todo encapsulado en features/landing/api.js).
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import {
  landingApi,
  DEFAULT_LANDING_EXPERIENCE,
  VALID_LANDING_EDITIONS,
  VALID_LANDING_FOCUSES,
  normalizeLandingExperienceFromRows,
  normalizeLandingExperiencePayload,
} from '../features/landing/api'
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
  const location = useLocation()
  const { user } = useAuth()
  const { perfil } = useProfile()
  const { lang, setLang, t } = useLandingLocale()

  const onboardingIncompleto = Boolean(user && !perfil?.nombre1)

  const [dbExperience, setDbExperience] = useState(DEFAULT_LANDING_EXPERIENCE)

  const previewOverrides = useMemo(() => {
    const rawSearch = location?.search || (typeof window !== 'undefined' ? window.location.search : '')
    const params = new URLSearchParams(rawSearch || '')
    const rawEdition = params.get('preview_edition')
    const rawFocus = params.get('preview_focus')
    return {
      edition: VALID_LANDING_EDITIONS.has(rawEdition) ? rawEdition : null,
      focus: VALID_LANDING_FOCUSES.has(rawFocus) ? rawFocus : null,
    }
  }, [location?.search])

  const edition = previewOverrides.edition || dbExperience.landing_edition || 'editorial'
  const focus = previewOverrides.focus || dbExperience.landing_focus || 'hr_corporate'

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
    const customTitle = lang === 'es' && dbExperience.seo_title ? dbExperience.seo_title : t.seo.title
    const customDesc = lang === 'es' && dbExperience.seo_meta_description
      ? dbExperience.seo_meta_description
      : t.seo.description

    document.title = customTitle
    const meta = document.querySelector('meta[name="description"]')
    if (meta) meta.setAttribute('content', customDesc)
  }, [lang, t.seo.title, t.seo.description, dbExperience.seo_title, dbExperience.seo_meta_description])

  useEffect(() => {
    let active = true
    landingApi.trackVisit?.()

    const loadExperience = async () => {
      try {
        if (typeof landingApi.getLandingExperience === 'function') {
          const exp = await landingApi.getLandingExperience()
          if (active && exp) {
            setDbExperience(normalizeLandingExperiencePayload(exp))
          }
          return
        }
        if (typeof landingApi.getLandingConfig === 'function') {
          const rows = await landingApi.getLandingConfig()
          if (active && Array.isArray(rows) && rows.length > 0) {
            setDbExperience(normalizeLandingExperienceFromRows(rows))
          }
        }
      } catch {
        // Mantiene defaults seguros ('editorial' + 'hr_corporate')
      }
    }

    loadExperience()
    return () => {
      active = false
    }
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

  const canvasClass = edition === 'executive' ? 'bg-[#F4F8FB]' : 'bg-[#FAF9F6]'

  return (
    <div
      data-landing-edition={edition}
      data-landing-focus={focus}
      className={`min-h-screen ${canvasClass} font-sans text-[#0B1F36] antialiased selection:bg-[#EBF8F8] selection:text-[#0B1F36] relative overflow-x-clip`}
    >
      <NavLanding
        user={user}
        navigate={navigate}
        lang={lang}
        setLang={setLang}
        t={t}
        edition={edition}
      />

      {onboardingIncompleto && <BannerOnboarding navigate={navigate} />}

      <main>
        <HeroSection t={t} edition={edition} focus={focus} />
        <StatsStrip t={t} edition={edition} />
        <ComparativaSection t={t} edition={edition} />
        <SuiteHerramientasSection t={t} lang={lang} edition={edition} />
        <MentorExpertoSection t={t} edition={edition} />
        <ComunidadSection t={t} edition={edition} />
        <AudienciasSection
          t={t}
          edition={edition}
          onSelectTipo={(tipo) => setContactoForm((prev) => ({ ...prev, tipo }))}
        />
        <SeguridadSection t={t} edition={edition} />
        <ContactoComercial
          t={t}
          edition={edition}
          contactoForm={contactoForm}
          setContactoForm={setContactoForm}
          contactoEnviando={contactoEnviando}
          contactoEnviado={contactoEnviado}
          contactoError={contactoError}
          enviarContactoComercial={enviarContactoComercial}
          onResetEnviado={() => setContactoEnviado(false)}
        />
      </main>

      <FooterLanding t={t} edition={edition} />
    </div>
  )
}
