// pages/Landing2.jsx
// Landing pública consolidada de ELVIA (www.elvia.lat) — Arquitectura de 5 Bloques Dinámicos ("Calma Ejecutiva y Claridad Humana").
// Soporta 2 ediciones luminosas ('editorial' | 'executive'), 2 enfoques comerciales ('hr_corporate' | 'exec_transition')
// y previsualización inmediata por query params (?preview_edition=...&preview_focus=...).
// 0 llamadas directas a Supabase aquí (todo encapsulado en features/landing/api.js).
import { useCallback, useEffect, useMemo, useState } from 'react'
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
import ExperienciaComprobadaSection from '../features/landing/components/ExperienciaComprobadaSection'
import SuiteHerramientasSection from '../features/landing/components/SuiteHerramientasSection'
import ValorConsolidadoSection from '../features/landing/components/ValorConsolidadoSection'
import PlataformaDiferencialesPreview from '../features/landing/components/PlataformaDiferencialesPreview'
import SeguridadSection from '../features/landing/components/SeguridadSection'
import ContactoComercial from '../features/landing/components/ContactoComercial'
import ElviaContactBot from '../features/landing/components/ElviaContactBot'
import FooterLanding from '../features/landing/components/FooterLanding'

function sanitizeReferralCode(raw) {
  if (typeof raw !== 'string') return ''
  const upper = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
  return upper.slice(0, 32)
}

function resolveValorTabFromHash(hash) {
  const clean = String(hash || '').replace(/^#/, '')
  if (clean === 'mentor-experto') return 'humano'
  if (clean === 'comunidad') return 'comunidad'
  if (clean === 'para-quien') return 'instituciones'
  return null
}

export default function Landing() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const { perfil } = useProfile()
  const { lang, setLang, t } = useLandingLocale()

  const onboardingIncompleto = Boolean(user && !perfil?.nombre1)

  const [dbExperience, setDbExperience] = useState(DEFAULT_LANDING_EXPERIENCE)
  const [valorTab, setValorTab] = useState(() => resolveValorTabFromHash(location?.hash) || 'metodo')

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

  const initialReferralCode = useMemo(() => {
    const rawSearch = location?.search || (typeof window !== 'undefined' ? window.location.search : '')
    const params = new URLSearchParams(rawSearch || '')
    return sanitizeReferralCode(params.get('ref') || '')
  }, [location?.search])

  const [contactoForm, setContactoForm] = useState({
    tipo: 'Compañía',
    nombre: '',
    empresa: '',
    email: '',
    telefono: '',
    contratarProximos3Meses: '',
    personas: '',
    cuando: '',
    niveles: [],
    codigoReferido: initialReferralCode,
    mensaje: '',
  })

  useEffect(() => {
    if (initialReferralCode) {
      setContactoForm((prev) =>
        prev.codigoReferido ? prev : { ...prev, codigoReferido: initialReferralCode }
      )
      if (String(location?.hash || '') === '#contacto-comercial') {
        document.getElementById('contacto-comercial')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
      }
    }
  }, [initialReferralCode, location?.hash])
  const [contactoEnviando, setContactoEnviando] = useState(false)
  const [contactoEnviado, setContactoEnviado] = useState(false)
  const [contactoError, setContactoError] = useState('')

  useEffect(() => {
    const mapped = resolveValorTabFromHash(location?.hash)
    if (mapped) setValorTab(mapped)
  }, [location?.hash])

  const handleNavigateSection = useCallback((href) => {
    const mapped = resolveValorTabFromHash(href)
    if (mapped) {
      setValorTab(mapped)
      document.getElementById('valor-elvia')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
      return
    }
    const id = String(href || '').replace(/^#/, '')
    document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }, [])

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

  const enviarContactoComercial = async (e, { quickBot = false } = {}) => {
    e.preventDefault()
    setContactoError('')
    if (
      !contactoForm.nombre.trim() ||
      !contactoForm.email.trim() ||
      !contactoForm.empresa.trim() ||
      !contactoForm.telefono.trim()
    ) {
      setContactoError(t.contacto.errorRequired)
      return
    }
    const isCompany = contactoForm.tipo === 'Compañía'
    if (!quickBot && isCompany && !contactoForm.contratarProximos3Meses) {
      setContactoError(t.contacto.errorIntentRequired)
      return
    }
    if (
      !quickBot &&
      isCompany &&
      contactoForm.contratarProximos3Meses === 'si' &&
      (!contactoForm.personas ||
        !contactoForm.cuando ||
        !Array.isArray(contactoForm.niveles) ||
        contactoForm.niveles.length === 0)
    ) {
      setContactoError(t.contacto.errorCompanyQualifying)
      return
    }
    setContactoEnviando(true)
    try {
      const detailLines = [`[${contactoForm.tipo} · Idioma: ${lang.toUpperCase()}]`]
      if (!quickBot && isCompany) {
        if (contactoForm.contratarProximos3Meses === 'no') {
          detailLines.push('Intención: Solo información (sin contratación en próximos 3 meses)')
        } else if (contactoForm.contratarProximos3Meses === 'si') {
          detailLines.push('Intención: Interesado en contratar en próximos 3 meses')
          detailLines.push(`Personas en reestructura/salidas: ${contactoForm.personas}`)
          detailLines.push(`Cuándo: ${contactoForm.cuando}`)
          detailLines.push(`Nivel jerárquico: ${contactoForm.niveles.join(', ')}`)
        }
      }
      const cleanReferral = sanitizeReferralCode(contactoForm.codigoReferido || '')
      if (cleanReferral) {
        detailLines.push(`Código de referido: ${cleanReferral}`)
      }
      if (contactoForm.mensaje.trim()) {
        detailLines.push(contactoForm.mensaje.trim())
      }
      await landingApi.sendContactoComercial({
        nombre: contactoForm.nombre.trim(),
        empresa: contactoForm.empresa.trim(),
        email: contactoForm.email.trim(),
        telefono: contactoForm.telefono.trim(),
        mensaje: detailLines.join('\n'),
        referral_code: cleanReferral,
      })
      setContactoEnviado(true)
      setContactoForm((prev) => ({
        ...prev,
        nombre: '',
        empresa: '',
        email: '',
        telefono: '',
        contratarProximos3Meses: '',
        personas: '',
        cuando: '',
        niveles: [],
        codigoReferido: '',
        mensaje: '',
      }))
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
        onNavigateSection={handleNavigateSection}
      />

      {onboardingIncompleto && <BannerOnboarding navigate={navigate} />}

      <main>
        {/* 1. Hero institucional sobre azul marino con cajas destacadas (Persona / Compañía + ESG) */}
        <HeroSection t={t} edition={edition} focus={focus} elevateValueBoxes />

        {/* 2. Rueda Orbital Interactiva centrada en Persona */}
        <SuiteHerramientasSection t={t} edition={edition} />

        {/* 3. Tres vistas diferenciales: Persona (Finanzas/Bienestar reales), Diferentes caminos de búsqueda y Portal RR. HH. + Indicador ELVIA */}
        <PlataformaDiferencialesPreview t={t.diffPreview} />

        {/* 4. Valor Consolidado (Marca empleadora sin fuentes externas + ESG prominente + Indicador ELVIA) */}
        <ValorConsolidadoSection
          t={t}
          edition={edition}
          activeTab={valorTab}
          onTabChange={setValorTab}
          showKpiSources={false}
          prominentEsg
        />

        {/* 5. Confidencialidad en Lenguaje Humano + Ficha Técnica Desplegable */}
        <SeguridadSection t={t} edition={edition} />

        {/* 6. Experiencia comprobada en campo compacta al cierre informativo antes del contacto */}
        <ExperienciaComprobadaSection t={t} edition={edition} compact />

        {/* 7. Activa el portal (3 pasos) + Formulario progresivo con Video Flow 1080p al costado */}
        <ContactoComercial
          lang={lang}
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

      <ElviaContactBot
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
    </div>
  )
}
