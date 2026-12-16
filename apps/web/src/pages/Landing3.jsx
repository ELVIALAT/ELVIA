// pages/Landing3.jsx
// Landing pública oficial de ELVIA (www.elvia.lat): integra las capacidades reales de ELVIA
// (Rueda Orbital, Diferenciales 3 vistas, Valor Consolidado 4 pilares, Seguridad, Contacto y Bot)
// bajo dirección de arte editorial orgánico con tarjetas apiladas y difuminado progresivo al scroll,
// 100 % en paleta ELVIA (#FFFFFF, #F4F8FB, #0B1F36, #00B4B8 — cero crema).
// 0 llamadas directas a Supabase aquí (todo encapsulado en features/landing/api.js).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import {
  landingApi,
  DEFAULT_LANDING_EXPERIENCE,
  normalizeLandingExperienceFromRows,
  normalizeLandingExperiencePayload,
} from '../features/landing/api'
import { useLandingLocale } from '../features/landing/useLandingLocale'

import NavLanding from '../features/landing/components/NavLanding'
import BannerOnboarding from '../features/landing/components/BannerOnboarding'
import ElviaContactBot from '../features/landing/components/ElviaContactBot'
import FooterLanding from '../features/landing/components/FooterLanding'

import { LANDING_V3_COPY, applyV3BrandTerms } from '../features/landing-v3/i18n'
import StickyCardLayer from '../features/landing-v3/components/StickyCardLayer'
import HeroV3 from '../features/landing-v3/components/HeroV3'
import ProgramRouteV3 from '../features/landing-v3/components/ProgramRouteV3'
import OrbitSuiteV3 from '../features/landing-v3/components/OrbitSuiteV3'
import DiferencialesV3 from '../features/landing-v3/components/DiferencialesV3'
import ValorConsolidadoV3 from '../features/landing-v3/components/ValorConsolidadoV3'
import PerspectivesV3 from '../features/landing-v3/components/PerspectivesV3'
import SeguridadV3 from '../features/landing-v3/components/SeguridadV3'
import ContactoV3 from '../features/landing-v3/components/ContactoV3'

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

export default function Landing3() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const { perfil } = useProfile()
  const { lang, setLang, t } = useLandingLocale()

  const onboardingIncompleto = Boolean(user && !perfil?.nombre1)
  const v3Copy = lang === 'en' ? LANDING_V3_COPY.en : LANDING_V3_COPY.es
  const tV3 = useMemo(() => applyV3BrandTerms(t), [t])
  const [dbExperience, setDbExperience] = useState(DEFAULT_LANDING_EXPERIENCE)
  const [valorTab, setValorTab] = useState(() => resolveValorTabFromHash(location?.hash) || 'metodo')
  const [heroSentinelHeight, setHeroSentinelHeight] = useState(920)
  const heroMeasureRef = useRef(null)

  useEffect(() => {
    const node = heroMeasureRef.current
    if (!node || typeof ResizeObserver === 'undefined') return undefined
    const update = () => {
      const h = node.offsetHeight
      if (h > 0) setHeroSentinelHeight(Math.max(400, h - 48))
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(node)
    return () => ro.disconnect()
  }, [])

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

  const [contactoEnviando, setContactoEnviando] = useState(false)
  const [contactoEnviado, setContactoEnviado] = useState(false)
  const [contactoError, setContactoError] = useState('')

  useEffect(() => {
    const mapped = resolveValorTabFromHash(location?.hash)
    if (mapped) setValorTab(mapped)
  }, [location?.hash])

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

  useEffect(() => {
    const customTitle = lang === 'es' && dbExperience.seo_title ? dbExperience.seo_title : tV3.seo.title
    const customDesc = lang === 'es' && dbExperience.seo_meta_description
      ? dbExperience.seo_meta_description
      : tV3.seo.description

    document.title = customTitle
    const meta = document.querySelector('meta[name="description"]')
    if (meta) meta.setAttribute('content', customDesc)
  }, [lang, tV3.seo.title, tV3.seo.description, dbExperience.seo_title, dbExperience.seo_meta_description])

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
        // Mantiene defaults seguros
      }
    }

    loadExperience()
    return () => {
      active = false
    }
  }, [])

  const handleNavigateSection = useCallback((href) => {
    const mapped = resolveValorTabFromHash(href)
    if (mapped) {
      setValorTab(mapped)
      document.getElementById('anchor-valor-elvia')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
      return
    }
    const clean = String(href || '').replace(/^#/, '')
    const anchorTarget = document.getElementById(`anchor-${clean}`) || document.getElementById(clean)
    anchorTarget?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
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
      setContactoError(tV3.contacto.errorRequired)
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactoForm.email.trim())) {
      setContactoError(tV3.contacto.errorInvalidEmail || tV3.contacto.errorRequired)
      return
    }
    const isCompany = contactoForm.tipo === 'Compañía'
    if (!quickBot && isCompany && !contactoForm.contratarProximos3Meses) {
      setContactoError(tV3.contacto.errorIntentRequired)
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
      setContactoError(tV3.contacto.errorCompanyQualifying)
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
      setContactoError(tV3.contacto.errorSend)
    } finally {
      setContactoEnviando(false)
    }
  }

  return (
    <div
      data-landing-edition="v3"
      className="min-h-screen bg-[#0B1F36] font-sans text-[#0B1F36] antialiased selection:bg-[#EBF8F8] selection:text-[#0B1F36] relative overflow-x-clip"
    >
      <NavLanding
        user={user}
        navigate={navigate}
        lang={lang}
        setLang={setLang}
        t={tV3}
        edition="executive"
        onNavigateSection={handleNavigateSection}
      />

      {onboardingIncompleto && <BannerOnboarding navigate={navigate} />}

      <main className="relative z-10">
        {/* Centinela no-sticky calibrado a la altura real del Hero para que NavLanding cambie oscuro -> claro justo al llegar la tarjeta 2 */}
        <div
          id="landing-hero"
          aria-hidden="true"
          style={{ height: `${heroSentinelHeight}px` }}
          className="pointer-events-none absolute top-0 left-0 right-0"
        />

        {/* 1. Hero institucional (#0B1F36) */}
        <StickyCardLayer zIndex={1} roundedTop={false} bgClass="bg-[#0B1F36]">
          <div ref={heroMeasureRef}>
            <HeroV3 copy={v3Copy} onNavigate={handleNavigateSection} />
          </div>
        </StickyCardLayer>

        {/* 2. Ruta escalonada en 3 etapas (#F4F8FB) que desliza sobre Hero */}
        <span id="anchor-programa-v3" className="block h-0 scroll-mt-20" aria-hidden="true" />
        <StickyCardLayer zIndex={2} bgClass="bg-[#F4F8FB]">
          <ProgramRouteV3 copy={v3Copy} />
        </StickyCardLayer>

        {/* 3. Rueda Orbital interactiva de 11 capacidades (#0B1F36) */}
        <span id="anchor-solucion" className="block h-0 scroll-mt-20" aria-hidden="true" />
        <StickyCardLayer zIndex={3} bgClass="bg-[#0B1F36]">
          <OrbitSuiteV3 t={tV3} />
        </StickyCardLayer>

        {/* 4. Tres vistas diferenciales (#FFFFFF) con auto-rotación en Caminos */}
        <span id="anchor-plataforma-preview" className="block h-0 scroll-mt-20" aria-hidden="true" />
        <StickyCardLayer zIndex={4} bgClass="bg-white">
          <DiferencialesV3 t={tV3.diffPreview} routesControl={v3Copy.routesControl} />
        </StickyCardLayer>

        {/* 5. Valor Consolidado 4 pilares (#F4F8FB) con Marca empleadora compacta y retrato orgánico en Mentores */}
        <span id="anchor-valor-elvia" className="block h-0 scroll-mt-20" aria-hidden="true" />
        <StickyCardLayer zIndex={5} bgClass="bg-[#F4F8FB]">
          <ValorConsolidadoV3
            t={tV3}
            activeTab={valorTab}
            onTabChange={setValorTab}
            showKpiSources={false}
            prominentEsg
          />
        </StickyCardLayer>

        {/* 6. Tres perspectivas reales (#FFFFFF) con retratos Soul 2.0 en marcos orgánicos */}
        <span id="anchor-perspectivas-v3" className="block h-0 scroll-mt-20" aria-hidden="true" />
        <StickyCardLayer zIndex={6} bgClass="bg-white">
          <PerspectivesV3 copy={v3Copy} />
        </StickyCardLayer>

        {/* 7. Confidencialidad en lenguaje humano (#0B1F36, bordes redondeados amplios; no-sticky para que NavLanding vuelva a claro al llegar Contacto) */}
        <span id="anchor-seguridad" className="block h-0 scroll-mt-20" aria-hidden="true" />
        <StickyCardLayer zIndex={7} sticky={false} bgClass="bg-[#0B1F36]">
          <div className="pt-4 pb-14 sm:pb-20">
            <SeguridadV3 t={tV3} />
          </div>
        </StickyCardLayer>

        {/* 8. Hoja final opaca: Activa el portal + Contacto compacto + Video Flow + Footer */}
        <span id="anchor-contacto-comercial" className="block h-0 scroll-mt-20" aria-hidden="true" />
        <div
          data-sticky-deck-card="true"
          className="relative z-[8] bg-[#F4F8FB] rounded-t-[44px] sm:rounded-t-[72px] lg:rounded-t-[96px] -mt-8 lg:-mt-12 shadow-[0_-24px_60px_-20px_rgba(3,29,72,0.28)] overflow-hidden"
        >
          <ContactoV3
            lang={lang}
            t={tV3}
            contactoForm={contactoForm}
            setContactoForm={setContactoForm}
            contactoEnviando={contactoEnviando}
            contactoEnviado={contactoEnviado}
            contactoError={contactoError}
            enviarContactoComercial={enviarContactoComercial}
            onResetEnviado={() => setContactoEnviado(false)}
          />
          <FooterLanding t={tV3} edition="executive" />
        </div>
      </main>

      <ElviaContactBot
        t={tV3}
        edition="executive"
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
