// features/career-project/components/OnboardingVideoModal.jsx
// Modal de bienvenida con recorrido animado en 4 escenas ($0 costo IA) o video MP4 opcional.
// Se muestra automáticamente la primera vez que entra el usuario y queda anclado bajo Infografía Ejecutiva.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Pause, Play, X } from '@phosphor-icons/react'

const STORAGE_PREFIX = 'elvia_hub_intro_seen_'

export function getIntroSeenKey(userId) {
  return `${STORAGE_PREFIX}${userId || 'anon'}`
}

export default function OnboardingVideoModal({
  open,
  userId,
  videoUrl = null,
  onClose,
}) {
  const { t } = useTranslation('career')
  const [sceneIdx, setSceneIdx] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [dontShowAgain, setDontShowAgain] = useState(() => {
    try {
      return localStorage.getItem(getIntroSeenKey(userId)) === '1'
    } catch {
      return false
    }
  })

  const scenes = [
    {
      id: 1,
      time: '0:00 - 0:22',
      title: t('videoModal.scenes.s1.title', 'Tu tablero claro en 6 pilares'),
      shortLabel: t('videoModal.scenes.s1.short', '6 pilares'),
      caption: t(
        'videoModal.scenes.s1.caption',
        'Divide tu transición en 6 pilares concretos para avanzar con orden, sin formularios eternos.'
      ),
    },
    {
      id: 2,
      time: '0:22 - 0:45',
      title: t('videoModal.scenes.s2.title', 'Foco sin distracciones'),
      shortLabel: t('videoModal.scenes.s2.short', 'Foco por paso'),
      caption: t(
        'videoModal.scenes.s2.caption',
        'Cada tarjeta abre una hoja enfocada. Pasa el cursor o toca "?" antes de entrar para ver qué construirás.'
      ),
    },
    {
      id: 3,
      time: '0:45 - 1:08',
      title: t('videoModal.scenes.s3.title', 'Todo nutre tu CV y entrevistas'),
      shortLabel: t('videoModal.scenes.s3.short', 'CV y entrevistas'),
      caption: t(
        'videoModal.scenes.s3.caption',
        'Tus competencias y oferta de valor alimentan tu Infografía Ejecutiva, CV Harvard y el Simulador STAR.'
      ),
    },
    {
      id: 4,
      time: '1:08 - 1:30',
      title: t('videoModal.scenes.s4.title', 'Al 100% desbloqueas todo ELVIA'),
      shortLabel: t('videoModal.scenes.s4.short', 'Ecosistema 100%'),
      caption: t(
        'videoModal.scenes.s4.caption',
        'Completa los 6 pilares para habilitar LinkedIn® Pro, Brechas y Horario, Vacantes y Emprendimiento.'
      ),
    },
  ]

  useEffect(() => {
    if (!open) return undefined
    setSceneIdx(0)
    setIsPlaying(true)
    return undefined
  }, [open])

  useEffect(() => {
    if (!open || !isPlaying || videoUrl) return undefined
    const timer = setTimeout(() => {
      setSceneIdx((prev) => (prev + 1) % scenes.length)
    }, 4500)
    return () => clearTimeout(timer)
  }, [open, isPlaying, sceneIdx, scenes.length, videoUrl])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose?.()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const active = scenes[sceneIdx] || scenes[0]

  const handleToggleDontShow = (e) => {
    const checked = Boolean(e.target.checked)
    setDontShowAgain(checked)
    try {
      if (checked) {
        localStorage.setItem(getIntroSeenKey(userId), '1')
      } else {
        localStorage.removeItem(getIntroSeenKey(userId))
      }
    } catch {
      // storage no disponible
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-video-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-[#0B1F36]/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
    >
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#0B1F36]/15 overflow-hidden">
        {/* Cabecera */}
        <div className="px-5 py-3.5 border-b border-[#0B1F36]/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="onboarding-video-title" className="text-sm sm:text-base font-bold text-[#0B1F36] truncate">
              {t('videoModal.title', 'Bienvenido a tu Proyecto Laboral · Guía rápida (1:30)')}
            </h2>
            <p className="text-xs text-[#64748B] truncate">
              {t('videoModal.subtitle', 'Cómo convertir tu experiencia en una estrategia clara paso a paso')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClose?.()}
            aria-label={t('videoModal.closeAria', 'Cerrar video guía')}
            className="min-w-[44px] min-h-[44px] rounded-xl text-[#4A5B6D] hover:text-[#0B1F36] hover:bg-[#F4F8FB] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        {/* Reproductor MP4 opcional o Tour Interactivo */}
        {videoUrl ? (
          <div className="aspect-video bg-[#0B1F36]">
            <video src={videoUrl} controls autoPlay playsInline className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className="relative aspect-video bg-[#0B1F36] text-white p-5 sm:p-7 flex flex-col justify-between overflow-hidden">
            <svg className="absolute -bottom-16 -right-12 w-80 h-48 opacity-20 pointer-events-none" viewBox="0 0 320 180" fill="none">
              <path d="M20 150 C95 45, 225 45, 300 150" stroke="#00B4B8" strokeWidth="4" strokeLinecap="round" />
            </svg>

            <div className="relative z-10 flex items-center justify-between text-xs text-white/80">
              <span className="font-semibold tabular-nums text-[#00B4B8]">
                {t('videoModal.sceneCounter', {
                  current: sceneIdx + 1,
                  total: scenes.length,
                  title: active.title,
                  defaultValue: `Escena ${sceneIdx + 1} de ${scenes.length} · ${active.title}`,
                })}
              </span>
              <span className="tabular-nums">{active.time}</span>
            </div>

            {/* Visualización limpia por escena */}
            <div className="relative z-10 my-auto py-2">
              {sceneIdx === 0 && (
                <div className="grid grid-cols-3 gap-2.5 max-w-md mx-auto">
                  {['01 Mi Perfil', '02 Competencias', '03 Finanzas', '04 Horario', '05 Oferta', '06 CV Harvard'].map((item, idx) => (
                    <div
                      key={item}
                      className={`rounded-lg border p-2.5 text-left ${
                        idx === 2 ? 'border-[#00B4B8] bg-white/15' : 'border-white/20 bg-white/10'
                      }`}
                    >
                      <span className="text-[11px] font-bold text-[#00B4B8] tabular-nums">{item.slice(0, 2)}</span>
                      <p className="text-xs font-semibold text-white mt-0.5 truncate">{item.slice(3)}</p>
                    </div>
                  ))}
                </div>
              )}

              {sceneIdx === 1 && (
                <div className="max-w-sm mx-auto rounded-xl bg-white text-[#0B1F36] p-4 shadow-lg text-left space-y-2.5">
                  <div className="flex items-center justify-between border-b border-[#0B1F36]/10 pb-2 text-[11px]">
                    <span className="font-semibold text-[#4A5B6D]">← {t('sheet.backToHub', 'Volver al tablero')}</span>
                    <span className="font-bold text-[#007A7D]">1 / 3</span>
                  </div>
                  <p className="text-sm font-bold text-[#0B1F36]">03 · {t('pillars.recursos.label', 'Finanzas Personales')}</p>
                  <div className="h-2 w-3/4 rounded bg-[#0B1F36]/10" />
                  <div className="h-2 w-1/2 rounded bg-[#0B1F36]/10" />
                </div>
              )}

              {sceneIdx === 2 && (
                <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
                  <div className="px-3.5 py-2.5 rounded-xl border border-white/20 bg-white/10 font-semibold">
                    {t('videoModal.flow.pillars', '6 Pilares')}
                  </div>
                  <ArrowRight size={15} className="text-[#00B4B8]" weight="bold" />
                  <div className="px-3.5 py-2.5 rounded-xl border border-[#00B4B8] bg-[#00B4B8]/20 font-semibold">
                    {t('videoModal.flow.resume', 'Infografía + CV Harvard')}
                  </div>
                  <ArrowRight size={15} className="text-[#00B4B8]" weight="bold" />
                  <div className="px-3.5 py-2.5 rounded-xl border border-white/20 bg-white/10 font-semibold">
                    {t('videoModal.flow.star', 'Entrevistas STAR')}
                  </div>
                </div>
              )}

              {sceneIdx === 3 && (
                <div className="max-w-sm mx-auto rounded-xl border border-[#00B4B8]/60 bg-white/10 p-4 text-center space-y-1.5">
                  <div className="text-2xl font-bold tabular-nums text-[#00B4B8]">100%</div>
                  <p className="text-sm font-semibold text-white">{t('dashboard.status.complete', 'Estratega Completo')}</p>
                  <p className="text-[11px] text-white/80">
                    {t('videoModal.flow.unlockedList', 'LinkedIn® Pro · CV vs Vacante · Vacantes · Brechas · Emprendimiento')}
                  </p>
                </div>
              )}
            </div>

            <div className="relative z-10 bg-white/10 border border-white/15 rounded-xl px-4 py-2.5">
              <p className="text-xs sm:text-sm text-white/95 leading-relaxed">{active.caption}</p>
            </div>
          </div>
        )}

        {/* Controles */}
        <div className="px-5 py-3.5 bg-[#FAF9F6] border-t border-[#0B1F36]/10 space-y-3">
          {!videoUrl && (
            <div className="grid grid-cols-4 gap-1.5">
              {scenes.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSceneIdx(idx)}
                  className="text-left cursor-pointer space-y-1"
                >
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      idx === sceneIdx ? 'bg-[#00B4B8]' : idx < sceneIdx ? 'bg-[#0B1F36]' : 'bg-[#0B1F36]/15'
                    }`}
                  />
                  <span
                    className={`block text-[11px] truncate ${
                      idx === sceneIdx ? 'font-bold text-[#0B1F36]' : 'text-[#64748B]'
                    }`}
                  >
                    {idx + 1}. {item.shortLabel}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {!videoUrl && (
                <button
                  type="button"
                  onClick={() => setIsPlaying((v) => !v)}
                  className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#0B1F36]/15 text-xs font-semibold text-[#0B1F36] hover:bg-[#F4F8FB] cursor-pointer"
                >
                  {isPlaying ? <Pause size={14} weight="bold" /> : <Play size={14} weight="fill" />}
                  <span>{isPlaying ? t('videoModal.pause', 'Pausar') : t('videoModal.play', 'Reproducir')}</span>
                </button>
              )}

              <label className="inline-flex items-center gap-2 text-xs text-[#4A5B6D] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={dontShowAgain}
                  onChange={handleToggleDontShow}
                  className="w-4 h-4 accent-[#0B1F36] rounded cursor-pointer"
                />
                <span>{t('videoModal.dontShowAgain', 'No volver a mostrar al entrar')}</span>
              </label>
            </div>

            <button
              type="button"
              onClick={() => onClose?.()}
              className="min-h-[48px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1F36] hover:bg-[#133256] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>{t('videoModal.startNow', 'Empezar ahora')}</span>
              <ArrowRight size={15} weight="bold" className="text-[#00B4B8]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
