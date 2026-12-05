// features/interview/components/AvatarEntrevistador.jsx
// Avatar oficial fotorealista de ELVIA estilo videollamada ejecutiva,
// con halo y ecualizador de audio reactivos en tiempo real (Web Audio API / speechSynthesis).
import React from 'react'
import { useTranslation } from 'react-i18next'
import { getEntrevistadorMeta } from '../constants'

export default function AvatarEntrevistador({
  entrevistador = 'HR',
  hablando = false,
  escuchando = false,
  nivelVoz = 0,
}) {
  const { t } = useTranslation('interview')
  const meta = getEntrevistadorMeta(entrevistador)
  const accent = meta.accent || '#019DF4'
  const roleShort = t(`interviewers.${meta.value}.roleShort`, { defaultValue: meta.rolCorto })

  // Normalizar nivel de voz 0..1 para halo, respiración y barras reactivas
  const amp = hablando ? Math.max(0.18, Math.min(1, Number(nivelVoz) || 0)) : 0

  const barHeights = [0.45, 0.85, 1.0, 0.72, 0.5].map((mult, idx) => {
    if (!hablando) return 4
    const phase = (idx % 2 === 0 ? 1 : 0.8) * amp * mult
    return Math.max(5, Math.round(6 + phase * 20))
  })

  const estadoTexto = hablando
    ? t('avatar.status.speaking')
    : escuchando
      ? t('avatar.status.listening')
      : t('avatar.status.ready')

  return (
    <div
      className="relative rounded-2xl overflow-hidden select-none bg-slate-950 shadow-lg flex flex-col justify-between min-h-[268px] sm:min-h-[290px] transition-all duration-150"
      style={{
        border: hablando ? `2px solid ${accent}` : '1px solid rgba(15, 23, 42, 0.35)',
        boxShadow: hablando
          ? `0 0 ${Math.round(16 + amp * 20)}px ${accent}55, 0 10px 25px rgba(2, 6, 23, 0.35)`
          : '0 8px 20px rgba(2, 6, 23, 0.2)',
      }}
    >
      {/* Retrato oficial de estudio en full-bleed estilo videollamada */}
      <img
        src={meta.avatarUrl}
        alt={t('avatar.alt', { name: meta.nombre, role: roleShort })}
        className="absolute inset-0 w-full h-full object-cover object-[center_20%] transition-transform duration-150 ease-out"
        style={{
          transform: hablando ? `scale(${(1.01 + amp * 0.022).toFixed(4)})` : 'scale(1)',
        }}
      />

      {/* Viñeta sutil superior e inferior para legibilidad de overlays */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(2,6,23,0.52) 0%, rgba(2,6,23,0.06) 30%, rgba(2,6,23,0.08) 64%, rgba(2,6,23,0.82) 100%)',
        }}
      />

      {/* Halo reactivo de voz en el perímetro */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-150"
        style={{
          opacity: hablando ? 0.22 + amp * 0.35 : 0,
          boxShadow: `inset 0 0 36px ${accent}`,
        }}
      />

      {/* Barra superior estilo videollamada */}
      <div className="relative z-10 flex items-center justify-between px-3.5 pt-3">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-950/65 backdrop-blur-sm border border-white/15">
          <span
            className={`w-2 h-2 rounded-full ${
              hablando
                ? 'bg-emerald-400 animate-pulse'
                : escuchando
                  ? 'bg-rose-400 animate-pulse'
                  : 'bg-sky-400'
            }`}
          />
          <span className="text-[11px] font-semibold text-white tracking-wide">{estadoTexto}</span>
        </div>

        {/* Ondas de audio reactivas */}
        <div
          className="flex items-center gap-1 h-7 px-2.5 rounded-full bg-slate-950/65 backdrop-blur-sm border border-white/15"
          aria-hidden="true"
        >
          {barHeights.map((h, i) => (
            <span
              key={i}
              className="w-1 rounded-full transition-all duration-75"
              style={{
                height: `${h}px`,
                backgroundColor: hablando ? accent : 'rgba(255,255,255,0.38)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Pie del entrevistador */}
      <div className="relative z-10 px-4 py-2.5 bg-slate-950/55 backdrop-blur-sm border-t border-white/10 flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-white leading-tight">{meta.nombre}</p>
          <p className="text-[11px] text-white/80">{roleShort}</p>
        </div>
        <span
          className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border"
          style={{
            color: '#fff',
            backgroundColor: `${accent}44`,
            borderColor: `${accent}99`,
          }}
        >
          {t('avatar.liveBadge')}
        </span>
      </div>
    </div>
  )
}
