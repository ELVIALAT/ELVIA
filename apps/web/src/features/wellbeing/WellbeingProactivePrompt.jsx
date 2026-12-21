// features/wellbeing/WellbeingProactivePrompt.jsx
// Bot proactivo diario de Bienestar (100% determinístico, costo IA $0).
// Invita 1 vez al día a registrar ánimo + radar y, si el nivel es bajo, ofrece respiración o lectura inline.
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Heart, X, Wind, BookOpen, ChatCircleDots, CheckCircle,
  Smiley, SmileyMeh, SmileySad, SmileyAngry, SmileyBlank, SmileyNervous,
} from '@phosphor-icons/react'
import { useAuth } from '../../context/AuthContext'
import { useProfile } from '../../context/ProfileContext'
import { wellbeingApi } from './api'
import {
  getTodayKey,
  getCurrentWeekKey,
  isLowWellbeing,
  getSupportSuggestion,
  shouldShowDailyWellbeingPrompt,
  dismissDailyWellbeingPrompt,
} from './wellbeingHelpers'

const EMOCIONES = [
  { id: 'confiado',  Icon: Smiley },
  { id: 'motivado',  Icon: Smiley },
  { id: 'tranquilo', Icon: SmileyBlank },
  { id: 'cansado',   Icon: SmileyMeh },
  { id: 'ansioso',   Icon: SmileyNervous },
  { id: 'frustrado', Icon: SmileyAngry },
  { id: 'triste',    Icon: SmileySad },
]

const RADAR_AXES = ['energia', 'confianza', 'enfoque', 'ansiedad', 'resiliencia']

export default function WellbeingProactivePrompt({ chatOpen = false, onOpenChat = null, delayMs = 12000 }) {
  const { t } = useTranslation('modules')
  const { user } = useAuth()
  const profile = useProfile() || {}
  const featuresDesbloqueadas = profile.featuresDesbloqueadas
  const location = useLocation()
  const navigate = useNavigate()

  const [visible, setVisible] = useState(false)
  const [step, setStep] = useState('mood') // 'mood' | 'radar' | 'done'
  const [existingData, setExistingData] = useState({})
  const [emocion, setEmocion] = useState('')
  const [radar, setRadar] = useState({})
  const [saving, setSaving] = useState(false)
  const [showReading, setShowReading] = useState(false)
  const selfDispatchRef = useRef(false)

  useEffect(() => {
    if (!user?.id || featuresDesbloqueadas === false || location.pathname === '/bienestar') {
      setVisible(false)
      return undefined
    }

    let active = true
    const timer = setTimeout(() => {
      Promise.resolve(wellbeingApi.getBienestarData(user.id))
        .then((res) => {
          if (!active) return
          const data = res?.data?.bienestar_data || {}
          if (shouldShowDailyWellbeingPrompt({
            userId: user.id,
            bienestarData: data,
            pathname: location.pathname,
          })) {
            setExistingData(data)
            setStep('mood')
            setVisible(true)
          }
        })
        .catch(() => {
          // no bloqueante
        })
    }, delayMs)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [user?.id, featuresDesbloqueadas, location.pathname, delayMs])

  useEffect(() => {
    const onUpdated = (e) => {
      if (selfDispatchRef.current) return
      if (e?.detail?.checkins?.[getTodayKey()]) {
        setVisible(false)
      }
    }
    window.addEventListener('elvia:wellbeing-updated', onUpdated)
    return () => window.removeEventListener('elvia:wellbeing-updated', onUpdated)
  }, [])

  if (!visible || chatOpen || !user?.id || location.pathname === '/bienestar') return null

  const handleDismiss = () => {
    dismissDailyWellbeingPrompt(user.id)
    setVisible(false)
  }

  const persistPulse = async (includeRadar) => {
    if (!emocion || saving) return
    setSaving(true)
    const today = getTodayKey()
    const week = getCurrentWeekKey()
    const nextCheckins = {
      ...(existingData.checkins || {}),
      [today]: { emocion, nota: existingData.checkins?.[today]?.nota || '', hora: new Date().toISOString() },
    }
    const nextRadar = includeRadar && Object.keys(radar).length > 0
      ? { ...(existingData.radar || {}), [week]: { ...(existingData.radar?.[week] || {}), ...radar } }
      : (existingData.radar || {})
    const merged = { ...existingData, checkins: nextCheckins, radar: nextRadar }

    await Promise.resolve(wellbeingApi.saveBienestarData(user.id, merged)).catch(() => null)
    selfDispatchRef.current = true
    window.dispatchEvent(new CustomEvent('elvia:wellbeing-updated', { detail: merged }))
    selfDispatchRef.current = false
    setExistingData(merged)
    setSaving(false)
    setStep('done')
  }

  const lowState = isLowWellbeing({ emocion, radar })
  const suggestion = getSupportSuggestion({ emocion, radar })
  const rawReadings = t('wellbeing.readings', { returnObjects: true })
  const readings = Array.isArray(rawReadings) ? rawReadings : []
  const suggestedReading = readings[suggestion.readingIndex] || readings[0] || null

  return (
    <div
      data-testid="wellbeing-proactive-prompt"
      role="dialog"
      aria-label={t('wellbeing.proactiveBot.ariaLabel', 'Pulso diario de bienestar')}
      className="fixed bottom-24 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] max-w-[340px] bg-white border border-[#0B1F36]/15 rounded-2xl shadow-xl overflow-hidden"
    >
      {/* Cabecera */}
      <div className="px-4 py-3 bg-[#0B1F36] text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/Avatar-Elvia-HD.webp"
            alt="ELVIA"
            className="w-7 h-7 rounded-full object-cover border border-white/25 shrink-0"
          />
          <p className="text-xs font-bold truncate">
            {t('wellbeing.proactiveBot.headerTitle', 'ELVIA · Pulso diario')}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t('wellbeing.proactiveBot.closeAria', 'Cerrar')}
          className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
        >
          <X size={15} weight="bold" />
        </button>
      </div>

      {/* Cuerpo */}
      <div className="p-4 space-y-3">
        {step === 'mood' && (
          <>
            <div>
              <p className="text-sm font-bold text-[#0B1F36]">
                {t('wellbeing.proactiveBot.moodQuestion', '¿Cómo te sientes hoy?')}
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">
                {t('wellbeing.proactiveBot.moodHint', 'Te toma menos de 30 segundos y te ayuda a cuidar tu energía.')}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EMOCIONES.map(({ id, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setEmocion(id)
                    setStep('radar')
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-xl border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#EBF8F8] hover:border-[#00B4B8] text-xs font-semibold text-[#0B1F36] transition-colors cursor-pointer"
                >
                  <Icon size={14} className="text-[#007A7D]" />
                  {t(`wellbeing.emotions.${id}`)}
                </button>
              ))}
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleDismiss}
                className="text-xs font-semibold text-[#64748B] hover:text-[#0B1F36] px-2.5 py-1 cursor-pointer"
              >
                {t('wellbeing.proactiveBot.notNow', 'Ahora no')}
              </button>
            </div>
          </>
        )}

        {step === 'radar' && (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#0B1F36]">
                {t('wellbeing.proactiveBot.radarQuestion', '¿Cómo vas esta semana (1 a 5)?')}
              </p>
              <button
                type="button"
                onClick={() => setStep('mood')}
                className="text-[11px] font-semibold text-[#007A7D] hover:underline cursor-pointer"
              >
                {t(`wellbeing.emotions.${emocion}`)}
              </button>
            </div>

            <div className="space-y-2">
              {RADAR_AXES.map((axis) => (
                <div key={axis} className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#4A5B6D] w-20 truncate">
                    {t(`wellbeing.radar.axes.${axis}`)}
                  </span>
                  <div className="flex gap-1 flex-1">
                    {[1, 2, 3, 4, 5].map((n) => {
                      const active = (radar[axis] || 0) >= n
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRadar((prev) => ({ ...prev, [axis]: n }))}
                          className={`flex-1 h-7 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#007A7D] text-white border-[#007A7D]'
                              : 'bg-[#FAF9F6] text-[#64748B] border-[#0B1F36]/12 hover:border-[#00B4B8]'
                          }`}
                        >
                          {n}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1.5 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => persistPulse(true)}
                className="w-full min-h-[40px] rounded-xl bg-[#0B1F36] hover:bg-[#133252] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? t('wellbeing.checkin.saving', 'Guardando...')
                  : t('wellbeing.proactiveBot.savePulse', 'Guardar mi pulso')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => persistPulse(false)}
                className="w-full py-1.5 text-[11px] font-semibold text-[#64748B] hover:text-[#0B1F36] cursor-pointer"
              >
                {t('wellbeing.proactiveBot.saveMoodOnly', 'Guardar solo mi ánimo')}
              </button>
            </div>
          </>
        )}

        {step === 'done' && (
          <div className="space-y-3">
            {lowState ? (
              <>
                <div className="flex items-start gap-2.5 bg-[#EBF8F8] border border-[#00B4B8]/30 rounded-xl p-3">
                  <Heart size={18} weight="fill" className="text-[#007A7D] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#0B1F36] leading-relaxed">
                    {t('wellbeing.proactiveBot.lowSupportMsg', 'Gracias por registrarlo. Tómate 2 minutos para recargar antes de seguir con tu búsqueda.')}
                  </p>
                </div>

                {suggestedReading && (
                  <div className="border border-[#0B1F36]/12 rounded-xl p-3 bg-[#FAF9F6] space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setShowReading((v) => !v)}
                      className="w-full text-left flex items-center justify-between gap-2 text-xs font-bold text-[#0B1F36] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <BookOpen size={14} className="text-[#007A7D] shrink-0" />
                        <span className="truncate">{suggestedReading.titulo}</span>
                      </span>
                      <span className="text-[10px] text-[#007A7D] shrink-0">
                        {showReading
                          ? t('wellbeing.proactiveBot.hideReading', 'Ocultar')
                          : t('wellbeing.proactiveBot.readHere', 'Leer')}
                      </span>
                    </button>
                    {showReading && (
                      <p className="text-[11.5px] text-[#4A5B6D] leading-relaxed">{suggestedReading.desc}</p>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setVisible(false)
                      navigate(`/bienestar?tab=recursos&breath=${suggestion.breathingId}`)
                    }}
                    className="w-full min-h-[40px] rounded-xl bg-[#007A7D] hover:bg-[#006265] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Wind size={15} weight="duotone" />
                    {t('wellbeing.proactiveBot.breathingCta', 'Respiración guiada (2 min)')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVisible(false)
                      onOpenChat?.(t('wellbeing.proactiveBot.chatSupportPrompt', {
                        mood: t(`wellbeing.emotions.${emocion}`),
                        defaultValue: `Hoy me siento ${t(`wellbeing.emotions.${emocion}`)}. Dame un ejercicio breve o perspectiva práctica para recuperar calma y foco en mi búsqueda laboral.`,
                      }))
                    }}
                    className="w-full min-h-[38px] rounded-xl border border-[#0B1F36]/15 bg-white hover:bg-[#FAF9F6] text-[#0B1F36] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ChatCircleDots size={15} weight="duotone" className="text-[#007A7D]" />
                    {t('wellbeing.proactiveBot.chatCta', 'Conversar con ELVIA')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start gap-2.5 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  <CheckCircle size={18} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-emerald-950 leading-relaxed">
                    {t('wellbeing.proactiveBot.goodSavedMsg', '¡Excelente! Tu pulso de hoy ya quedó reflejado en tu Dashboard y en Bienestar.')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setVisible(false); navigate('/bienestar') }}
                    className="flex-1 min-h-[38px] rounded-xl border border-[#0B1F36]/15 text-xs font-semibold text-[#0B1F36] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    {t('wellbeing.proactiveBot.viewWellbeingCta', 'Ver Bienestar')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisible(false)}
                    className="px-4 min-h-[38px] rounded-xl bg-[#0B1F36] text-white text-xs font-bold cursor-pointer"
                  >
                    {t('wellbeing.proactiveBot.doneBtn', 'Listo')}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
