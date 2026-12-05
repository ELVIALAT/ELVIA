// features/finance/components/ReporteFinanzasPDF.jsx
// Reporte ejecutivo de Finanzas Personales en formato oficial ELVIA (794px, A4-friendly).
// Se renderiza tanto en vista previa modal (Mis Documentos) como offscreen para html2pdf.js.
import { createRoot } from 'react-dom/client'
import { Trans, useTranslation } from 'react-i18next'
import i18n from '../../../i18n'
import { generarPdf } from '../../../utils/pdf'
import { financeApi } from '../api'
import {
  normalizeFinanzas,
  calcularResumenFinanciero,
  calcularEvolucionMensual,
  formatMoney,
  formatYearMonth,
} from '../calculos'

const SEMAFORO_BADGE = {
  positivo:  { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  solido:    { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  atencion:  { bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  alerta:    { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
  sin_datos: { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
}

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function fmtYmLocale(ym, lang) {
  if (lang === 'en' && /^\d{4}-\d{2}$/.test(ym || '')) {
    const [y, m] = ym.split('-').map(Number)
    return `${EN_MONTHS[(m - 1) % 12]} ${y}`
  }
  return formatYearMonth(ym)
}

export default function ReporteFinanzasPDF({ data, nombre, titulo }) {
  const { t, i18n: i18nInst } = useTranslation('modules')
  const lang = i18nInst.language === 'en' ? 'en' : 'es'
  const displayName = nombre || t('finance.defaultParticipant')
  const displayTitle = titulo || t('finance.pdf.defaultTitle')
  const fin = normalizeFinanzas(data)
  const r = calcularResumenFinanciero(fin)
  const ev = calcularEvolucionMensual(fin)
  const semKey = SEMAFORO_BADGE[r.semaforo] ? r.semaforo : 'sin_datos'
  const badge = SEMAFORO_BADGE[semKey]
  const badgeLabel = t(`finance.pdf.semaforo.${semKey}`)
  const fechaStr = new Date(fin.updatedAt || Date.now()).toLocaleDateString(lang === 'en' ? 'en-US' : 'es-MX', {
    day: '2-digit', month: 'long', year: 'numeric',
  })

  const runwayLabel = r.flujoPositivoNormal
    ? t('finance.pdf.positiveFlow')
    : (r.runwayNormalMeses !== null ? t('finance.pdf.monthsValue', { count: r.runwayNormalMeses }) : '—')

  const runwayAustLabel = r.flujoPositivoAusteridad
    ? t('finance.pdf.positiveFlow')
    : (r.runwayAusteridadMeses !== null ? t('finance.pdf.monthsValue', { count: r.runwayAusteridadMeses }) : '—')

  const pct = (n) => (r.totalEgresosNormal > 0 ? `${Math.round((n / r.totalEgresosNormal) * 100)}%` : '0%')

  return (
    <div style={{
      width: 794,
      backgroundColor: '#ffffff',
      color: '#0f172a',
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
      boxSizing: 'border-box',
    }}>
      {/* Header Navy oficial ELVIA */}
      <div style={{
        background: 'linear-gradient(135deg, #0B1F36 0%, #102a49 100%)',
        color: '#ffffff',
        padding: '28px 36px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div>
          <img
            src="/LOGOS/ELVIA_logo_dark_bg.svg"
            alt="ELVIA"
            style={{ height: 28, width: 'auto', marginBottom: 10, display: 'block' }}
          />
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#5eead4' }}>
            {t('finance.pdf.headerEyebrow')}
          </div>
          <h1 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 800, color: '#ffffff' }}>
            {displayTitle}
          </h1>
        </div>
        <div style={{ textAlign: 'right', fontSize: 12, color: '#cbd5e1', lineHeight: 1.5 }}>
          <div style={{ fontWeight: 700, color: '#ffffff', fontSize: 14 }}>{displayName}</div>
          <div>{t('finance.pdf.cutoff', { date: fechaStr })}</div>
          <div>{t('finance.pdf.currency')} <strong style={{ color: '#5eead4' }}>{r.moneda}</strong></div>
        </div>
      </div>

      {/* Franja Cyan */}
      <div style={{ height: 4, background: 'linear-gradient(90deg, #14B8C4 0%, #059669 100%)' }} />

      <div style={{ padding: '24px 36px 28px' }}>
        {/* KPIs principales */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
          {[
            { label: t('finance.pdf.kpis.cushion'), val: formatMoney(r.colchonTotal, r.moneda), sub: t('finance.pdf.kpis.cushionSub', { amount: formatMoney(fin.liquidacionNeta, r.moneda) }), accent: '#0B1F36' },
            { label: t('finance.pdf.kpis.outflow'), val: formatMoney(r.totalEgresosNormal, r.moneda), sub: t('finance.pdf.kpis.outflowSub', { amount: formatMoney(r.totalBusqueda, r.moneda) }), accent: '#0f172a' },
            { label: t('finance.pdf.kpis.runwayNormal'), val: runwayLabel, sub: badgeLabel, accent: badge.color },
            { label: t('finance.pdf.kpis.runwayAusterity'), val: runwayAustLabel, sub: r.mesesExtraAusteridad > 0 ? t('finance.pdf.kpis.extraMonths', { count: r.mesesExtraAusteridad }) : t('finance.pdf.kpis.onlyEssentialSearch'), accent: '#059669' },
          ].map((k, i) => (
            <div key={i} style={{
              background: '#F5F8FC',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: '12px 14px',
            }}>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b' }}>
                {k.label}
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, color: k.accent, marginTop: 4 }}>
                {k.val}
              </div>
              <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>{k.sub}</div>
            </div>
          ))}
        </div>

        {/* Estado de Resultados Personal (P&L) */}
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', marginBottom: 18 }}>
          <div style={{
            background: '#0B1F36',
            color: '#ffffff',
            padding: '10px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.04em' }}>
              {t('finance.pdf.plTitle')}
            </span>
            <span style={{
              fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999,
              background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`,
            }}>
              {badgeLabel}
            </span>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <tbody>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '9px 16px', fontWeight: 700, color: '#047857' }}>{t('finance.pdf.plRows.income')}</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', color: '#64748b' }}>—</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', fontWeight: 800, color: '#047857' }}>
                  +{formatMoney(r.totalIngresos, r.moneda)}
                </td>
              </tr>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '9px 16px', fontWeight: 600 }}>{t('finance.pdf.plRows.fixed')}</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', color: '#64748b' }}>{pct(r.totalFijos)}</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', fontWeight: 700 }}>-{formatMoney(r.totalFijos, r.moneda)}</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '9px 16px', fontWeight: 600 }}>{t('finance.pdf.plRows.variable')}</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', color: '#64748b' }}>{pct(r.totalVariables)}</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', fontWeight: 700 }}>-{formatMoney(r.totalVariables, r.moneda)}</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '9px 16px', fontWeight: 600 }}>{t('finance.pdf.plRows.search')}</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', color: '#64748b' }}>{pct(r.totalBusqueda)}</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', fontWeight: 700 }}>-{formatMoney(r.totalBusqueda, r.moneda)}</td>
              </tr>
              <tr style={{ background: '#F5F8FC' }}>
                <td style={{ padding: '10px 16px', fontWeight: 800, color: '#0B1F36' }}>{t('finance.pdf.plRows.netBalance')}</td>
                <td style={{ padding: '10px 16px', textAlign: 'right', fontSize: 11, color: '#64748b' }}>
                  {r.balanceMensual >= 0 ? t('finance.pdf.plRows.surplus') : t('finance.pdf.plRows.deficit')}
                </td>
                <td style={{
                  padding: '10px 16px', textAlign: 'right', fontWeight: 800, fontSize: 13,
                  color: r.balanceMensual >= 0 ? '#047857' : '#b91c1c',
                }}>
                  {r.balanceMensual >= 0 ? '+' : '-'}{formatMoney(Math.abs(r.balanceMensual), r.moneda)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Proyección Emprendedora */}
        <div style={{
          background: 'linear-gradient(135deg, #f0fdfa 0%, #ecfdf5 100%)',
          border: '1px solid #99f6e4',
          borderRadius: 12,
          padding: '14px 18px',
          marginBottom: 18,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#0f766e' }}>
              {t('finance.pdf.entrepreneurship.eyebrow')}
            </div>
            <div style={{ fontSize: 12, color: '#334155', marginTop: 4, lineHeight: 1.45 }}>
              <Trans
                i18nKey="finance.pdf.entrepreneurship.body"
                ns="modules"
                values={{ months: r.mesesReservaEmprendimiento, amount: formatMoney(r.reservaSeguridad, r.moneda) }}
                components={{ b: <strong /> }}
              />
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#0f766e', textTransform: 'uppercase' }}>{t('finance.pdf.entrepreneurship.label')}</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: '#0B1F36' }}>
              {formatMoney(r.capitalInvertibleSeguro, r.moneda)}
            </div>
          </div>
        </div>

        {/* Historial mensual (si el usuario ya registró cierres mensuales) */}
        {ev.historial.length > 0 && (
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', marginBottom: 18 }}>
            <div style={{ background: '#f8fafc', padding: '8px 16px', borderBottom: '1px solid #e2e8f0', fontSize: 12, fontWeight: 700, color: '#0B1F36' }}>
              {ev.historial.length === 1
                ? t('finance.pdf.history.titleOne')
                : t('finance.pdf.history.titleMany', { count: ev.historial.length })}
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
              <thead>
                <tr style={{ background: '#F5F8FC', color: '#64748b', textAlign: 'left' }}>
                  <th style={{ padding: '7px 14px' }}>{t('finance.pdf.history.columns.month')}</th>
                  <th style={{ padding: '7px 14px', textAlign: 'right' }}>{t('finance.pdf.history.columns.income')}</th>
                  <th style={{ padding: '7px 14px', textAlign: 'right' }}>{t('finance.pdf.history.columns.outflows')}</th>
                  <th style={{ padding: '7px 14px', textAlign: 'right' }}>{t('finance.pdf.history.columns.balance')}</th>
                  <th style={{ padding: '7px 14px', textAlign: 'right' }}>{t('finance.pdf.history.columns.remaining')}</th>
                </tr>
              </thead>
              <tbody>
                {ev.historial.slice(-6).map((h) => (
                  <tr key={h.ym} style={{ borderTop: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '7px 14px', fontWeight: 700 }}>{fmtYmLocale(h.ym, lang)}</td>
                    <td style={{ padding: '7px 14px', textAlign: 'right', color: '#047857' }}>{formatMoney(h.ingresos, r.moneda)}</td>
                    <td style={{ padding: '7px 14px', textAlign: 'right' }}>{formatMoney(h.egresos, r.moneda)}</td>
                    <td style={{ padding: '7px 14px', textAlign: 'right', fontWeight: 700, color: h.balance >= 0 ? '#047857' : '#b91c1c' }}>
                      {h.balance >= 0 ? '+' : '-'}{formatMoney(Math.abs(h.balance), r.moneda)}
                    </td>
                    <td style={{ padding: '7px 14px', textAlign: 'right', fontWeight: 800, color: '#0B1F36' }}>
                      {formatMoney(h.saldoRestante, r.moneda)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pie confidencial */}
        <div style={{
          borderTop: '1px solid #e2e8f0',
          paddingTop: 12,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 10,
          color: '#64748b',
        }}>
          <span>{t('finance.pdf.footerLeft')}</span>
          <span>{t('finance.pdf.footerRight')}</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Renderiza ReporteFinanzasPDF offscreen, genera el PDF vía html2pdf.js y lo guarda
 * en Mis Documentos (`cv_results` con subtipo `reporte_finanzas`).
 */
export async function renderizarYGuardarReporteFinanzasPDF({ userId, nombre, finanzas }) {
  if (!userId || !finanzas || finanzas.optOut) return
  const filename = i18n.t('modules:finance.pdf.filename')
  const defaultName = i18n.t('modules:finance.defaultParticipant')
  const defaultTitle = i18n.t('modules:finance.pdf.defaultTitle')
  const contenedor = document.createElement('div')
  contenedor.style.position = 'fixed'
  contenedor.style.left = '-9999px'
  contenedor.style.top = '0'
  contenedor.style.zIndex = '-1'
  contenedor.style.pointerEvents = 'none'
  document.body.appendChild(contenedor)

  const root = createRoot(contenedor)
  try {
    await new Promise((resolve) => {
      root.render(
        <ReporteFinanzasPDF
          data={finanzas}
          nombre={nombre || defaultName}
          titulo={defaultTitle}
        />
      )
      setTimeout(resolve, 350)
    })
    const el = contenedor.firstChild
    if (!el) return
    const pdfBlob = await generarPdf(el, {
      filename, margin: 0, quality: 0.98, format: [794, 1123], unit: 'px', output: 'blob',
    })
    const pdfBase64 = await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result.split(',')[1])
      reader.readAsDataURL(pdfBlob)
    })
    await financeApi.upsertReporteFinanzasPDF(userId, {
      contenido: JSON.stringify(finanzas),
      metadata: {
        filename,
        frontend_pdf: true,
        subtipo: 'reporte_finanzas',
        pdf_base64: pdfBase64,
        nombre: nombre || defaultName,
        moneda: finanzas.moneda || 'MXN',
      },
    })
  } finally {
    root.unmount()
    if (contenedor.parentNode) document.body.removeChild(contenedor)
  }
}
