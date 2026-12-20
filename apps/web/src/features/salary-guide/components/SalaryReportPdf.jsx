// features/salary-guide/components/SalaryReportPdf.jsx — Plantilla ejecutiva PDF (html2pdf.js).

function fmt(val, currency, locale) {
  if (val == null || !Number.isFinite(Number(val))) return '—'
  return `${currency} ${Math.round(Number(val)).toLocaleString(locale)}`
}

export default function SalaryReportPdf({ reportData, aiStrategy, locale = 'es' }) {
  if (!reportData) return null
  const isEn = locale === 'en'
  const dateLocale = isEn ? 'en-US' : 'es-MX'
  const { edition, benchmark, comparison } = reportData
  const cur = comparison.benchmarkCurrency
  const benchM = comparison.benchmark.monthlyLocal
  const benchUsd = comparison.benchmark.monthlyUsd
  const current = comparison.current
  const expected = comparison.expected
  const roleTitle = isEn ? benchmark.role_title_en : benchmark.role_title_es
  const methodology = isEn ? edition?.methodology_note_en : edition?.methodology_note_es

  return (
    <div
      style={{
        fontFamily: "'Elms Sans', Arial, sans-serif",
        color: '#0B1F36',
        backgroundColor: '#FFFFFF',
        padding: '28px',
        width: '740px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #00B4B8', paddingBottom: '12px', marginBottom: '20px' }}>
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', color: '#007A7D', textTransform: 'uppercase' }}>
            {isEn ? 'ELVIA Salary Guide' : 'Guía Salarial ELVIA'}
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, margin: '4px 0 2px', color: '#0B1F36' }}>
            {roleTitle}
          </h1>
          <div style={{ fontSize: '12px', color: '#52657A' }}>
            {benchmark.functional_area} · {benchmark.country_code} · {edition?.title}
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: '11px', color: '#52657A' }}>
          <div>{new Date().toLocaleDateString(dateLocale)}</div>
          <div style={{ color: '#007A7D', fontWeight: 600 }}>
            {isEn ? 'Confidential · Private Report' : 'Confidencial · Informe Privado'}
          </div>
        </div>
      </div>

      {/* Market Band Table */}
      <div style={{ background: '#F4F8FB', borderRadius: '16px', padding: '16px', marginBottom: '18px' }}>
        <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '10px', color: '#0B1F36' }}>
          {isEn ? 'Gross Market Reference Band' : 'Banda Salarial Bruta de Referencia'}
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr style={{ textAlign: 'left', color: '#52657A', borderBottom: '1px solid #DCE7EE' }}>
              <th style={{ padding: '6px 4px' }}>{isEn ? 'Percentile' : 'Percentil'}</th>
              <th style={{ padding: '6px 4px' }}>{isEn ? 'Monthly (Local)' : 'Mensual (Local)'}</th>
              <th style={{ padding: '6px 4px' }}>{isEn ? 'Monthly (USD approx.)' : 'Mensual (USD aprox.)'}</th>
              <th style={{ padding: '6px 4px' }}>{isEn ? 'Annual (Local)' : 'Anual (Local)'}</th>
            </tr>
          </thead>
          <tbody>
            {['p25', 'p50', 'p75'].map((k) => (
              <tr key={k} style={{ borderBottom: '1px solid #E8F0F5', fontWeight: k === 'p50' ? 700 : 400 }}>
                <td style={{ padding: '7px 4px' }}>{k.toUpperCase()}{k === 'p50' ? (isEn ? ' (Median)' : ' (Mediana)') : ''}</td>
                <td style={{ padding: '7px 4px' }}>{fmt(benchM[k], cur, dateLocale)}</td>
                <td style={{ padding: '7px 4px' }}>{fmt(benchUsd[k], 'USD', dateLocale)}</td>
                <td style={{ padding: '7px 4px' }}>{fmt(comparison.benchmark.annualLocal[k], cur, dateLocale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Participant comparison */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '18px' }}>
        {current && (
          <div style={{ flex: 1, border: '1px solid #DCE7EE', borderRadius: '14px', padding: '14px' }}>
            <div style={{ fontSize: '11px', color: '#52657A', fontWeight: 700, textTransform: 'uppercase' }}>
              {isEn ? 'Current Compensation' : 'Compensación Actual'}
            </div>
            <div style={{ fontSize: '20px', fontWeight: 700, margin: '6px 0' }}>
              {fmt(current.monthlyBaseLocal, cur, dateLocale)}
            </div>
            <div style={{ fontSize: '11px', color: '#52657A', marginBottom: '6px' }}>
              {isEn ? 'Approx. USD:' : 'Equiv. USD:'} {fmt(current.monthlyBaseUsd, 'USD', dateLocale)} · {isEn ? 'Percentile' : 'Percentil'} P{current.percentile}
            </div>
            <div style={{ fontSize: '11px', color: '#0B1F36' }}>
              {isEn ? 'Gap vs P50:' : 'Brecha vs P50:'} <strong>{fmt(current.gapVsP50Monthly.amountLocal, cur, dateLocale)} ({current.gapVsP50Monthly.pct}%)</strong>
            </div>
            <div style={{ fontSize: '11px', color: '#0B1F36' }}>
              {isEn ? 'Annual total:' : 'Total anual:'} <strong>{fmt(current.annualTotalLocal, cur, dateLocale)}</strong>
            </div>
          </div>
        )}
        {expected && (
          <div style={{ flex: 1, border: '1px solid #8BE1E3', background: '#EBF8F8', borderRadius: '14px', padding: '14px' }}>
            <div style={{ fontSize: '11px', color: '#007A7D', fontWeight: 700, textTransform: 'uppercase' }}>
              {isEn ? 'Target Expectation' : 'Expectativa Salarial'}
            </div>
            <div style={{ fontSize: '20px', fontWeight: 700, margin: '6px 0', color: '#0B1F36' }}>
              {fmt(expected.monthlyBaseLocal, cur, dateLocale)}
            </div>
            <div style={{ fontSize: '11px', color: '#52657A', marginBottom: '6px' }}>
              {isEn ? 'Approx. USD:' : 'Equiv. USD:'} {fmt(expected.monthlyBaseUsd, 'USD', dateLocale)} · {isEn ? 'Percentile' : 'Percentil'} P{expected.percentile}
            </div>
            <div style={{ fontSize: '11px', color: '#0B1F36' }}>
              {isEn ? 'Gap vs P50:' : 'Brecha vs P50:'} <strong>{fmt(expected.gapVsP50Monthly.amountLocal, cur, dateLocale)} ({expected.gapVsP50Monthly.pct}%)</strong>
            </div>
          </div>
        )}
      </div>

      {/* Optional AI Strategy */}
      {aiStrategy && (
        <div style={{ border: '1px solid #DCE7EE', borderRadius: '14px', padding: '16px', marginBottom: '18px' }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#007A7D', marginBottom: '8px' }}>
            {isEn ? 'Negotiation Strategy' : 'Estrategia de Negociación'}
          </div>
          <p style={{ fontSize: '12px', margin: '0 0 10px', color: '#0B1F36' }}>{aiStrategy.summary}</p>
          <div style={{ display: 'flex', gap: '10px', fontSize: '11px', marginBottom: '10px' }}>
            <span><strong>{isEn ? 'Floor:' : 'Mínimo:'}</strong> {fmt(aiStrategy.recommended_range?.floor_monthly, cur, dateLocale)}</span>
            <span><strong>{isEn ? 'Target:' : 'Objetivo:'}</strong> {fmt(aiStrategy.recommended_range?.target_monthly, cur, dateLocale)}</span>
            <span><strong>{isEn ? 'Anchor:' : 'Ancla:'}</strong> {fmt(aiStrategy.recommended_range?.anchor_monthly, cur, dateLocale)}</span>
          </div>
          <ul style={{ fontSize: '11px', paddingLeft: '18px', margin: '0 0 10px', color: '#334155' }}>
            {(aiStrategy.arguments || []).map((arg, i) => <li key={i} style={{ marginBottom: '4px' }}>{arg}</li>)}
          </ul>
          <div style={{ background: '#F4F8FB', borderLeft: '3px solid #00B4B8', padding: '10px', fontSize: '11px', fontStyle: 'italic' }}>
            “{aiStrategy.expectation_script}”
          </div>
        </div>
      )}

      {/* Methodology */}
      <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '10px', fontSize: '10px', color: '#64748B', lineHeight: 1.45 }}>
        <strong>{isEn ? 'Methodology:' : 'Metodología:'}</strong> {methodology}
      </div>
    </div>
  )
}
