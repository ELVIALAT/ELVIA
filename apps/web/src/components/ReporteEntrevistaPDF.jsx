import React from 'react'
import { useTranslation } from 'react-i18next'
import '../features/interview/constants'

const C = {
  navy: '#002650', blue: '#019DF4', slate: '#0f172a', slate2: '#1e293b',
  muted: '#475569', muted2: '#94a3b8', hairline: '#e2e8f0', bg: '#f8fafc',
  white: '#ffffff', emerald: '#059669', emeraldSoft: '#ecfdf5',
  amber: '#d97706', amberSoft: '#fffbeb', rose: '#e11d48', roseSoft: '#fff1f2',
}
const FONT = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"

const scorePalette = (score = 0, t) => {
  if (score >= 80) return { color: C.emerald, bg: C.emeraldSoft, label: t('pdf.scoreLabels.outstanding') }
  if (score >= 60) return { color: C.amber,   bg: C.amberSoft,   label: t('pdf.scoreLabels.competitive') }
  return { color: C.rose, bg: C.roseSoft, label: t('pdf.scoreLabels.needsWork') }
}

export default function ReporteEntrevistaPDF({ payload = {}, metadata = {}, nombre }) {
  const { t, i18n } = useTranslation('interview')
  const resultado = payload?.resultado || payload || {}
  const preguntas = Array.isArray(payload?.preguntas) ? payload.preguntas : []
  const score = typeof resultado.puntuacion === 'number' ? resultado.puntuacion : (metadata?.puntuacion ?? 0)
  const pal = scorePalette(score, t)
  const displayName = nombre || t('pdf.defaultName')
  const cargo = metadata?.cargo || t('pdf.defaultRole')
  const empresa = metadata?.empresa || ''
  const entrevistador = metadata?.entrevistador || 'HR'
  const dateLocale = i18n.language === 'en' ? 'en-US' : 'es-MX'
  const fecha = new Date().toLocaleDateString(dateLocale, { year: 'numeric', month: 'long', day: 'numeric' })

  const secciones = Array.isArray(resultado.secciones) ? resultado.secciones : []
  const recomendaciones = Array.isArray(resultado.recomendaciones) ? resultado.recomendaciones : []
  const detalle = Array.isArray(resultado.detalle) ? resultado.detalle : []

  return (
    <div style={{
      fontFamily: FONT, background: C.white, width: '794px', minHeight: '1123px',
      margin: '0 auto', boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
    }}>
      {/* Header */}
      <div style={{
        background: '#f1f5f9', borderBottom: `3px solid ${C.blue}`,
        padding: '24px 36px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
      }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.16em', color: C.blue }}>
            {t('pdf.eyebrow', { interviewer: entrevistador })}
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, color: C.slate, marginTop: 4 }}>
            {cargo}{empresa ? ` — ${empresa}` : ''}
          </div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
            {displayName} · {fecha}
          </div>
        </div>
        <img
          src="/LOGOS/ELVIA_logo_fondo_transparente.png" alt="ELVIA"
          style={{
            height: 28, width: 'auto', objectFit: 'contain',
            filter: 'brightness(0) saturate(100%) invert(13%) sepia(50%) saturate(700%) hue-rotate(192deg) brightness(90%)',
          }}
        />
      </div>

      {/* Body */}
      <div style={{ padding: '24px 36px', flex: 1 }}>
        {/* Score global */}
        <div style={{
          background: pal.bg, border: `2px solid ${pal.color}44`, borderRadius: 12,
          padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 20, marginBottom: 20,
          breakInside: 'avoid', pageBreakInside: 'avoid',
        }}>
          <div style={{
            width: 68, height: 68, borderRadius: '50%', border: `5px solid ${pal.color}`,
            background: C.white, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <span style={{ fontSize: 22, fontWeight: 900, color: pal.color, lineHeight: 1 }}>{score}</span>
            <span style={{ fontSize: 9, fontWeight: 700, color: pal.color }}>/ 100</span>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: C.slate }}>
              {t('pdf.overallEval')} — <span style={{ color: pal.color }}>{pal.label}</span>
            </div>
            {resultado.resumen && (
              <p style={{ fontSize: 11.5, color: C.slate2, lineHeight: 1.55, margin: '6px 0 0' }}>{resultado.resumen}</p>
            )}
          </div>
        </div>

        {/* Secciones */}
        {secciones.length > 0 ? (
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: C.navy, borderBottom: `2px solid ${C.blue}`, paddingBottom: 5, marginBottom: 12 }}>
              {t('pdf.competencyPerformance')}
            </div>
            {secciones.map((sec, idx) => (
              <div key={idx} style={{
                border: `1px solid ${C.hairline}`, borderRadius: 10, padding: '12px 14px',
                marginBottom: 10, background: C.bg, breakInside: 'avoid', pageBreakInside: 'avoid',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 800, color: C.slate }}>{sec.titulo}</span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: C.navy, background: C.white, border: `1px solid ${C.hairline}`, padding: '2px 8px', borderRadius: 12 }}>
                    {sec.puntuacion}/10
                  </span>
                </div>
                {sec.feedback && <p style={{ fontSize: 11, color: C.slate2, lineHeight: 1.5, margin: '0 0 8px' }}>{sec.feedback}</p>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 800, color: C.emerald, marginBottom: 4 }}>{t('pdf.strengths')}</div>
                    {(sec.fortalezas || []).map((f, i) => (
                      <div key={i} style={{ fontSize: 10.5, color: C.slate2, marginBottom: 2 }}>• {f}</div>
                    ))}
                  </div>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 800, color: C.amber, marginBottom: 4 }}>{t('pdf.areasToImprove')}</div>
                    {(sec.areas_mejora || []).map((m, i) => (
                      <div key={i} style={{ fontSize: 10.5, color: C.slate2, marginBottom: 2 }}>→ {m}</div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          (resultado.fortalezas?.length > 0 || resultado.areas_mejora?.length > 0) && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18 }}>
              <div style={{ border: `1px solid ${C.hairline}`, borderRadius: 10, padding: 12, background: C.emeraldSoft }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: C.emerald, marginBottom: 6 }}>{t('pdf.strengthsUpper')}</div>
                {(resultado.fortalezas || []).map((f, i) => (
                  <div key={i} style={{ fontSize: 11, color: C.slate2, marginBottom: 3 }}>• {f}</div>
                ))}
              </div>
              <div style={{ border: `1px solid ${C.hairline}`, borderRadius: 10, padding: 12, background: C.amberSoft }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: C.amber, marginBottom: 6 }}>{t('pdf.areasToImproveUpper')}</div>
                {(resultado.areas_mejora || []).map((a, i) => (
                  <div key={i} style={{ fontSize: 11, color: C.slate2, marginBottom: 3 }}>→ {a}</div>
                ))}
              </div>
            </div>
          )
        )}

        {/* Recomendaciones */}
        {recomendaciones.length > 0 && (
          <div style={{ marginBottom: 18, breakInside: 'avoid', pageBreakInside: 'avoid' }}>
            <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: C.navy, borderBottom: `2px solid ${C.amber}`, paddingBottom: 5, marginBottom: 10 }}>
              {t('pdf.priorityRecommendations')}
            </div>
            {recomendaciones.map((r, i) => (
              <div key={i} style={{ fontSize: 11.5, color: C.slate2, padding: '5px 0', borderBottom: `1px solid ${C.hairline}` }}>
                <strong style={{ color: C.blue }}>{i + 1}.</strong> {r}
              </div>
            ))}
          </div>
        )}

        {/* Detalle por pregunta */}
        {detalle.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: C.navy, borderBottom: `2px solid ${C.emerald}`, paddingBottom: 5, marginBottom: 10 }}>
              {t('pdf.perQuestionDetail')}
            </div>
            {detalle.map((d, i) => (
              <div key={i} style={{
                border: `1px solid ${C.hairline}`, borderRadius: 8, padding: '10px 12px',
                marginBottom: 8, background: C.bg, breakInside: 'avoid', pageBreakInside: 'avoid',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: C.slate }}>
                    {i + 1}. {d.pregunta || preguntas[i]?.pregunta || t('pdf.defaultQuestion')}
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 800, color: C.amber, shrink: 0, whiteSpace: 'nowrap' }}>
                    {'★'.repeat(Math.max(1, Math.min(5, Math.round(d.calificacion || 3))))}
                  </span>
                </div>
                {d.comentario && (
                  <p style={{ fontSize: 11, color: C.muted, margin: '6px 0 0', lineHeight: 1.5 }}>{d.comentario}</p>
                )}
                {d.referencia_cv && (
                  <div style={{
                    marginTop: 8, padding: '8px 10px', borderRadius: 6,
                    background: '#f0f9ff', border: '1px solid #bae6fd',
                  }}>
                    <div style={{ fontSize: 10, fontWeight: 800, color: '#0369a1', marginBottom: 3 }}>
                      {t('pdf.cvReference')}
                    </div>
                    <div style={{ fontSize: 10.5, color: '#0c4a6e', lineHeight: 1.45 }}>{d.referencia_cv}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Disclaimer de simulación */}
        <div style={{
          marginTop: 14, padding: '9px 12px', borderRadius: 8,
          background: C.bg, border: `1px solid ${C.hairline}`,
          fontSize: 9.5, color: C.muted, lineHeight: 1.45,
          breakInside: 'avoid', pageBreakInside: 'avoid',
        }}>
          <strong>{t('pdf.importantNotice')}</strong> {t('disclaimer')}
        </div>
      </div>

      {/* Footer */}
      <div style={{
        padding: '12px 36px', background: C.navy,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.65)' }}>{t('pdf.footerBrand')}</span>
        <img
          src="/LOGOS/ELVIA_logo_fondo_transparente.png" alt="ELVIA"
          style={{ height: 20, width: 'auto', objectFit: 'contain', filter: 'brightness(0) invert(1)', opacity: 0.85 }}
        />
      </div>
    </div>
  )
}
