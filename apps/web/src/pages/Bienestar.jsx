// Bienestar.jsx — Bienestar Emocional durante la Búsqueda Laboral
import { useState, useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import FeatureLocked from '../components/common/FeatureLocked'
import HelpBadge from '../components/common/HelpBadge'
import { wellbeingApi } from '../features/wellbeing/api'
import {
  Heart, Wind, ChartBar, BookOpen, Play,
  CheckCircle, Smiley, SmileyMeh, SmileySad,
  SmileyAngry, SmileyBlank, SmileyNervous,
  ArrowRight, Lightbulb, SpinnerGap
} from '@phosphor-icons/react'

// ─── Constantes ───────────────────────────────────────────────────────────────

const EMOCIONES = [
  { id: 'confiado',   bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-300', Icon: Smiley        },
  { id: 'motivado',   bg: 'bg-blue-100',    text: 'text-blue-700',    border: 'border-blue-300',    Icon: Smiley        },
  { id: 'tranquilo',  bg: 'bg-teal-100',    text: 'text-teal-700',    border: 'border-teal-300',    Icon: SmileyBlank   },
  { id: 'cansado',    bg: 'bg-slate-100',   text: 'text-slate-600',   border: 'border-slate-300',   Icon: SmileyMeh     },
  { id: 'ansioso',    bg: 'bg-amber-100',   text: 'text-amber-700',   border: 'border-amber-300',   Icon: SmileyNervous },
  { id: 'frustrado',  bg: 'bg-orange-100',  text: 'text-orange-700',  border: 'border-orange-300',  Icon: SmileyAngry   },
  { id: 'triste',     bg: 'bg-rose-100',    text: 'text-rose-700',    border: 'border-rose-300',    Icon: SmileySad     },
]

const RADAR_EJES = [
  { id: 'energia',     color: 'text-amber-600',  bar: 'bg-amber-400'  },
  { id: 'confianza',   color: 'text-emerald-600',bar: 'bg-emerald-400'},
  { id: 'enfoque',     color: 'text-blue-600',   bar: 'bg-blue-400'   },
  { id: 'ansiedad',    color: 'text-orange-600', bar: 'bg-orange-400' },
  { id: 'resiliencia', color: 'text-violet-600', bar: 'bg-violet-400' },
]

const RESPIRACIONES = [
  {
    id: '478',
    color: 'bg-blue-600',
    softBg: 'bg-blue-50',
    secuencia: [
      { phase: 'inhale', ms: 4000, color: 'bg-blue-400' },
      { phase: 'hold',   ms: 7000, color: 'bg-violet-400' },
      { phase: 'exhale', ms: 8000, color: 'bg-teal-400' },
    ],
  },
  {
    id: 'box',
    color: 'bg-teal-600',
    softBg: 'bg-teal-50',
    secuencia: [
      { phase: 'inhale', ms: 4000, color: 'bg-teal-400' },
      { phase: 'hold',   ms: 4000, color: 'bg-slate-400' },
      { phase: 'exhale', ms: 4000, color: 'bg-teal-300' },
      { phase: 'pause',  ms: 4000, color: 'bg-slate-300' },
    ],
  },
  {
    id: 'cardiaca',
    color: 'bg-rose-600',
    softBg: 'bg-rose-50',
    secuencia: [
      { phase: 'inhale', ms: 5000, color: 'bg-rose-400' },
      { phase: 'exhale', ms: 5000, color: 'bg-rose-300' },
    ],
  },
]

// ─── Sección 1: Check-in Diario ──────────────────────────────────────────────

function CheckinDiario({ perfil, onSave }) {
  const { t, i18n } = useTranslation('modules')
  const today = new Date().toISOString().slice(0, 10)
  const checkins = perfil?.checkins || {}
  const todayCheckin = checkins[today] || null

  const [emocion, setEmocion]   = useState(todayCheckin?.emocion || '')
  const [nota, setNota]         = useState(todayCheckin?.nota    || '')
  const [saving, setSaving]     = useState(false)
  const [saved, setSaved]       = useState(false)

  const handleSave = async () => {
    if (!emocion) return
    setSaving(true)
    const nuevos = { ...checkins, [today]: { emocion, nota, hora: new Date().toISOString() } }
    await onSave({ checkins: nuevos })
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  // Últimos 7 días
  const dateLocale = i18n.language === 'en' ? 'en-US' : 'es'
  const ultimos7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    const label = i === 0 ? t('wellbeing.checkin.today') : i === 1 ? t('wellbeing.checkin.yesterday') : d.toLocaleDateString(dateLocale, { weekday: 'short' })
    return { key, label, data: checkins[key] || null }
  }).reverse()

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xs font-bold text-rose-500 uppercase tracking-widest mb-1">{t('wellbeing.checkin.title')}</h3>
        <p className="text-xs text-slate-400 mb-4">{t('wellbeing.checkin.subtitle')}</p>
        <div className="flex flex-wrap gap-2 mb-4">
          {EMOCIONES.map(e => {
            const Icon = e.Icon
            const sel = emocion === e.id
            return (
              <button key={e.id} onClick={() => setEmocion(e.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border-2 text-sm font-semibold transition-all cursor-pointer ${sel ? e.bg + ' ' + e.text + ' ' + e.border : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>
                <Icon size={16} weight={sel ? 'fill' : 'regular'} />
                {t(`wellbeing.emotions.${e.id}`)}
              </button>
            )
          })}
        </div>
        <textarea
          value={nota}
          onChange={e => setNota(e.target.value)}
          placeholder={t('wellbeing.checkin.notePlaceholder')}
          rows={2}
          className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-200 focus:border-rose-300 resize-none"
        />
        <button onClick={handleSave} disabled={!emocion || saving}
          className="mt-3 flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40 transition-colors cursor-pointer">
          {saving
            ? <><SpinnerGap size={14} className="animate-spin" /> {t('wellbeing.checkin.saving')}</>
            : saved
            ? <><CheckCircle size={14} weight="fill" /> {t('wellbeing.checkin.saved')}</>
            : t('wellbeing.checkin.saveButton')}
        </button>
      </div>

      {/* Historial 7 días */}
      <div>
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">{t('wellbeing.checkin.last7Days')}</p>
        <div className="flex gap-2">
          {ultimos7.map(d => {
            const em = d.data ? EMOCIONES.find(e => e.id === d.data.emocion) : null
            const Icon = em ? em.Icon : null
            return (
              <div key={d.key} className="flex-1 flex flex-col items-center gap-1.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center border-2 ${em ? em.bg + ' ' + em.border : 'bg-slate-100 border-slate-200'}`}>
                  {Icon ? <Icon size={18} weight="fill" className={em.text} /> : <span className="text-slate-300 text-lg">·</span>}
                </div>
                <span className="text-[10px] text-slate-400 font-medium capitalize">{d.label}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ─── Sección 2: Respiración (con selector de técnica) ─────────────────────────

function Respiracion() {
  const { t: tr } = useTranslation('modules')
  const [tecnica, setTecnica]  = useState(0)
  const [activa, setActiva]   = useState(false)
  const [fase, setFase]        = useState(0)
  const [seg, setSeg]          = useState(0)
  const t = RESPIRACIONES[tecnica]

  useEffect(() => {
    if (!activa) { setFase(0); setSeg(0); return }
    const duracion = t.secuencia[fase].ms
    const tick = setInterval(() => {
      setSeg(s => {
        if (s + 100 >= duracion) {
          setFase(f => (f + 1) % t.secuencia.length)
          return 0
        }
        return s + 100
      })
    }, 100)
    return () => clearInterval(tick)
  }, [activa, fase, t])

  const fasActual = t.secuencia[fase]
  const progreso = seg / fasActual.ms

  return (
    <div className="space-y-5">
      {/* Selector de técnica */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {RESPIRACIONES.map((r, i) => (
          <button key={r.id} onClick={() => { setTecnica(i); setActiva(false) }}
            className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer ${tecnica === i ? r.softBg + ' border-rose-200' : 'bg-white border-slate-200 hover:border-slate-300'}`}>
            <p className="text-xs font-black text-slate-800 leading-snug mb-1">{tr(`wellbeing.breathing.techniques.${r.id}.name`)}</p>
            <p className="text-[11px] text-slate-500 leading-snug">{tr(`wellbeing.breathing.techniques.${r.id}.description`)}</p>
          </button>
        ))}
      </div>

      {/* Visualizador */}
      <div className={`rounded-3xl p-8 text-center ${t.softBg} border border-rose-100`}>
        <div className="relative w-32 h-32 mx-auto mb-6">
          {/* Anillo de progreso */}
          <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
            <circle cx="64" cy="64" r="54" strokeWidth="8" stroke="rgba(0,0,0,0.05)" fill="none"/>
            <circle cx="64" cy="64" r="54" strokeWidth="8"
              stroke={activa ? '#fb7185' : 'transparent'}
              strokeLinecap="round" fill="none"
              strokeDasharray={`${2 * Math.PI * 54}`}
              strokeDashoffset={`${2 * Math.PI * 54 * (1 - progreso)}`}
              style={{ transition: 'stroke-dashoffset 0.1s linear' }}/>
          </svg>
          {/* Bola pulsante */}
          <div className={`absolute inset-3 rounded-full flex flex-col items-center justify-center transition-all duration-1000
            ${activa ? fasActual.color : 'bg-white border-2 border-slate-200'}`}
            style={{ transform: activa ? (fasActual.phase === 'inhale' ? 'scale(1.08)' : fasActual.phase === 'exhale' ? 'scale(0.92)' : 'scale(1)') : 'scale(1)' }}>
            <span className={`text-xs font-black uppercase tracking-widest ${activa ? 'text-white' : 'text-slate-400'}`}>
              {activa ? tr(`wellbeing.breathing.phases.${fasActual.phase}`) : '●'}
            </span>
          </div>
        </div>

        <p className="text-sm font-semibold text-slate-600 mb-2 h-5">
          {activa ? tr(`wellbeing.breathing.techniques.${t.id}.steps.${fasActual.phase}`) : tr('wellbeing.breathing.ready')}
        </p>

        <button onClick={() => setActiva(!activa)}
          className={`px-8 py-3 rounded-xl font-bold text-sm transition-colors cursor-pointer mt-2 ${activa ? 'bg-white border-2 border-rose-200 text-rose-600 hover:bg-rose-50' : 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm'}`}>
          {activa ? tr('wellbeing.breathing.stop') : tr('wellbeing.breathing.start', { name: tr(`wellbeing.breathing.techniques.${t.id}.shortName`) })}
        </button>
      </div>
    </div>
  )
}

// ─── Sección 3: Radar de Bienestar ───────────────────────────────────────────

function RadarBienestar({ perfil, onSave }) {
  const { t } = useTranslation('modules')
  const week = `semana_${getWeekId()}`
  const radar = perfil?.radar?.[week] || {}
  const [vals, setVals] = useState(radar)
  const [saved, setSaved] = useState(false)

  function getWeekId() {
    const d = new Date(); const jan1 = new Date(d.getFullYear(), 0, 1)
    return Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7) + '_' + d.getFullYear()
  }

  const handleSave = async () => {
    const nuevo = { ...(perfil?.radar || {}), [week]: vals }
    await onSave({ radar: nuevo })
    setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  const avg = RADAR_EJES.reduce((s, e) => s + (vals[e.id] || 0), 0) / RADAR_EJES.length

  return (
    <div className="space-y-5">
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('wellbeing.radar.eyebrow')}</p>
            <p className="text-lg font-black text-slate-800">{t('wellbeing.radar.title')}</p>
          </div>
          {avg > 0 && (
            <div className="text-right">
              <p className="text-3xl font-black text-rose-500">{avg.toFixed(1)}</p>
              <p className="text-[10px] text-slate-400">{t('wellbeing.radar.avgSuffix')}</p>
            </div>
          )}
        </div>

        <div className="space-y-4">
          {RADAR_EJES.map(eje => (
            <div key={eje.id}>
              <div className="flex items-center justify-between mb-1.5">
                <span className={`text-sm font-bold ${eje.color}`}>{t(`wellbeing.radar.axes.${eje.id}`)}</span>
                <span className="text-xs text-slate-500 font-semibold">{vals[eje.id] || 0}/5</span>
              </div>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} onClick={() => setVals({ ...vals, [eje.id]: n })}
                    className={`h-8 flex-1 rounded-lg font-bold text-xs border-2 transition-all cursor-pointer ${(vals[eje.id] || 0) >= n ? eje.bar + ' text-white border-transparent' : 'border-slate-200 text-slate-400 hover:border-slate-300'}`}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <button onClick={handleSave} disabled={Object.keys(vals).length === 0}
          className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 disabled:opacity-40 transition-colors cursor-pointer">
          {saved ? <><CheckCircle size={14} weight="fill" /> {t('wellbeing.radar.saved')}</> : t('wellbeing.radar.saveButton')}
        </button>
      </div>

      <p className="text-xs text-slate-400 text-center">
        {t('wellbeing.radar.footer')}
      </p>
    </div>
  )
}

// ─── Sección 4: Lecturas ─────────────────────────────────────────────────────

function LecturasApoyo() {
  const { t } = useTranslation('modules')
  const [expanded, setExpanded] = useState(null)
  const rawReadings = t('wellbeing.readings', { returnObjects: true })
  const readings = Array.isArray(rawReadings) ? rawReadings : []
  return (
    <div className="space-y-2.5">
      {readings.map((l, i) => (
        <div key={i}
          className={`border-l-4 ${l.color} bg-white border border-slate-200 rounded-r-2xl p-4 cursor-pointer hover:shadow-sm transition-all`}
          onClick={() => setExpanded(expanded === i ? null : i)}>
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-800 text-sm">{l.titulo}</h4>
            <div className="flex items-center gap-2 shrink-0 ml-3">
              <span className="text-[10px] font-bold text-slate-400 bg-slate-100 rounded-full px-2 py-0.5">{l.tag}</span>
              <ArrowRight size={13} className={`text-slate-400 transition-transform ${expanded === i ? 'rotate-90' : ''}`} />
            </div>
          </div>
          {expanded === i && (
            <p className="text-sm text-slate-500 leading-relaxed mt-2">{l.desc}</p>
          )}
        </div>
      ))}
    </div>
  )
}

// ─── Sección 5: Videos ───────────────────────────────────────────────────────

function Videos() {
  const { t } = useTranslation('modules')
  const [activo, setActivo] = useState(null)
  const rawVideos = t('wellbeing.videos', { returnObjects: true })
  const videos = Array.isArray(rawVideos) ? rawVideos : []
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {videos.map((v, i) => (
        <div key={i}>
          <span className="inline-flex mb-2 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 bg-rose-100 text-rose-600 rounded-full border border-rose-200">
            {v.tag}
          </span>
          {activo === i ? (
            <div className="rounded-2xl overflow-hidden aspect-video shadow-md">
              <iframe width="100%" height="100%" src={v.url + '?autoplay=1'} title={v.titulo}
                allow="autoplay; encrypted-media" allowFullScreen className="w-full h-full" />
            </div>
          ) : (
            <div onClick={() => setActivo(i)}
              className="aspect-video rounded-2xl bg-rose-50 border-2 border-rose-100 flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-rose-300 hover:bg-rose-100/50 transition-colors group">
              <div className="w-14 h-14 rounded-full bg-rose-100 flex items-center justify-center group-hover:scale-105 transition-transform border-2 border-rose-200">
                <Play size={22} weight="fill" className="text-rose-500 ml-1" />
              </div>
              <div className="text-center px-3">
                <p className="text-sm font-bold text-slate-700 leading-snug">{v.titulo}</p>
                <p className="text-xs text-slate-400 mt-0.5">{v.duracion}</p>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ─── Tab nav ─────────────────────────────────────────────────────────────────

const TABS = [
  { id: 'checkin',    Icon: Smiley    },
  { id: 'respiracion',Icon: Wind      },
  { id: 'radar',      Icon: ChartBar  },
  { id: 'lecturas',   Icon: BookOpen  },
  // videos ocultos temporalmente
]

// ─── Componente Principal ────────────────────────────────────────────────────

export default function Bienestar() {
  const { t } = useTranslation('modules')
  const { user, loading } = useAuth()
  const { featuresDesbloqueadas } = useProfile()
  const [tab, setTab]     = useState('checkin')
  const [perfil, setPerfil] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!user) return
    wellbeingApi.getBienestarData(user.id)
      .then(res => { if (res.data?.bienestar_data) setPerfil(res.data.bienestar_data) })
  }, [user])

  const savePerfil = async (patch) => {
    const nuevo = { ...perfil, ...patch }
    setPerfil(nuevo)
    setSaving(true)
    await wellbeingApi.saveBienestarData(user.id, nuevo)
    setSaving(false)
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
    <div className="min-h-screen bg-slate-50 pb-20" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>

      {/* Hero */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-6 md:px-10 py-10">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-400 to-pink-600 flex items-center justify-center shadow-md shrink-0">
              <Heart size={24} weight="fill" className="text-white" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-bold text-rose-500 uppercase tracking-widest">{t('wellbeing.hero.eyebrow')}</span>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">{t('wellbeing.hero.badge')}</span>
              </div>
              <h1 className="text-3xl font-black text-slate-900 leading-tight mb-3">
                {t('wellbeing.hero.title')}
              </h1>
              <p className="text-slate-500 text-base leading-relaxed max-w-2xl">
                <Trans
                  i18nKey="wellbeing.hero.subtitle"
                  ns="modules"
                  components={{ b: <span className="font-semibold text-slate-700" /> }}
                />
              </p>

              {/* Stat chips */}
              <div className="flex flex-wrap gap-2 mt-5">
                {[
                  { v: t('wellbeing.hero.stats.techniquesValue'), l: t('wellbeing.hero.stats.techniquesLabel') },
                  { v: t('wellbeing.hero.stats.readingsValue'), l: t('wellbeing.hero.stats.readingsLabel') },
                  { v: t('wellbeing.hero.stats.radarValue'), l: t('wellbeing.hero.stats.radarLabel') },
                ].map(s => (
                  <div key={s.l} className="flex items-baseline gap-1.5 bg-rose-50 border border-rose-100 rounded-xl px-3 py-1.5">
                    <span className="text-sm font-black text-rose-600">{s.v}</span>
                    <span className="text-xs text-rose-400">{s.l}</span>
                  </div>
                ))}
              </div>

              {/* Tip destacado — en el hero */}
              <div className="mt-5 p-4 rounded-2xl bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200 flex gap-3">
                <Lightbulb size={18} weight="fill" className="text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-slate-700 mb-0.5">{t('wellbeing.hero.tipTitle')}</p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {t('wellbeing.hero.tipBody')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-4xl mx-auto px-4 md:px-10 mt-8">

        {/* Tab nav */}
        <div className="flex gap-2 flex-wrap mb-6">
          {TABS.map(tb => {
            const isAct = tab === tb.id
            const Icon = tb.Icon
            return (
              <button key={tb.id} onClick={() => setTab(tb.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border-2 transition-all cursor-pointer ${isAct ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-600 border-slate-200 hover:border-rose-300 hover:text-rose-600'}`}>
                <Icon size={16} weight={isAct ? 'fill' : 'regular'} />
                <span className="hidden sm:inline">{t(`wellbeing.tabs.${tb.id}.label`)}</span>
              </button>
            )
          })}
        </div>

        {/* Content card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-100 bg-rose-50">
            {(() => {
              const tb = TABS.find(item => item.id === tab)
              const Icon = tb.Icon
              return <Icon size={20} weight="duotone" className="text-rose-500" />
            })()}
            <div>
              <h2 className="font-black text-slate-800 text-base flex items-center gap-2">
                {t(`wellbeing.tabs.${tab}.label`)}
                <HelpBadge id={`bienestar.${tab}`} />
              </h2>
              <p className="text-xs text-slate-500">
                {t(`wellbeing.tabs.${tab}.subtitle`)}
              </p>
            </div>
          </div>

          <div className="p-6 md:p-8">
            {tab === 'checkin'    && <CheckinDiario  perfil={perfil}  onSave={savePerfil} />}
            {tab === 'respiracion'&& <Respiracion />}
            {tab === 'radar'      && <RadarBienestar perfil={perfil}  onSave={savePerfil} />}
            {tab === 'lecturas'   && <LecturasApoyo />}
            {tab === 'videos'     && <Videos />}
          </div>
        </div>

      </div>
    </div>
  )
}
