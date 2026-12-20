// features/salary-guide/components/SalaryBandBar.jsx — Banda visual P25/P50/P75 ELVIA v3.

function formatMoney(value, currency = 'MXN', locale = 'es-MX') {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  return `${currency} ${Math.round(Number(value)).toLocaleString(locale)}`
}

export default function SalaryBandBar({
  band,
  currency = 'MXN',
  currentValue = null,
  expectedValue = null,
  currentLabel = 'Actual',
  expectedLabel = 'Expectativa',
  locale = 'es-MX',
}) {
  if (!band) return null
  const p25 = Number(band.p25)
  const p50 = Number(band.p50)
  const p75 = Number(band.p75)
  const span = Math.max(p75 - p25, 1)
  const domainMin = Math.max(0, p25 - span * 0.45)
  const domainMax = p75 + span * 0.45
  const domainSpan = Math.max(domainMax - domainMin, 1)

  const toPct = (v) => {
    const raw = ((Number(v) - domainMin) / domainSpan) * 100
    return Math.min(96, Math.max(4, raw))
  }

  const leftP25 = toPct(p25)
  const leftP50 = toPct(p50)
  const leftP75 = toPct(p75)
  const widthBand = Math.max(leftP75 - leftP25, 4)

  return (
    <div className="space-y-4">
      <div className="relative pt-8 pb-9 px-2">
        {/* Track base */}
        <div className="relative h-4 w-full rounded-full bg-[#E6EFF4]">
          {/* Active P25–P75 range */}
          <div
            className="absolute top-0 h-4 rounded-full bg-gradient-to-r from-[#8BE1E3] via-[#00B4B8] to-[#007A7D]"
            style={{ left: `${leftP25}%`, width: `${widthBand}%` }}
          />

          {/* P25 / P50 / P75 ticks */}
          {[
            { label: 'P25', val: p25, left: leftP25, highlight: false },
            { label: 'P50', val: p50, left: leftP50, highlight: true },
            { label: 'P75', val: p75, left: leftP75, highlight: false },
          ].map((tick) => (
            <div
              key={tick.label}
              className="absolute top-1/2 -translate-x-1/2"
              style={{ left: `${tick.left}%` }}
            >
              <div
                className={`mx-auto -mt-2.5 w-0.5 ${
                  tick.highlight ? 'h-5 bg-[#0B1F36]' : 'h-4 bg-[#0B1F36]/40'
                }`}
              />
              <div className="mt-1.5 text-center whitespace-nowrap">
                <div className={`text-[11px] font-bold ${tick.highlight ? 'text-[#0B1F36]' : 'text-[#52657A]'}`}>
                  {tick.label}
                </div>
                <div className="text-[11px] text-[#52657A] tabular-nums">
                  {formatMoney(tick.val, currency, locale)}
                </div>
              </div>
            </div>
          ))}

          {/* Current salary marker */}
          {currentValue > 0 && (
            <div
              className="absolute -top-7 -translate-x-1/2 z-10 flex flex-col items-center"
              style={{ left: `${toPct(currentValue)}%` }}
            >
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0B1F36] text-white whitespace-nowrap shadow-sm">
                {currentLabel}
              </span>
              <div className="w-3 h-3 rounded-full bg-[#0B1F36] border-2 border-white shadow mt-0.5" />
            </div>
          )}

          {/* Expected salary marker */}
          {expectedValue > 0 && (
            <div
              className="absolute -top-7 -translate-x-1/2 z-20 flex flex-col items-center"
              style={{ left: `${toPct(expectedValue)}%` }}
            >
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#007A7D] text-white whitespace-nowrap shadow-sm">
                {expectedLabel}
              </span>
              <div className="w-3 h-3 rounded-full bg-[#00B4B8] border-2 border-white shadow mt-0.5" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
