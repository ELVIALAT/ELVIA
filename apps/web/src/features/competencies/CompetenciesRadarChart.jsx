// Gráfico de Radar de Competencias 2.0 con banda objetivo sombreada (Recharts + DESIGN.md)
import { useTranslation } from 'react-i18next'
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
  Legend,
} from 'recharts'
import { formatGap, getLevelBadgeStyle } from './bandUtils'

export default function CompetenciesRadarChart({ scores = [], onSelectCompetency }) {
  const { t } = useTranslation('career')

  const chartData = scores.map((s) => ({
    id: s.id,
    subject: s.shortName || s.name || s.id,
    fullName: s.name || s.shortName || s.id,
    score: Number(s.score || 0),
    expected: Number(s.expected || 0),
    gap: Number(s.gap || 0),
    fitPct: Number(s.fitPct || 0),
  }))

  return (
    <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-2xl p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <h4 className="text-sm font-semibold text-[#0B1F36]">
            {t('competencies.results.radarTitle', 'Mapa de ajuste frente al perfil objetivo')}
          </h4>
          <p className="text-xs text-[#64748B]">
            {t('competencies.results.radarSubtitle', 'El área turquesa punteada representa el estándar esperado para tu banda.')}
          </p>
        </div>
      </div>

      <div className="w-full h-[330px] sm:h-[370px]" data-testid="competencies-radar-wrapper">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="72%" data={chartData}>
            <PolarGrid stroke="rgba(11, 31, 54, 0.12)" />
            <PolarAngleAxis
              dataKey="subject"
              tick={{ fill: '#0B1F36', fontSize: 11, fontWeight: 500 }}
            />
            <PolarRadiusAxis
              angle={90}
              domain={[0, 10]}
              tickCount={6}
              tick={{ fill: '#64748B', fontSize: 10 }}
              axisLine={false}
            />
            <Radar
              name={t('competencies.results.expectedLegend', 'Valor esperado (banda)')}
              dataKey="expected"
              stroke="#007A7D"
              strokeWidth={1.8}
              strokeDasharray="4 4"
              fill="#00B4B8"
              fillOpacity={0.14}
            />
            <Radar
              name={t('competencies.results.currentLegend', 'Tu puntaje actual')}
              dataKey="score"
              stroke="#0B1F36"
              strokeWidth={2.2}
              fill="#0B1F36"
              fillOpacity={0.22}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: 'rgba(11, 31, 54, 0.14)',
                borderRadius: '12px',
                fontSize: '12px',
                color: '#0B1F36',
              }}
              formatter={(value, name) => [`${Number(value).toFixed(1)} / 10`, name]}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Acceso rápido a detalles desde el radar */}
      <div className="mt-4 pt-4 border-t border-[#0B1F36]/10">
        <p className="text-xs font-medium text-[#64748B] mb-2.5">
          {t('competencies.results.radarSelectPrompt', 'Selecciona una competencia para ver su plan de 30 días y preguntas STAR:')}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {scores.map((item) => {
            const st = getLevelBadgeStyle(item.level)
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectCompetency?.(item)}
                className="min-h-[48px] px-3 py-2 rounded-xl border border-[#0B1F36]/10 bg-[#FAF9F6] hover:bg-[#F4F8FB] hover:border-[#00B4B8] transition-colors flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <span className="text-xs font-medium text-[#0B1F36] truncate">
                  {item.shortName || item.name}
                </span>
                <span className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full border tabular-nums ${st.bg} ${st.text} ${st.border}`}>
                  {Number(item.score).toFixed(1)} ({formatGap(item.gap)})
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
