// Diagrama Venn SVG puro para Ikigai 2.0 (DESIGN.md: #0B1F36 / #00B4B8 / #007A7D / #FAF9F6).
// Colores inline explícitos para renderizado nítido tanto en web como en html2pdf.js (forPdf=true).
import { useTranslation } from 'react-i18next'

function splitLabelTwoLines(text) {
  const clean = String(text || '').trim()
  if (clean.length <= 12 || !clean.includes(' ')) return [clean]
  const words = clean.split(/\s+/)
  if (words.length < 2) return [clean]
  const mid = clean.length / 2
  let bestIdx = 1
  let bestDiff = Infinity
  let acc = 0
  for (let i = 0; i < words.length - 1; i++) {
    acc += words[i].length + (i > 0 ? 1 : 0)
    const diff = Math.abs(acc - mid)
    if (diff < bestDiff) {
      bestDiff = diff
      bestIdx = i + 1
    }
  }
  return [words.slice(0, bestIdx).join(' '), words.slice(bestIdx).join(' ')]
}

export default function IkigaiVennDiagram({
  pillarScores = {},
  intersections = {},
  forPdf = false,
  className = '',
}) {
  const { t } = useTranslation('career')

  const love = Math.round(Number(pillarScores?.love ?? 0))
  const good = Math.round(Number(pillarScores?.good ?? 0))
  const need = Math.round(Number(pillarScores?.need ?? 0))
  const paid = Math.round(Number(pillarScores?.paid ?? 0))
  const ikigaiIndex = Math.round(
    Number(pillarScores?.ikigaiIndex ?? (love + good + need + paid) / 4)
  )

  const passion = Math.round(Number(intersections?.passion ?? (love + good) / 2))
  const mission = Math.round(Number(intersections?.mission ?? (love + need) / 2))
  const profession = Math.round(Number(intersections?.profession ?? (good + paid) / 2))
  const vocation = Math.round(Number(intersections?.vocation ?? (need + paid) / 2))

  const labels = {
    love: t('ikigaiV2.venn.love', 'Lo que amas'),
    good: t('ikigaiV2.venn.good', 'En lo que destacas'),
    need: t('ikigaiV2.venn.need', 'El mundo necesita'),
    paid: t('ikigaiV2.venn.paid', 'Por lo que te pagan'),
    passion: t('ikigaiV2.venn.passion', 'Pasión'),
    mission: t('ikigaiV2.venn.mission', 'Misión'),
    profession: t('ikigaiV2.venn.profession', 'Profesión'),
    vocation: t('ikigaiV2.venn.vocation', 'Vocación'),
    center: t('ikigaiV2.venn.center', 'IKIGAI'),
  }

  const goodLines = splitLabelTwoLines(labels.good)
  const needLines = splitLabelTwoLines(labels.need)

  const ariaSummary = `${labels.center} ${ikigaiIndex}%: ${labels.love} ${love}%, ${labels.good} ${good}%, ${labels.need} ${need}%, ${labels.paid} ${paid}%`

  return (
    <div
      className={className}
      style={{
        backgroundColor: '#FAF9F6',
        border: '1px solid #E2E8F0',
        borderRadius: forPdf ? 12 : 16,
        padding: forPdf ? 8 : 12,
      }}
    >
      <svg
        viewBox="0 0 440 420"
        width={forPdf ? 260 : undefined}
        height={forPdf ? 248 : undefined}
        role="img"
        aria-label={ariaSummary}
        style={{
          width: '100%',
          maxWidth: forPdf ? 270 : 540,
          height: 'auto',
          display: 'block',
          margin: '0 auto',
          fontFamily: "'Elms Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        }}
      >
        {/* 4 Círculos principales (r=114, offset=82 alrededor del centro 220,210) */}
        <circle
          cx="220"
          cy="128"
          r="114"
          fill="rgba(0, 180, 184, 0.14)"
          stroke="#00B4B8"
          strokeWidth="1.75"
        />
        <circle
          cx="138"
          cy="210"
          r="114"
          fill="rgba(11, 31, 54, 0.08)"
          stroke="#0B1F36"
          strokeWidth="1.75"
        />
        <circle
          cx="302"
          cy="210"
          r="114"
          fill="rgba(0, 122, 125, 0.13)"
          stroke="#007A7D"
          strokeWidth="1.75"
        />
        <circle
          cx="220"
          cy="292"
          r="114"
          fill="rgba(51, 92, 129, 0.10)"
          stroke="#335C81"
          strokeWidth="1.75"
        />

        {/* Etiquetas exteriores de los 4 círculos */}
        <g textAnchor="middle">
          <text x="220" y="58" fontSize="12.5" fontWeight="700" fill="#007A7D">
            {labels.love}
          </text>
          <text x="220" y="80" fontSize="19" fontWeight="800" fill="#0B1F36">
            {love}%
          </text>

          <text x="76" y={goodLines.length > 1 ? 192 : 204} fontSize="11.5" fontWeight="700" fill="#0B1F36">
            {goodLines.map((line, idx) => (
              <tspan key={idx} x="76" dy={idx === 0 ? 0 : 15}>
                {line}
              </tspan>
            ))}
          </text>
          <text x="76" y="230" fontSize="19" fontWeight="800" fill="#0B1F36">
            {good}%
          </text>

          <text x="364" y={needLines.length > 1 ? 192 : 204} fontSize="11.5" fontWeight="700" fill="#007A7D">
            {needLines.map((line, idx) => (
              <tspan key={idx} x="364" dy={idx === 0 ? 0 : 15}>
                {line}
              </tspan>
            ))}
          </text>
          <text x="364" y="230" fontSize="19" fontWeight="800" fill="#0B1F36">
            {need}%
          </text>

          <text x="220" y="344" fontSize="12.5" fontWeight="700" fill="#335C81">
            {labels.paid}
          </text>
          <text x="220" y="367" fontSize="19" fontWeight="800" fill="#0B1F36">
            {paid}%
          </text>
        </g>

        {/* 4 Intersecciones */}
        <g textAnchor="middle">
          <text x="158" y="148" fontSize="11" fontWeight="700" fill="#0B1F36">
            {labels.passion}
          </text>
          <text x="158" y="165" fontSize="13" fontWeight="800" fill="#007A7D">
            {passion}%
          </text>

          <text x="282" y="148" fontSize="11" fontWeight="700" fill="#0B1F36">
            {labels.mission}
          </text>
          <text x="282" y="165" fontSize="13" fontWeight="800" fill="#007A7D">
            {mission}%
          </text>

          <text x="158" y="264" fontSize="11" fontWeight="700" fill="#0B1F36">
            {labels.profession}
          </text>
          <text x="158" y="281" fontSize="13" fontWeight="800" fill="#335C81">
            {profession}%
          </text>

          <text x="282" y="264" fontSize="11" fontWeight="700" fill="#0B1F36">
            {labels.vocation}
          </text>
          <text x="282" y="281" fontSize="13" fontWeight="800" fill="#335C81">
            {vocation}%
          </text>
        </g>

        {/* Centro Ikigai */}
        <circle
          cx="220"
          cy="210"
          r="38"
          fill="#0B1F36"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
        <text
          x="220"
          y="205"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="700"
          letterSpacing="0.8"
          fill="#7CE3E5"
        >
          {labels.center}
        </text>
        <text
          x="220"
          y="225"
          textAnchor="middle"
          fontSize="17"
          fontWeight="800"
          fill="#FFFFFF"
        >
          {ikigaiIndex}%
        </text>
      </svg>
    </div>
  )
}
