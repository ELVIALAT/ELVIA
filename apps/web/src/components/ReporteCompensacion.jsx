import React from 'react'
import { useTranslation } from 'react-i18next'
import { calcularCompensacion, formatearDinero, getMonedaSymbol } from '../features/career-project/compensacion'
import { detectarMoneda, formatearMonto } from '../features/career-project/utils'

const C = {
  navy: '#002650', blue: '#019DF4', slate: '#0f172a', slate2: '#1e293b',
  muted: '#475569', muted2: '#94a3b8', hairline: '#e2e8f0', bg: '#f8fafc',
  white: '#ffffff', emerald: '#059669', emeraldSoft: '#ecfdf5',
  amber: '#d97706', amberSoft: '#fffbeb', indigo: '#4f46e5', indigoSoft: '#eef2ff',
}
const FONT = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"

function Row({ label, value, highlight }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '8px 0', borderBottom: `1px solid ${C.hairline}`, gap: 16,
    }}>
      <span style={{ fontSize: 12, color: C.muted, fontFamily: FONT }}>{label}</span>
      <span style={{
        fontSize: 13, fontWeight: 700, color: highlight ? C.emerald : C.slate,
        fontFamily: FONT, textAlign: 'right',
      }}>{value || '—'}</span>
    </div>
  )
}

function Section({ title, color, children }) {
  return (
    <div style={{ marginBottom: 20, breakInside: 'avoid', pageBreakInside: 'avoid' }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10,
        paddingBottom: 6, borderBottom: `2px solid ${color}`,
      }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: C.slate, fontFamily: FONT, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{title}</span>
      </div>
      {children}
    </div>
  )
}

export default function ReporteCompensacion({ data, nombre, reporteRef, titulo }) {
  const { t, i18n } = useTranslation('modules')
  const displayTitle = titulo || t('compensationReport.defaultTitle')
  const displayExecutive = nombre || t('compensationReport.defaultExecutive')
  const perfil = data?.perfil || {}
  const calc = calcularCompensacion(perfil, perfil)

  const recursosObj = data?.recursos
  const recursos = Array.isArray(recursosObj)
    ? recursosObj
    : (Array.isArray(recursosObj?.recursos) ? recursosObj.recursos : [])
  const recursosMoneda = (!Array.isArray(recursosObj) && recursosObj?.moneda)
    ? recursosObj.moneda
    : (perfil.pais ? detectarMoneda(perfil.pais) : calc.moneda)
  const recursosSym = getMonedaSymbol(recursosMoneda)

  // Recursos activos con costo > 0 (excluyendo ítems b2cOnly legacy)
  const recursosActivos = recursos.filter((r) => !r.b2cOnly && r.tengo && Number(r.costo) > 0)
  const totalRecursos = recursosActivos.reduce((s, r) => s + (Number(r.costo) || 0), 0)

  const fecha = new Date().toLocaleDateString(i18n.language === 'en' ? 'en-US' : 'es-MX', { year: 'numeric', month: 'long', day: 'numeric' })

  return (
    <div ref={reporteRef} style={{
      fontFamily: FONT, background: C.white, width: '794px', minHeight: '1123px',
      margin: '0 auto', boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
    }}>
      {/* Header */}
      <div style={{
        background: '#f1f5f9', borderBottom: `3px solid ${C.blue}`,
        padding: '24px 36px', display: 'grid', gridTemplateColumns: 'auto 1fr auto',
        alignItems: 'center', gap: 16,
      }}>
        <div style={{
          width: 56, height: 56, borderRadius: '50%', background: C.navy,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: C.white, fontSize: 20, fontWeight: 800, fontFamily: FONT,
        }}>
          {(nombre || 'U')[0].toUpperCase()}
        </div>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, color: C.slate, fontFamily: FONT }}>{displayExecutive}</div>
          <div style={{ fontSize: 11, color: C.muted, fontFamily: FONT, marginTop: 2 }}>{displayTitle} · {fecha}</div>
        </div>
        <img
          src="/LOGOS/ELVIA_logo_fondo_transparente.png" alt={t('compensationReport.logoAlt')}
          style={{
            height: 28, width: 'auto', objectFit: 'contain',
            filter: 'brightness(0) saturate(100%) invert(13%) sepia(50%) saturate(700%) hue-rotate(192deg) brightness(90%)',
          }}
        />
      </div>

      {/* KPI Strip ejecutivo */}
      {(calc.salarioMensual > 0 || calc.totalAnual > 0 || calc.expectativaMensual > 0) && (
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
          background: C.bg, borderBottom: `1px solid ${C.hairline}`,
        }}>
          <div style={{ padding: '14px 24px', borderRight: `1px solid ${C.hairline}` }}>
            <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: C.muted2 }}>{t('compensationReport.kpis.monthlyBase')}</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: C.navy, marginTop: 4 }}>{calc.salarioMensualTexto || '—'}</div>
          </div>
          <div style={{ padding: '14px 24px', borderRight: `1px solid ${C.hairline}`, background: C.emeraldSoft }}>
            <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: C.emerald }}>{t('compensationReport.kpis.annualTotal')}</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: C.emerald, marginTop: 4 }}>{calc.totalAnualTexto || '—'}</div>
          </div>
          <div style={{ padding: '14px 24px', background: C.indigoSoft }}>
            <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: C.indigo }}>{t('compensationReport.kpis.expectedMonthly')}</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: C.indigo, marginTop: 4 }}>{calc.expectativaMensualTexto || '—'}</div>
          </div>
        </div>
      )}

      {/* Body */}
      <div style={{ padding: '24px 36px', flex: 1 }}>

        {/* Salario Base */}
        <Section title={t('compensationReport.sections.baseSalary')} color={C.blue}>
          <Row label={t('compensationReport.sections.grossMonthly')} value={calc.salarioMensualTexto} highlight />
          <Row label={t('compensationReport.sections.currency')} value={calc.moneda} />
          {calc.paisPrestaciones && <Row label={t('compensationReport.sections.benefitsRegion')} value={calc.paisPrestaciones} />}
        </Section>

        {/* Prestaciones */}
        {calc.prestacionesItems.length > 0 && (
          <Section title={`${t('compensationReport.sections.benefits')}${calc.paisPrestaciones ? ` — ${calc.paisPrestaciones}` : ''}`} color={C.emerald}>
            {calc.prestacionesItems.map((p) => (
              <Row key={p.label} label={p.label} value={p.value} />
            ))}
          </Section>
        )}

        {/* Bonos e Incentivos Variables */}
        {calc.bonosDescripciones.length > 0 && (
          <Section title={t('compensationReport.sections.bonuses')} color={C.amber}>
            {calc.bonosDescripciones.map((b, i) => (
              <div key={i} style={{
                padding: '8px 12px', marginBottom: 6, borderRadius: 8,
                background: C.amberSoft, fontSize: 12, color: C.slate, fontFamily: FONT, fontWeight: 600,
              }}>{b}</div>
            ))}
          </Section>
        )}

        {/* Desglose Salario Anualizado Total */}
        {calc.lineasAnuales.length > 0 && (
          <Section title={t('compensationReport.sections.annualizedTotal')} color={C.emerald}>
            <div style={{
              background: C.emeraldSoft, border: `1px solid ${C.emerald}33`,
              borderRadius: 12, padding: '12px 16px',
            }}>
              {calc.lineasAnuales.map((ln, idx) => (
                <div key={idx} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '5px 0', fontSize: 12, color: C.slate2,
                }}>
                  <span>{ln.label}</span>
                  <span style={{ fontWeight: 700 }}>{formatearDinero(ln.v, calc.moneda)}</span>
                </div>
              ))}
              <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                marginTop: 8, paddingTop: 10, borderTop: `2px solid ${C.emerald}44`,
              }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: C.navy }}>{t('compensationReport.sections.estimatedAnnualTotal')}</span>
                <span style={{ fontSize: 17, fontWeight: 900, color: C.emerald }}>{calc.totalAnualTexto}</span>
              </div>
            </div>
          </Section>
        )}

        {/* Otros Beneficios */}
        {calc.otrosBeneficios && (
          <Section title={t('compensationReport.sections.otherBenefits')} color={C.blue}>
            <div style={{
              background: C.bg, borderLeft: `3px solid ${C.blue}`,
              borderRadius: 8, padding: '10px 14px',
              fontSize: 12, color: C.slate2, fontFamily: FONT, lineHeight: 1.6,
            }}>{calc.otrosBeneficios}</div>
          </Section>
        )}

        {/* Expectativa Salarial (Próxima Posición) */}
        {(calc.expectativaMensual > 0 || calc.expectativaPrestaciones) && (
          <Section title={t('compensationReport.sections.salaryExpectation')} color={C.indigo}>
            {calc.expectativaMensual > 0 && (
              <Row label={t('compensationReport.sections.expectedGrossMonthly')} value={calc.expectativaMensualTexto} highlight />
            )}
            {calc.expectativaPrestaciones && (
              <Row label={t('compensationReport.sections.expectedBenefits')} value={calc.expectativaPrestaciones} />
            )}
          </Section>
        )}

        {/* Inversión en la búsqueda (moneda propia de Gastos) */}
        {recursosActivos.length > 0 && (
          <Section title={t('compensationReport.sections.searchInvestment', { currency: recursosMoneda })} color={C.muted}>
            {recursosActivos.map((r) => (
              <Row
                key={r.id || r.nombre}
                label={r.nombre || t('compensationReport.sections.defaultResource')}
                value={`${recursosMoneda} ${recursosSym}${formatearMonto(String(Math.round(Number(r.costo))), recursosMoneda)}`}
              />
            ))}
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              marginTop: 8, padding: '8px 12px', borderRadius: 8,
              background: C.bg, fontFamily: FONT,
            }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: C.slate }}>{t('compensationReport.sections.estimatedMonthlyTotal')}</span>
              <span style={{ fontSize: 14, fontWeight: 800, color: C.navy }}>
                {recursosMoneda} {recursosSym}{formatearMonto(String(Math.round(totalRecursos)), recursosMoneda)}
              </span>
            </div>
          </Section>
        )}

        {/* Disclaimer */}
        <div style={{
          marginTop: 24, padding: '12px 16px', borderRadius: 10,
          background: '#fff7ed', borderLeft: `3px solid ${C.amber}`,
          fontSize: 10, color: C.muted, fontFamily: FONT, lineHeight: 1.6,
        }}>
          <strong style={{ color: C.amber }}>{t('compensationReport.disclaimerTitle')}</strong> {t('compensationReport.disclaimerBody')}
        </div>
      </div>

      {/* Footer */}
      <div style={{
        padding: '12px 36px', background: C.navy,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.65)', fontFamily: FONT }}>{t('compensationReport.footer', { title: displayTitle })}</span>
        <img
          src="/LOGOS/ELVIA_logo_fondo_transparente.png" alt={t('compensationReport.logoAlt')}
          style={{ height: 20, width: 'auto', objectFit: 'contain', filter: 'brightness(0) invert(1)', opacity: 0.85 }}
        />
      </div>
    </div>
  )
}
