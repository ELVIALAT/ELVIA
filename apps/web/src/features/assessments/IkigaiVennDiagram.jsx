// Diagrama Venn SVG puro para Ikigai 2.0 (DESIGN.md: #0B1F36 / #00B4B8 / #007A7D / #FAF9F6).
// Colores inline explícitos para renderizado nítido tanto en web como en html2pdf.js (forPdf=true).
import { useTranslation } from 'react-i18next'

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

  const ariaSummary = `${labels.center} ${ikigaiIndex}%: ${labels.love} ${love}%, ${labels.good} ${good}%, ${labels.need} ${need}%, ${labels.paid} ${paid}%`

  return (
    <div
      className={className}
      style={{
        backgroundColor: '#FAF9F6',
        border: '1px solid #E2E8F0',
        borderRadius: forPdf ? 12 : 16,
        padding: forPdf ? 10 : 16,
      }}
    >
      <svg
        viewBox="0 0 460 400"
        width={forPdf ? 340 : undefined}
        height={forPdf ? 295 : undefined}
        role="img"
        aria-label={ariaSummary}
        style={{
          width: forPdf ? 340 : '100%',
          height: 'auto',
          display: 'block',
          margin: '0 auto',
          fontFamily: "'Elms Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        }}
      >
        {/* 4 Círculos principales */}
        <circle
          cx="230"
          cy="132"
          r="98"
          fill="rgba(0, 180, 184, 0.14)"
          stroke="#00B4B8"
          strokeWidth="1.75"
        />
        <circle
          cx="158"
          cy="200"
          r="98"
          fill="rgba(11, 31, 54, 0.08)"
          stroke="#0B1F36"
          strokeWidth="1.75"
        />
        <circle
          cx="302"
          cy="200"
          r="98"
          fill="rgba(0, 122, 125, 0.13)"
          stroke="#007A7D"
          strokeWidth="1.75"
        />
        <circle
          cx="230"
          cy="268"
          r="98"
          fill="rgba(51, 92, 129, 0.10)"
          stroke="#335C81"
          strokeWidth="1.75"
        />

        {/* Etiquetas exteriores de los 4 círculos */}
        <g textAnchor="middle">
          <text x="230" y="66" fontSize="11" fontWeight="700" fill="#007A7D">
            {labels.love}
          </text>
          <text x="230" y="83" fontSize="15" fontWeight="800" fill="#0B1F36">
            {love}%
          </text>

          <text x="98" y="196" fontSize="10.5" fontWeight="700" fill="#0B1F36">
            {labels.good}
          </text>
          <text x="98" y="213" fontSize="15" fontWeight="800" fill="#0B1F36">
            {good}%
          </text>

          <text x="362" y="196" fontSize="10.5" fontWeight="700" fill="#007A7D">
            {labels.need}
          </text>
          <text x="362" y="213" fontSize="15" fontWeight="800" fill="#0B1F36">
            {need}%
          </text>

          <text x="230" y="328" fontSize="11" fontWeight="700" fill="#335C81">
            {labels.paid}
          </text>
          <text x="230" y="345" fontSize="15" fontWeight="800" fill="#0B1F36">
            {paid}%
          </text>
        </g>

        {/* 4 Intersecciones */}
        <g textAnchor="middle">
          <text x="155" y="141" fontSize="10" fontWeight="700" fill="#0B1F36">
            {labels.passion}
          </text>
          <text x="155" y="155" fontSize="11.5" fontWeight="800" fill="#007A7D">
            {passion}%
          </text>

          <text x="305" y="141" fontSize="10" fontWeight="700" fill="#0B1F36">
            {labels.mission}
          </text>
          <text x="305" y="155" fontSize="11.5" fontWeight="800" fill="#007A7D">
            {mission}%
          </text>

          <text x="155" y="254" fontSize="10" fontWeight="700" fill="#0B1F36">
            {labels.profession}
          </text>
          <text x="155" y="268" fontSize="11.5" fontWeight="800" fill="#335C81">
            {profession}%
          </text>

          <text x="305" y="254" fontSize="10" fontWeight="700" fill="#0B1F36">
            {labels.vocation}
          </text>
          <text x="305" y="268" fontSize="11.5" fontWeight="800" fill="#335C81">
            {vocation}%
          </text>
        </g>

        {/* Centro Ikigai */}
        <circle
          cx="230"
          cy="200"
          r="34"
          fill="#0B1F36"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
        <text
          x="230"
          y="196"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="700"
          letterSpacing="0.8"
          fill="#7CE3E5"
        >
          {labels.center}
        </text>
        <text
          x="230"
          y="214"
          textAnchor="middle"
          fontSize="14"
          fontWeight="800"
          fill="#FFFFFF"
        >
          {ikigaiIndex}%
        </text>
      </svg>
    </div>
  )
}
