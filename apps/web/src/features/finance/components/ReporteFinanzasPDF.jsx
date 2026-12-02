// features/finance/components/ReporteFinanzasPDF.jsx
// Reporte ejecutivo de Finanzas Personales en formato oficial ELVIA (794px, A4-friendly).
// Se renderiza tanto en vista previa modal (Mis Documentos) como offscreen para html2pdf.js.
import { createRoot } from 'react-dom/client'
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
  positivo:  { label: 'Flujo Positivo',   bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  solido:    { label: 'Posición Sólida',  bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  atencion:  { label: 'Zona de Enfoque',  bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  alerta:    { label: 'Alerta Temprana',  bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
  sin_datos: { label: 'En preparación',   bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
}

export default function ReporteFinanzasPDF({ data, nombre = 'Participante', titulo = 'Reporte de Finanzas Personales' }) {
  const fin = normalizeFinanzas(data)
  const r = calcularResumenFinanciero(fin)
  const ev = calcularEvolucionMensual(fin)
  const badge = SEMAFORO_BADGE[r.semaforo] || SEMAFORO_BADGE.sin_datos
  const fechaStr = new Date(fin.updatedAt || Date.now()).toLocaleDateString('es-MX', {
    day: '2-digit', month: 'long', year: 'numeric',
  })

  const runwayLabel = r.flujoPositivoNormal
    ? 'Flujo positivo'
    : (r.runwayNormalMeses !== null ? `${r.runwayNormalMeses} meses` : '—')

  const runwayAustLabel = r.flujoPositivoAusteridad
    ? 'Flujo positivo'
    : (r.runwayAusteridadMeses !== null ? `${r.runwayAusteridadMeses} meses` : '—')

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
            Planificación Financiera en Transición
          </div>
          <h1 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 800, color: '#ffffff' }}>
            {titulo}
          </h1>
        </div>
        <div style={{ textAlign: 'right', fontSize: 12, color: '#cbd5e1', lineHeight: 1.5 }}>
          <div style={{ fontWeight: 700, color: '#ffffff', fontSize: 14 }}>{nombre}</div>
          <div>Corte: {fechaStr}</div>
          <div>Moneda: <strong style={{ color: '#5eead4' }}>{r.moneda}</strong></div>
        </div>
      </div>

      {/* Franja Cyan */}
      <div style={{ height: 4, background: 'linear-gradient(90deg, #14B8C4 0%, #059669 100%)' }} />

      <div style={{ padding: '24px 36px 28px' }}>
        {/* KPIs principales */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
          {[
            { label: 'Colchón Disponible', val: formatMoney(r.colchonTotal, r.moneda), sub: `Liquidación: ${formatMoney(fin.liquidacionNeta, r.moneda)}`, accent: '#0B1F36' },
            { label: 'Egreso Mensual Total', val: formatMoney(r.totalEgresosNormal, r.moneda), sub: `Búsqueda: ${formatMoney(r.totalBusqueda, r.moneda)}`, accent: '#0f172a' },
            { label: 'Runway (Normal)', val: runwayLabel, sub: badge.label, accent: badge.color },
            { label: 'Runway (Austeridad)', val: runwayAustLabel, sub: r.mesesExtraAusteridad > 0 ? `+${r.mesesExtraAusteridad} meses extra` : 'Solo esenciales + búsqueda', accent: '#059669' },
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
              Estado de Resultados Personal Mensual (P&amp;L Base)
            </span>
            <span style={{
              fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999,
              background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`,
            }}>
              {badge.label}
            </span>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <tbody>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '9px 16px', fontWeight: 700, color: '#047857' }}>Ingresos Mensuales Actuales</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', color: '#64748b' }}>—</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', fontWeight: 800, color: '#047857' }}>
                  +{formatMoney(r.totalIngresos, r.moneda)}
                </td>
              </tr>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '9px 16px', fontWeight: 600 }}>Gastos Fijos Esenciales</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', color: '#64748b' }}>{pct(r.totalFijos)}</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', fontWeight: 700 }}>-{formatMoney(r.totalFijos, r.moneda)}</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '9px 16px', fontWeight: 600 }}>Gastos Variables / Discrecionales</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', color: '#64748b' }}>{pct(r.totalVariables)}</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', fontWeight: 700 }}>-{formatMoney(r.totalVariables, r.moneda)}</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '9px 16px', fontWeight: 600 }}>Gastos de Búsqueda Laboral</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', color: '#64748b' }}>{pct(r.totalBusqueda)}</td>
                <td style={{ padding: '9px 16px', textAlign: 'right', fontWeight: 700 }}>-{formatMoney(r.totalBusqueda, r.moneda)}</td>
              </tr>
              <tr style={{ background: '#F5F8FC' }}>
                <td style={{ padding: '10px 16px', fontWeight: 800, color: '#0B1F36' }}>Balance Mensual Neto</td>
                <td style={{ padding: '10px 16px', textAlign: 'right', fontSize: 11, color: '#64748b' }}>
                  {r.balanceMensual >= 0 ? 'Superávit' : 'Consumo de colchón'}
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
              Proyección para Emprendimiento / Autonomía
            </div>
            <div style={{ fontSize: 12, color: '#334155', marginTop: 4, lineHeight: 1.45 }}>
              Protegiendo una reserva intocable de <strong>{r.mesesReservaEmprendimiento} meses</strong> de gastos esenciales
              ({formatMoney(r.reservaSeguridad, r.moneda)}), este es el capital máximo que podrías evaluar invertir sin comprometer tu estabilidad familiar:
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#0f766e', textTransform: 'uppercase' }}>Capital Invertible Seguro</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: '#0B1F36' }}>
              {formatMoney(r.capitalInvertibleSeguro, r.moneda)}
            </div>
          </div>
        </div>

        {/* Historial mensual (si el usuario ya registró cierres mensuales) */}
        {ev.historial.length > 0 && (
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', marginBottom: 18 }}>
            <div style={{ background: '#f8fafc', padding: '8px 16px', borderBottom: '1px solid #e2e8f0', fontSize: 12, fontWeight: 700, color: '#0B1F36' }}>
              Seguimiento Mensual Real ({ev.historial.length} {ev.historial.length === 1 ? 'mes' : 'meses'})
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
              <thead>
                <tr style={{ background: '#F5F8FC', color: '#64748b', textAlign: 'left' }}>
                  <th style={{ padding: '7px 14px' }}>Mes</th>
                  <th style={{ padding: '7px 14px', textAlign: 'right' }}>Ingresos</th>
                  <th style={{ padding: '7px 14px', textAlign: 'right' }}>Egresos</th>
                  <th style={{ padding: '7px 14px', textAlign: 'right' }}>Balance</th>
                  <th style={{ padding: '7px 14px', textAlign: 'right' }}>Saldo Restante</th>
                </tr>
              </thead>
              <tbody>
                {ev.historial.slice(-6).map((h) => (
                  <tr key={h.ym} style={{ borderTop: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '7px 14px', fontWeight: 700 }}>{formatYearMonth(h.ym)}</td>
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
          <span>Documento estrictamente confidencial · Uso personal exclusivo del participante</span>
          <span>ELVIA · Planificación de Transición Laboral</span>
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
  const filename = 'Reporte Finanzas Personales ELVIA.pdf'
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
          nombre={nombre || 'Participante'}
          titulo="Reporte de Finanzas Personales"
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
        nombre: nombre || 'Participante',
        moneda: finanzas.moneda || 'MXN',
      },
    })
  } finally {
    root.unmount()
    if (contenedor.parentNode) document.body.removeChild(contenedor)
  }
}
