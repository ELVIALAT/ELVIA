// features/landing-v2/CommunityNetworkCanvas.jsx
// Diagrama arquitectónico limpio de Comunidad y Red de Aliados alrededor de "Persona".

const NODE_POSITIONS = [
  { x: 118, y: 68, anchor: 'middle' },
  { x: 362, y: 68, anchor: 'middle' },
  { x: 118, y: 272, anchor: 'middle' },
  { x: 362, y: 272, anchor: 'middle' },
]

export default function CommunityNetworkCanvas({ t }) {
  const nodes = t.nodes || []

  return (
    <div
      data-testid="community-network-canvas"
      className="rounded-3xl bg-[#132033] border border-white/12 p-5 sm:p-6"
    >
      <svg
        viewBox="0 0 480 340"
        className="w-full h-auto block"
        role="img"
        aria-label={t.ariaLabel}
      >
        {/* Anillos arquitectónicos de conexión */}
        <circle
          cx="240"
          cy="170"
          r="116"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.1"
          strokeWidth="1.2"
          strokeDasharray="4 6"
        />
        <circle
          cx="240"
          cy="170"
          r="66"
          fill="none"
          stroke="#00B4B8"
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />

        {/* Arcos puente hacia los 4 nodos aliados */}
        {NODE_POSITIONS.map((pos, idx) => (
          <path
            key={idx}
            d={`M 240 170 Q ${(240 + pos.x) / 2} ${idx < 2 ? 105 : 235} ${pos.x} ${pos.y}`}
            fill="none"
            stroke="#00B4B8"
            strokeOpacity="0.55"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ))}

        {/* Nodos periféricos */}
        {NODE_POSITIONS.map((pos, idx) => {
          const label = nodes[idx] || ''
          return (
            <g key={idx}>
              <rect
                x={pos.x - 86}
                y={pos.y - 24}
                width="172"
                height="48"
                rx="14"
                fill="#0E1726"
                stroke="#00B4B8"
                strokeOpacity="0.45"
                strokeWidth="1.4"
              />
              <text
                x={pos.x}
                y={pos.y + 5}
                textAnchor={pos.anchor}
                fill="#FFFFFF"
                fontSize="12.5"
                fontWeight="600"
              >
                {label}
              </text>
            </g>
          )
        })}

        {/* Núcleo "Persona" en terracota cálida */}
        <circle cx="240" cy="170" r="46" fill="#D96B43" />
        <circle cx="240" cy="170" r="54" fill="none" stroke="#D96B43" strokeOpacity="0.35" strokeWidth="1.5" />
        <text
          x="240"
          y="175"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="15"
          fontWeight="700"
        >
          {t.center}
        </text>
      </svg>
    </div>
  )
}
