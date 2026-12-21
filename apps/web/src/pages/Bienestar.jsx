// Bienestar.jsx — Bienestar Emocional unificado en 2 pestañas (Mi Pulso de Hoy + Respiración y Recursos)
import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import FeatureLocked from '../components/common/FeatureLocked'
import HelpBadge from '../components/common/HelpBadge'
import { wellbeingApi } from '../features/wellbeing/api'
import {
  getTodayKey,
  getCurrentWeekKey,
  isLowWellbeing,
  getSupportSuggestion,
} from '../features/wellbeing/wellbeingHelpers'
import {
  Heart, Wind, BookOpen,
  CheckCircle, Smiley, SmileyMeh, SmileySad,
  SmileyAngry, SmileyBlank, SmileyNervous,
  ArrowRight, Lightbulb, SpinnerGap,
} from '@phosphor-icons/react'

const EMOCIONES = [
  { id: 'confiado',   bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-300', Icon: Smiley        },
  { id: 'motivado',   bg: 'bg-[#EBF8F8]',   text: 'text-[#007A7D]',   border: 'border-[#00B4B8]/40',Icon: Smiley        },
  { id: 'tranquilo',  bg: 'bg-teal-100',    text: 'text-teal-700',    border: 'border-teal-300',    Icon: SmileyBlank   },
  { id: 'cansado',    bg: 'bg-slate-100',   text: 'text-slate-600',   border: 'border-slate-300',   Icon: SmileyMeh     },
  { id: 'ansioso',    bg: 'bg-amber-100',   text: 'text-amber-700',   border: 'border-amber-300',   Icon: SmileyNervous },
  { id: 'frustrado',  bg: 'bg-orange-100',  text: 'text-orange-700',  border: 'border-orange-300',  Icon: SmileyAngry   },
  { id: 'triste',     bg: 'bg-rose-100',    text: 'text-rose-700',    border: 'border-rose-300',    Icon: SmileySad     },
]

const RADAR_EJES = [
  { id: 'energia',     color: 'text-amber-700',   bar: 'bg-amber-500'   },
  { id: 'confianza',   color: 'text-emerald-700', bar: 'bg-emerald-500' },
  { id: 'enfoque',     color: 'text-[#0B1F36]',   bar: 'bg-[#0B1F36]'   },
  { id: 'ansiedad',    color: 'text-orange-700',  bar: 'bg-orange-500'  },
  { id: 'resiliencia', color: 'text-[#007A7D]',   bar: 'bg-[#00B4B8]'   },
]

const RESPIRACIONES = [
  {
    id: '478',
    softBg: 'bg-[#F4F8FB]',
    secuencia: [
      { phase: 'inhale', ms: 4000, color: 'bg-[#0B1F36]' },
      { phase: 'hold',   ms: 7000, color: 'bg-[#007A7D]' },
      { phase: 'exhale', ms: 8000, color: 'bg-[#00B4B8]' },
    ],
  },
  {
    id: 'box',
    softBg: 'bg-[#EBF8F8]',
    secuencia: [
      { phase: 'inhale', ms: 4000, color: 'bg-[#007A7D]' },
      { phase: 'hold',   ms: 4000, color: 'bg-slate-500' },
      { phase: 'exhale', ms: 4000, color: 'bg-[#00B4B8]' },
      { phase: 'pause',  ms: 4000, color: 'bg-slate-400' },
    ],
  },
  {
    id: 'cardiaca',
    softBg: 'bg-emerald-50/70',
    secuencia: [
      { phase: 'inhale', ms: 5000, color: 'bg-emerald-600' },
      { phase: 'exhale', ms: 5000, color: 'bg-[#00B4B8]' },
    ],
  },
]

const TABS = [
  { id: 'pulso',    Icon: Heart },
  { id: 'recursos', Icon: Wind  },
]

// ─── Pestaña 1: Mi Pulso de Hoy (Check-in + Radar unificados) ───────────────

function MiPulsoDeHoy({ perfil, onSave, onOpenSupport }) {
  const { t, i18n } = useTranslation('modules')
  const today = getTodayKey()
  const week = getCurrentWeekKey()
  const checkins = perfil?.checkins || {}
  const todayCheckin = checkins[today] || null
  const currentRadar = perfil?.radar?.[week] || {}

  const [emocion, setEmocion] = useState(todayCheckin?.emocion || '')
  const [nota, setNota] = useState(todayCheckin?.nota || '')
  const [radarVals, setRadarVals] = useState(currentRadar)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setEmocion(perfil?.checkins?.[today]?.emocion || '')
    setNota(perfil?.checkins?.[today]?.nota || '')
    setRadarVals(perfil?.radar?.[week] || {})
  }, [perfil, today, week])

  const hasAnyValue = Boolean(emocion) || Object.keys(radarVals).some((k) => Number(radarVals[k]) > 0)

  const handleSave = async () => {
    if (!hasAnyValue || saving) return
    setSaving(true)
    const patch = {}
    if (emocion) {
      patch.checkins = {
        ...checkins,
        [today]: { emocion, nota, hora: new Date().toISOString() },
      }
    }
    if (Object.keys(radarVals).some((k) => Number(radarVals[k]) > 0)) {
      patch.radar = {
        ...(perfil?.radar || {}),
        [week]: radarVals,
      }
    }
    await onSave(patch)
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  const avg = RADAR_EJES.reduce((s, e) => s + (Number(radarVals[e.id]) || 0), 0) / RADAR_EJES.length
  const lowState = isLowWellbeing({ emocion, radar: radarVals })
  const suggestion = getSupportSuggestion({ emocion, radar: radarVals })

  const dateLocale = i18n.language === 'en' ? 'en-US' : 'es'
  const ultimos7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const key = getTodayKey(d)
    const label = i === 0
      ? t('wellbeing.checkin.today')
      : i === 1
        ? t('wellbeing.checkin.yesterday')
        : d.toLocaleDateString(dateLocale, { weekday: 'short' }).replace('.', '')
    return { key, label, data: checkins[key] || null }
  }).reverse()

  return (
    <div className="space-y-6">
      {/* Check-in diario */}
      <div className="space-y-3">
        <div>
          <h3 className="text-xs font-bold text-[#007A7D] uppercase tracking-wider">
            {t('wellbeing.checkin.title')}
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">{t('wellbeing.checkin.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {EMOCIONES.map((e) => {
            const Icon = e.Icon
            const sel = emocion === e.id
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => setEmocion(e.id)}
                className={`min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                  sel
                    ? `${e.bg} ${e.text} ${e.border} ring-1 ring-current/20`
                    : 'bg-[#FAF9F6] border-[#0B1F36]/12 text-[#4A5B6D] hover:border-[#00B4B8]'
                }`}
              >
                <Icon size={17} weight={sel ? 'fill' : 'regular'} />
                {t(`wellbeing.emotions.${e.id}`)}
              </button>
            )
          })}
        </div>
        <textarea
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder={t('wellbeing.checkin.notePlaceholder')}
          rows={2}
          className="w-full border border-[#0B1F36]/15 bg-[#FAF9F6] rounded-xl px-4 py-3 text-sm text-[#0B1F36] focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/40 resize-none"
        />
      </div>

      {/* Radar emocional de la semana */}
      <div className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-[#007A7D] uppercase tracking-wider">
              {t('wellbeing.radar.eyebrow')}
            </p>
            <p className="text-base font-bold text-[#0B1F36]">{t('wellbeing.radar.title')}</p>
          </div>
          {avg > 0 && (
            <div className="text-right shrink-0">
              <p className="text-2xl font-black text-[#0B1F36] tabular-nums">{avg.toFixed(1)}</p>
              <p className="text-[10px] text-[#64748B]">{t('wellbeing.radar.avgSuffix')}</p>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {RADAR_EJES.map((eje) => (
            <div key={eje.id}>
              <div className="flex items-center justify-between mb-1">
                <span className={`text-sm font-semibold ${eje.color}`}>{t(`wellbeing.radar.axes.${eje.id}`)}</span>
                <span className="text-xs text-[#64748B] font-semibold tabular-nums">{radarVals[eje.id] || 0}/5</span>
              </div>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRadarVals({ ...radarVals, [eje.id]: n })}
                    className={`min-h-[38px] flex-1 rounded-lg font-bold text-xs border transition-all cursor-pointer ${
                      (Number(radarVals[eje.id]) || 0) >= n
                        ? `${eje.bar} text-white border-transparent`
                        : 'bg-white border-[#0B1F36]/12 text-[#64748B] hover:border-[#00B4B8]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Botón unificado de guardado */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={!hasAnyValue || saving}
          className="w-full sm:w-auto min-h-[48px] flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-[#0B1F36] text-white hover:bg-[#133252] disabled:opacity-40 transition-colors cursor-pointer"
        >
          {saving ? (
            <><SpinnerGap size={15} className="animate-spin" /> {t('wellbeing.checkin.saving')}</>
          ) : saved ? (
            <><CheckCircle size={15} weight="fill" /> {t('wellbeing.unified.savedPulse', 'Pulso de hoy guardado')}</>
          ) : (
            t('wellbeing.unified.savePulse', 'Guardar mi pulso de hoy')
          )}
        </button>
        <p className="text-xs text-[#64748B]">{t('wellbeing.radar.footer')}</p>
      </div>

      {/* Tarjeta empática inline cuando el pulso sale bajo */}
      {lowState && (
        <div className="rounded-2xl border border-[#00B4B8]/35 bg-[#EBF8F8] p-4 sm:p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <Heart size={20} weight="fill" className="text-[#007A7D] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#0B1F36]">
                {t('wellbeing.unified.lowStateTitle', 'Hoy te conviene una pausa breve de recarga')}
              </p>
              <p className="text-xs text-[#4A5B6D] mt-0.5 leading-relaxed">
                {t('wellbeing.unified.lowStateDesc', 'Detectamos una carga emocional más alta o energía baja. Prueba una respiración guiada de 2 minutos o una lectura rápida.')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenSupport({ breathingId: suggestion.breathingId })}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#007A7D] hover:bg-[#006265] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Wind size={15} weight="duotone" />
              {t('wellbeing.unified.startBreathingCta', 'Hacer respiración guiada (2 min)')}
            </button>
            <button
              type="button"
              onClick={() => onOpenSupport({ readingIndex: suggestion.readingIndex })}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#0B1F36]/15 hover:bg-[#FAF9F6] text-[#0B1F36] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen size={15} weight="duotone" className="text-[#007A7D]" />
              {t('wellbeing.unified.openReadingCta', 'Abrir micro-lectura recomendada')}
            </button>
          </div>
        </div>
      )}

      {/* Historial 7 días */}
      <div className="pt-2 border-t border-[#0B1F36]/10">
        <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider mb-3">
          {t('wellbeing.checkin.last7Days')}
        </p>
        <div className="grid grid-cols-7 gap-1.5">
          {ultimos7.map((d) => {
            const em = d.data ? EMOCIONES.find((e) => e.id === d.data.emocion) : null
            const Icon = em ? em.Icon : null
            return (
              <div key={d.key} className="flex flex-col items-center gap-1">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                  em ? `${em.bg} ${em.border}` : 'bg-[#FAF9F6] border-[#0B1F36]/12'
                }`}>
                  {Icon ? <Icon size={18} weight="fill" className={em.text} /> : <span className="text-slate-300 text-lg">·</span>}
                </div>
                <span className="text-[10px] text-[#64748B] font-medium capitalize truncate max-w-full">{d.label}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ─── Pestaña 2: Respiración y Recursos ───────────────────────────────────────

function Respiracion({ initialTechniqueId = null }) {
  const { t: tr } = useTranslation('modules')
  const initialIdx = Math.max(0, RESPIRACIONES.findIndex((r) => r.id === initialTechniqueId))
  const [tecnica, setTecnica] = useState(initialIdx)
  const [activa, setActiva] = useState(false)
  const [fase, setFase] = useState(0)
  const [seg, setSeg] = useState(0)
  const tech = RESPIRACIONES[tecnica]

  useEffect(() => {
    if (!initialTechniqueId) return
    const idx = RESPIRACIONES.findIndex((r) => r.id === initialTechniqueId)
    if (idx >= 0) {
      setTecnica(idx)
      setActiva(false)
    }
  }, [initialTechniqueId])

  useEffect(() => {
    if (!activa) { setFase(0); setSeg(0); return }
    const duracion = tech.secuencia[fase].ms
    const tick = setInterval(() => {
      setSeg((s) => {
        if (s + 100 >= duracion) {
          setFase((f) => (f + 1) % tech.secuencia.length)
          return 0
        }
        return s + 100
      })
    }, 100)
    return () => clearInterval(tick)
  }, [activa, fase, tech])

  const fasActual = tech.secuencia[fase]
  const progreso = seg / fasActual.ms

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {RESPIRACIONES.map((r, i) => (
          <button
            key={r.id}
            type="button"
            onClick={() => { setTecnica(i); setActiva(false) }}
            className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
              tecnica === i
                ? `${r.softBg} border-[#00B4B8] ring-1 ring-[#00B4B8]/25`
                : 'bg-white border-[#0B1F36]/12 hover:border-[#00B4B8]/50'
            }`}
          >
            <p className="text-xs font-bold text-[#0B1F36] leading-snug mb-1">
              {tr(`wellbeing.breathing.techniques.${r.id}.name`)}
            </p>
            <p className="text-[11px] text-[#4A5B6D] leading-snug">
              {tr(`wellbeing.breathing.techniques.${r.id}.description`)}
            </p>
          </button>
        ))}
      </div>

      <div className={`rounded-2xl p-6 sm:p-8 text-center ${tech.softBg} border border-[#0B1F36]/10`}>
        <div className="relative w-32 h-32 mx-auto mb-5">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
            <circle cx="64" cy="64" r="54" strokeWidth="8" stroke="rgba(11,31,54,0.08)" fill="none" />
            <circle
              cx="64" cy="64" r="54" strokeWidth="8"
              stroke={activa ? '#00B4B8' : 'transparent'}
              strokeLinecap="round" fill="none"
              strokeDasharray={`${2 * Math.PI * 54}`}
              strokeDashoffset={`${2 * Math.PI * 54 * (1 - progreso)}`}
              style={{ transition: 'stroke-dashoffset 0.1s linear' }}
            />
          </svg>
          <div
            className={`absolute inset-3 rounded-full flex flex-col items-center justify-center transition-all duration-1000 ${
              activa ? fasActual.color : 'bg-white border border-[#0B1F36]/15'
            }`}
            style={{
              transform: activa
                ? (fasActual.phase === 'inhale' ? 'scale(1.08)' : fasActual.phase === 'exhale' ? 'scale(0.92)' : 'scale(1)')
                : 'scale(1)',
            }}
          >
            <span className={`text-xs font-bold uppercase tracking-widest ${activa ? 'text-white' : 'text-[#64748B]'}`}>
              {activa ? tr(`wellbeing.breathing.phases.${fasActual.phase}`) : '●'}
            </span>
          </div>
        </div>

        <p className="text-sm font-semibold text-[#0B1F36] mb-3 min-h-[1.25rem]">
          {activa ? tr(`wellbeing.breathing.techniques.${tech.id}.steps.${fasActual.phase}`) : tr('wellbeing.breathing.ready')}
        </p>

        <button
          type="button"
          onClick={() => setActiva(!activa)}
          className={`min-h-[46px] px-7 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer ${
            activa
              ? 'bg-white border border-[#0B1F36]/20 text-[#0B1F36] hover:bg-[#FAF9F6]'
              : 'bg-[#0B1F36] text-white hover:bg-[#133252]'
          }`}
        >
          {activa
            ? tr('wellbeing.breathing.stop')
            : tr('wellbeing.breathing.start', { name: tr(`wellbeing.breathing.techniques.${tech.id}.shortName`) })}
        </button>
      </div>
    </div>
  )
}

function LecturasApoyo({ initialExpandedIndex = null }) {
  const { t } = useTranslation('modules')
  const [expanded, setExpanded] = useState(initialExpandedIndex)
  const rawReadings = t('wellbeing.readings', { returnObjects: true })
  const readings = Array.isArray(rawReadings) ? rawReadings : []

  useEffect(() => {
    if (initialExpandedIndex !== null && initialExpandedIndex !== undefined) {
      setExpanded(initialExpandedIndex)
    }
  }, [initialExpandedIndex])

  return (
    <div className="space-y-2.5">
      {readings.map((l, i) => (
        <div
          key={i}
          className={`border-l-4 ${l.color} bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-r-2xl p-4 cursor-pointer hover:bg-white transition-all`}
          onClick={() => setExpanded(expanded === i ? null : i)}
        >
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-bold text-[#0B1F36] text-sm">{l.titulo}</h4>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-bold text-[#007A7D] bg-[#EBF8F8] rounded-full px-2 py-0.5">{l.tag}</span>
              <ArrowRight size={13} className={`text-[#64748B] transition-transform ${expanded === i ? 'rotate-90' : ''}`} />
            </div>
          </div>
          {expanded === i && (
            <p className="text-sm text-[#4A5B6D] leading-relaxed mt-2">{l.desc}</p>
          )}
        </div>
      ))}
    </div>
  )
}

// ─── Componente Principal ────────────────────────────────────────────────────

export default function Bienestar() {
  const { t } = useTranslation('modules')
  const { user, loading } = useAuth()
  const { featuresDesbloqueadas } = useProfile()
  const [searchParams, setSearchParams] = useSearchParams()

  const qpTab = searchParams.get('tab') === 'recursos' ? 'recursos' : 'pulso'
  const qpBreath = searchParams.get('breath') || null
  const qpReadRaw = searchParams.get('read')
  const qpRead = qpReadRaw !== null && Number.isFinite(Number(qpReadRaw)) ? Number(qpReadRaw) : null

  const [tab, setTab] = useState(qpTab)
  const [selectedBreath, setSelectedBreath] = useState(qpBreath)
  const [selectedRead, setSelectedRead] = useState(qpRead)
  const [perfil, setPerfil] = useState({})

  useEffect(() => {
    setTab(qpTab)
    if (qpBreath) setSelectedBreath(qpBreath)
    if (qpRead !== null) setSelectedRead(qpRead)
  }, [qpTab, qpBreath, qpRead])

  useEffect(() => {
    if (!user?.id) return
    Promise.resolve(wellbeingApi.getBienestarData(user.id))
      .then((res) => { if (res?.data?.bienestar_data) setPerfil(res.data.bienestar_data) })
      .catch(() => {})
  }, [user?.id])

  useEffect(() => {
    const onUpdated = (e) => {
      if (e?.detail) setPerfil(e.detail)
    }
    window.addEventListener('elvia:wellbeing-updated', onUpdated)
    return () => window.removeEventListener('elvia:wellbeing-updated', onUpdated)
  }, [])

  const savePerfil = async (patch) => {
    const nuevo = { ...perfil, ...patch }
    setPerfil(nuevo)
    await Promise.resolve(wellbeingApi.saveBienestarData(user.id, nuevo)).catch(() => null)
    window.dispatchEvent(new CustomEvent('elvia:wellbeing-updated', { detail: nuevo }))
  }

  const handleOpenSupport = ({ breathingId = null, readingIndex = null }) => {
    const next = new URLSearchParams()
    next.set('tab', 'recursos')
    if (breathingId) {
      next.set('breath', breathingId)
      setSelectedBreath(breathingId)
    }
    if (readingIndex !== null && readingIndex !== undefined) {
      next.set('read', String(readingIndex))
      setSelectedRead(readingIndex)
    }
    setTab('recursos')
    setSearchParams(next, { replace: true })
  }

  if (loading) return null

  if (!featuresDesbloqueadas) {
    return (
      <FeatureLocked
        titulo={t('wellbeing.locked.title')}
        descripcion={t('wellbeing.locked.description')}
        icono={<Heart size={44} weight="light" />}
      />
    )
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-16">
      {/* Hero */}
      <div className="bg-white border-b border-[#0B1F36]/10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#0B1F36] flex items-center justify-center shrink-0">
              <Heart size={24} weight="duotone" className="text-[#00B4B8]" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-bold text-[#007A7D] uppercase tracking-wider">
                {t('wellbeing.hero.eyebrow')}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F36] leading-tight mt-1 mb-2">
                {t('wellbeing.hero.title')}
              </h1>
              <p className="text-[#4A5B6D] text-sm sm:text-base leading-relaxed max-w-2xl">
                <Trans
                  i18nKey="wellbeing.hero.subtitle"
                  ns="modules"
                  components={{ b: <span className="font-semibold text-[#0B1F36]" /> }}
                />
              </p>

              <div className="mt-4 p-3.5 rounded-xl bg-[#EBF8F8] border border-[#00B4B8]/25 flex gap-2.5">
                <Lightbulb size={17} weight="fill" className="text-[#007A7D] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-[#0B1F36]">{t('wellbeing.hero.tipTitle')}</p>
                  <p className="text-xs text-[#4A5B6D] leading-relaxed mt-0.5">{t('wellbeing.hero.tipBody')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 md:px-10 mt-6 space-y-5">
        {/* EXACTAMENTE 2 pestañas (labels visibles también en 390px) */}
        <div className="flex gap-2 flex-wrap">
          {TABS.map((tb) => {
            const isAct = tab === tb.id
            const Icon = tb.Icon
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => {
                  setTab(tb.id)
                  setSearchParams(tb.id === 'recursos' ? { tab: 'recursos' } : {}, { replace: true })
                }}
                className={`min-h-[44px] flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                  isAct
                    ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                    : 'bg-white text-[#4A5B6D] border-[#0B1F36]/15 hover:border-[#00B4B8] hover:text-[#0B1F36]'
                }`}
              >
                <Icon size={16} weight={isAct ? 'fill' : 'regular'} />
                <span>{t(`wellbeing.tabs.${tb.id}.label`)}</span>
              </button>
            )
          })}
        </div>

        <div className="bg-white rounded-2xl border border-[#0B1F36]/10 overflow-hidden">
          <div className="flex items-center gap-3 px-5 sm:px-6 py-4 border-b border-[#0B1F36]/10 bg-[#F4F8FB]">
            {(() => {
              const tb = TABS.find((item) => item.id === tab)
              const Icon = tb.Icon
              return <Icon size={20} weight="duotone" className="text-[#007A7D]" />
            })()}
            <div>
              <h2 className="font-bold text-[#0B1F36] text-base flex items-center gap-2">
                {t(`wellbeing.tabs.${tab}.label`)}
                <HelpBadge id={tab === 'pulso' ? 'bienestar.checkin' : 'bienestar.respiracion'} />
              </h2>
              <p className="text-xs text-[#64748B]">{t(`wellbeing.tabs.${tab}.subtitle`)}</p>
            </div>
          </div>

          <div className="p-5 sm:p-6 md:p-8">
            {tab === 'pulso' && (
              <MiPulsoDeHoy
                perfil={perfil}
                onSave={savePerfil}
                onOpenSupport={handleOpenSupport}
              />
            )}
            {tab === 'recursos' && (
              <div className="space-y-8">
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-[#0B1F36] flex items-center gap-2">
                    <Wind size={17} weight="duotone" className="text-[#007A7D]" />
                    {t('wellbeing.tabs.respiracion.label')}
                  </h3>
                  <Respiracion initialTechniqueId={selectedBreath} />
                </section>
                <section className="space-y-3 pt-6 border-t border-[#0B1F36]/10">
                  <h3 className="text-sm font-bold text-[#0B1F36] flex items-center gap-2">
                    <BookOpen size={17} weight="duotone" className="text-[#007A7D]" />
                    {t('wellbeing.tabs.lecturas.label')}
                  </h3>
                  <LecturasApoyo initialExpandedIndex={selectedRead} />
                </section>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
