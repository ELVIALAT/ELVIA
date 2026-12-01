// features/interview/components/AvatarEntrevistador.jsx
// Avatar ejecutivo ilustrado en SVG con parpadeo natural y lip-sync reactivo en tiempo real
// al nivel de audio (Web Audio API AnalyserNode o onda sintética para speechSynthesis).
import React from 'react'
import { getEntrevistadorMeta } from '../constants'

const PALETAS = {
  sofia: {
    bgFrom: '#0c273a',
    bgTo: '#0f3d44',
    accent: '#14b8c4',
    blazer: '#1e3a5f',
    shirt: '#f8fafc',
    skin: '#f1c6a8',
    skinShade: '#dfa885',
    hair: '#2a1d17',
    lip: '#c25b64',
    glasses: false,
    hairStyle: 'bob',
  },
  andres: {
    bgFrom: '#0f172a',
    bgTo: '#1e2952',
    accent: '#6366f1',
    blazer: '#1e293b',
    shirt: '#e0e7ff',
    skin: '#e7b998',
    skinShade: '#d19c78',
    hair: '#1f2937',
    lip: '#9f5d52',
    glasses: true,
    hairStyle: 'short',
  },
  elena: {
    bgFrom: '#171332',
    bgTo: '#2e1a47',
    accent: '#a78bfa',
    blazer: '#312e81',
    shirt: '#f5f3ff',
    skin: '#f3ccb2',
    skinShade: '#dfae8f',
    hair: '#451a03',
    lip: '#be4d63',
    glasses: false,
    hairStyle: 'long',
  },
}

export default function AvatarEntrevistador({
  entrevistador = 'HR',
  hablando = false,
  escuchando = false,
  nivelVoz = 0,
}) {
  const meta = getEntrevistadorMeta(entrevistador)
  const p = PALETAS[meta.avatarId] || PALETAS.sofia

  // Normalizar nivel de voz 0..1 para apertura de boca y ondas
  const amp = hablando ? Math.max(0.15, Math.min(1, Number(nivelVoz) || 0)) : 0
  const mouthHeight = hablando ? 3 + amp * 11 : 0
  const mouthWidth  = hablando ? 18 + amp * 5 : 22

  const barHeights = [0.45, 0.85, 1.0, 0.72, 0.5].map((mult, idx) => {
    if (!hablando) return 4
    const phase = ((idx % 2 === 0 ? 1 : 0.8) * amp * mult)
    return Math.max(5, Math.round(6 + phase * 22))
  })

  const estadoTexto = hablando
    ? 'Hablando...'
    : escuchando
      ? 'Escuchándote...'
      : 'En sala · listo'

  return (
    <div
      className="relative rounded-2xl overflow-hidden select-none border border-slate-800/40 shadow-lg"
      style={{
        background: `radial-gradient(circle at 50% 30%, ${p.bgTo} 0%, ${p.bgFrom} 100%)`,
      }}
    >
      <style>{`
        @keyframes elviaBlink {
          0%, 92%, 100% { transform: scaleY(1); }
          96% { transform: scaleY(0.08); }
        }
        @keyframes elviaBreathe {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-1.8px); }
        }
        .elvia-avatar-eyes {
          transform-origin: 120px 102px;
          animation: elviaBlink 4.6s infinite;
        }
        .elvia-avatar-head {
          animation: elviaBreathe 3.8s ease-in-out infinite;
        }
      `}</style>

      {/* Halo reactivo a la voz */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-150"
        style={{
          opacity: hablando ? 0.35 + amp * 0.45 : 0.08,
          background: `radial-gradient(circle at 50% 44%, ${p.accent}55 0%, transparent 62%)`,
        }}
      />

      {/* Badge superior estilo videollamada */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-3 pb-1">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/35 backdrop-blur-xs border border-white/10">
          <span
            className={`w-2 h-2 rounded-full ${
              hablando
                ? 'bg-emerald-400 animate-pulse'
                : escuchando
                  ? 'bg-rose-400 animate-pulse'
                  : 'bg-sky-400'
            }`}
          />
          <span className="text-[11px] font-semibold text-white/90 tracking-wide">{estadoTexto}</span>
        </div>

        {/* Ondas de audio reactivas */}
        <div className="flex items-center gap-1 h-7 px-2 rounded-full bg-black/30 border border-white/10" aria-hidden="true">
          {barHeights.map((h, i) => (
            <span
              key={i}
              className="w-1 rounded-full transition-all duration-75"
              style={{
                height: `${h}px`,
                backgroundColor: hablando ? p.accent : 'rgba(255,255,255,0.28)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Escenario SVG del Entrevistador */}
      <div className="relative z-10 flex justify-center pt-1 pb-2">
        <svg
          viewBox="0 0 240 215"
          className="w-52 h-44 sm:w-60 sm:h-52"
          role="img"
          aria-label={`Entrevistador virtual ${meta.nombre} (${meta.rolCorto})`}
        >
          <defs>
            <linearGradient id={`blazer-${meta.avatarId}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={p.blazer} />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>

          {/* Círculo de encuadre sutil */}
          <circle
            cx="120"
            cy="108"
            r="84"
            fill="rgba(255,255,255,0.04)"
            stroke={hablando ? p.accent : 'rgba(255,255,255,0.12)'}
            strokeWidth={hablando ? 2.5 : 1.2}
          />

          {/* Cabello posterior (para estilos femenino bob/long) */}
          {p.hairStyle === 'long' && (
            <path
              d="M72 95 C68 135, 70 165, 84 176 L156 176 C170 165, 172 135, 168 95 C166 52, 74 52, 72 95 Z"
              fill={p.hair}
            />
          )}
          {p.hairStyle === 'bob' && (
            <path
              d="M74 96 C72 128, 78 148, 92 152 L148 152 C162 148, 168 128, 166 96 C164 54, 76 54, 74 96 Z"
              fill={p.hair}
            />
          )}

          {/* Hombros y blazer ejecutivo */}
          <path
            d="M44 215 C46 172, 76 156, 120 156 C164 156, 194 172, 196 215 Z"
            fill={`url(#blazer-${meta.avatarId})`}
          />
          {/* Camisa / blusa interior */}
          <path d="M100 156 L120 198 L140 156 Z" fill={p.shirt} />
          {/* Solapas del blazer */}
          <path d="M98 156 L112 192 L88 182 Z" fill="rgba(255,255,255,0.08)" />
          <path d="M142 156 L128 192 L152 182 Z" fill="rgba(255,255,255,0.08)" />
          {/* Detalle corbata para Andrés o collar sutil para Sofía/Elena */}
          {meta.avatarId === 'andres' ? (
            <path d="M116 162 L124 162 L126 195 L120 202 L114 195 Z" fill={p.accent} opacity="0.9" />
          ) : (
            <path d="M106 164 Q120 173 134 164" fill="none" stroke={p.accent} strokeWidth="2" opacity="0.85" />
          )}

          {/* Cuello */}
          <rect x="108" y="136" width="24" height="25" rx="9" fill={p.skinShade} />

          {/* Cabeza animada */}
          <g className="elvia-avatar-head">
            {/* Orejas */}
            <circle cx="80" cy="108" r="7.5" fill={p.skinShade} />
            <circle cx="160" cy="108" r="7.5" fill={p.skinShade} />

            {/* Rostro */}
            <rect x="82" y="60" width="76" height="86" rx="36" fill={p.skin} />

            {/* Cabello frontal */}
            {p.hairStyle === 'short' ? (
              <path
                d="M80 96 C80 62, 100 50, 122 50 C145 50, 160 64, 160 94 C153 76, 136 72, 118 72 C100 72, 88 79, 80 96 Z"
                fill={p.hair}
              />
            ) : (
              <path
                d="M80 98 C80 60, 98 48, 120 48 C142 48, 160 60, 160 98 C151 78, 137 70, 118 71 C100 72, 88 80, 80 98 Z"
                fill={p.hair}
              />
            )}

            {/* Cejas */}
            <path
              d={hablando ? 'M95 92 Q104 88 112 91' : 'M95 93 Q104 90 112 92'}
              fill="none"
              stroke={p.hair}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d={hablando ? 'M128 91 Q136 88 145 92' : 'M128 92 Q136 90 145 93'}
              fill="none"
              stroke={p.hair}
              strokeWidth="2.6"
              strokeLinecap="round"
            />

            {/* Ojos con parpadeo */}
            <g className="elvia-avatar-eyes">
              <ellipse cx="104" cy="103" rx="4.4" ry="4.8" fill="#1e293b" />
              <circle cx="105.5" cy="101.4" r="1.4" fill="#ffffff" />
              <ellipse cx="136" cy="103" rx="4.4" ry="4.8" fill="#1e293b" />
              <circle cx="137.5" cy="101.4" r="1.4" fill="#ffffff" />
            </g>

            {/* Lentes ejecutivos (Andrés) */}
            {p.glasses && (
              <g stroke="#334155" strokeWidth="1.9" fill="rgba(255,255,255,0.08)">
                <rect x="92" y="95" width="23" height="15" rx="4" />
                <rect x="125" y="95" width="23" height="15" rx="4" />
                <line x1="115" y1="102" x2="125" y2="102" />
              </g>
            )}

            {/* Nariz sutil */}
            <path d="M120 104 L118 115 L123 116" fill="none" stroke={p.skinShade} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

            {/* Mejillas suaves */}
            <ellipse cx="95" cy="116" rx="6" ry="3.2" fill="#e11d48" opacity="0.1" />
            <ellipse cx="145" cy="116" rx="6" ry="3.2" fill="#e11d48" opacity="0.1" />

            {/* Boca con lip-sync reactivo */}
            {hablando ? (
              <g>
                <ellipse
                  cx="120"
                  cy="128"
                  rx={mouthWidth / 2}
                  ry={mouthHeight / 2}
                  fill="#6b1d28"
                  stroke={p.lip}
                  strokeWidth="1.8"
                />
                {/* Dientes superiores visibles al abrir la boca */}
                {mouthHeight > 6 && (
                  <rect
                    x={120 - mouthWidth / 3}
                    y={128 - mouthHeight / 2 + 1}
                    width={(mouthWidth * 2) / 3}
                    height="2.6"
                    rx="1.2"
                    fill="#ffffff"
                    opacity="0.92"
                  />
                )}
              </g>
            ) : (
              <path
                d="M109 127 Q120 134 131 127"
                fill="none"
                stroke={p.lip}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            )}
          </g>
        </svg>
      </div>

      {/* Pie del entrevistador */}
      <div className="relative z-10 px-4 py-2.5 bg-black/30 border-t border-white/10 flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-white leading-tight">{meta.nombre}</p>
          <p className="text-[11px] text-white/70">{meta.rolCorto} · ELVIA®</p>
        </div>
        <span
          className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border"
          style={{
            color: '#fff',
            backgroundColor: `${p.accent}33`,
            borderColor: `${p.accent}77`,
          }}
        >
          IA en vivo
        </span>
      </div>
    </div>
  )
}
