import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { careerProjectApi } from '../features/career-project/api'
import { generarPdf } from '../utils/pdf'
import { parseMonto, formatearMonto } from '../features/career-project/utils'
import { getMonedaSymbol } from '../features/career-project/compensacion'
import { ArrowLeft, DownloadSimple } from '@phosphor-icons/react'
import IkigaiVennDiagram from '../features/assessments/IkigaiVennDiagram'

const FONT = "'Elms Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"

// Paleta ELVIA — alineada con la plataforma
const C = {
  navy:       '#002650',
  blue:       '#019DF4',
  slate:      '#0f172a',
  slate2:     '#1e293b',
  muted:      '#475569',
  muted2:     '#94a3b8',
  hairline:   '#e2e8f0',
  bg:         '#f8fafc',
  white:      '#ffffff',
  indigo:     '#4f46e5',
  indigoSoft: '#eef2ff',
  emerald:    '#059669',
  emeraldSoft:'#ecfdf5',
  amber:      '#d97706',
  amberSoft:  '#fffbeb',
  rose:       '#e11d48',
  roseSoft:   '#fff1f2',
}

// Cuadrante Ikigai — 4 tarjetas
const IKIGAI_CONFIG = [
  { key: 'ikigai_amas',     label: 'Lo que amas hacer',         color: C.amber,   bg: C.amberSoft,   icon: '❤️' },
  { key: 'ikigai_bueno',    label: 'En lo que destacas',        color: C.indigo,  bg: C.indigoSoft,  icon: '⭐' },
  { key: 'ikigai_necesita', label: 'Lo que el mundo necesita',  color: C.emerald, bg: C.emeraldSoft, icon: '🌍' },
  { key: 'ikigai_pagar',    label: 'Por lo que te pagarían',    color: C.navy,    bg: '#eff6ff',     icon: '💼' },
]

const CULTURA_COLORS = [
  { bg: C.indigoSoft,  color: C.indigo  },
  { bg: C.amberSoft,   color: C.amber   },
  { bg: C.emeraldSoft, color: C.emerald },
  { bg: '#fdf4ff',     color: '#7e22ce' },
  { bg: '#f0fdf4',     color: '#166534' },
  { bg: '#fff7ed',     color: '#c2410c' },
]

const DIAS_GRID = [
  { short: 'L', aliases: ['lun', 'lunes'] },
  { short: 'M', aliases: ['mar', 'martes'] },
  { short: 'X', aliases: ['mie', 'miercoles'] },
  { short: 'J', aliases: ['jue', 'jueves'] },
  { short: 'V', aliases: ['vie', 'viernes'] },
  { short: 'S', aliases: ['sab', 'sabado'] },
  { short: 'D', aliases: ['dom', 'domingo'] },
]

const MORNING_SLOTS = ['7am-9am', '9am-11am', '11am-1pm', 'am']
const AFTERNOON_SLOTS = ['1pm-3pm', '3pm-5pm', '5pm-7pm', '7pm-9pm', 'pm']

const normalizarClaveDia = (str = '') =>
  String(str).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()

export function mapearRitmoSemanal(bloques = {}) {
  const entries = Object.entries(bloques || {}).filter(([, active]) => Boolean(active))
  return DIAS_GRID.map((dia) => {
    let am = false
    let pm = false
    for (const [rawKey] of entries) {
      const norm = normalizarClaveDia(rawKey)
      const [diaPart, ...rest] = norm.split('_')
      const slotPart = rest.join('_')
      if (!dia.aliases.includes(diaPart)) continue
      if (MORNING_SLOTS.some((s) => slotPart === s || slotPart.includes(s))) am = true
      else if (AFTERNOON_SLOTS.some((s) => slotPart === s || slotPart.includes(s))) pm = true
      else am = true
    }
    return { short: dia.short, am, pm }
  })
}

function SecTitle({ children, color = C.blue }) {
  return (
    <div style={{
      fontFamily: FONT, fontSize: 9, fontWeight: 700,
      textTransform: 'uppercase', letterSpacing: '0.18em',
      color,
      paddingBottom: 6,
      borderBottom: `2px solid ${color}22`,
      marginBottom: 10,
    }}>
      {children}
    </div>
  )
}

export function ReporteLaboral({ embeddedData = null, onReady = null }) {
  const { t, i18n } = useTranslation('career')
  const { id }    = useParams()
  const navigate  = useNavigate()
  const [data,    setData]        = useState(embeddedData)
  const [loading, setLoading]     = useState(!embeddedData)
  const [error,   setError]       = useState('')
  const [descargando, setDescargando] = useState(false)
  const reporteRef = useRef(null)

  const skillItemMap = t('skills.items', { returnObjects: true, defaultValue: {} })
  const cultureMap = t('offer.cultureOptions', { returnObjects: true, defaultValue: {} })
  const eduMap = t('catalogs.educationLevels', { returnObjects: true, defaultValue: {} })
  const langMap = t('catalogs.languages', { returnObjects: true, defaultValue: {} })
  const cefrMap = t('catalogs.cefr', { returnObjects: true, defaultValue: {} })
  const expMap = t('catalogs.experienceRanges', { returnObjects: true, defaultValue: {} })
  const countriesMap = t('catalogs.countries', { returnObjects: true, defaultValue: {} })
  const dayShortsMap = t('report.dayShorts', { returnObjects: true, defaultValue: {} })
  const tr = (dict, k) => (dict && typeof dict === 'object' && dict[k]) || k

  useEffect(() => {
    if (embeddedData) {
      setData(embeddedData)
      setLoading(false)
      if (onReady && reporteRef.current) onReady(reporteRef.current)
      return
    }
    cargarTodo()
  }, [id, embeddedData])

  const cargarTodo = async () => {
    try {
      const { data: row, error: cvError } = await careerProjectApi.getReporteLaboral(id)
      if (cvError || !row) throw new Error(t('report.notFound', 'No se encontró el reporte'))
      setData(JSON.parse(row.contenido))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDescargar = () => {
    if (!reporteRef.current || descargando) return
    setDescargando(true)
    const nombre = (data?.nombreCandidato || t('report.defaultName', 'Ejecutivo')).replace(/\s+/g, '_')
    const prefix = t('report.pdfFilenamePrefix', 'Autoconocimiento')
    generarPdf(reporteRef.current, {
      filename: `${prefix}_${nombre}.pdf`,
      margin: 0,
      quality: 0.97,
      format: 'a4',
      unit: 'mm',
      html2canvas: { scrollY: 0, windowWidth: 794 },
      pagebreak: { mode: ['css', 'legacy'] },
    }).finally(() => setDescargando(false))
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.bg, fontFamily: FONT }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 40, height: 40, borderRadius: '50%', border: `3px solid ${C.hairline}`, borderTopColor: C.blue, animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} />
        <p style={{ color: C.muted, fontSize: 13 }}>{t('report.loading', 'Cargando infografía…')}</p>
      </div>
    </div>
  )

  if (error) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT }}>
      <p style={{ color: C.rose, fontSize: 16, fontWeight: 600 }}>{error}</p>
    </div>
  )

  // ── Extraer datos ────────────────────────────────────────────────────────────
  const jsp          = data || {}
  const perfil       = jsp.perfil           || {}
  const auto         = jsp.autoconocimiento || {}
  const oferta       = jsp.oferta           || {}
  const recursos     = jsp.recursos         || {}
  const semana       = jsp.semana           || {}

  const nombre       = data?.nombreCandidato || `${perfil.nombre1 || ''} ${perfil.apellido1 || ''}`.trim() || t('report.defaultName', 'Ejecutivo')
  const cargoFallback = [
    Array.isArray(perfil.niveles_cargo) ? perfil.niveles_cargo[0] : '',
    Array.isArray(perfil.areas) ? perfil.areas[0] : '',
  ].filter(Boolean).join(' · ')
  const cargo        = String(perfil.cargo_objetivo || perfil.nombre_cargo || cargoFallback || data?.cargo || t('report.defaultRole', 'Profesional')).trim()
  const ciudad       = perfil.ciudad         || data?.ciudad   || ''
  const pais         = perfil.pais           || data?.pais     || ''
  const ubicacion    = [ciudad, pais ? tr(countriesMap, pais) : ''].filter(Boolean).join(', ')

  const hardSkills   = Array.isArray(auto.hard_skills) ? auto.hard_skills.filter(Boolean) : []
  const softSkills   = Array.isArray(auto.soft_skills) ? auto.soft_skills.filter(Boolean) : []
  const compV2       = (auto.competencias_v2 && Array.isArray(auto.competencias_v2.scores) && auto.competencias_v2.scores.length > 0)
    ? auto.competencias_v2
    : null
  const empresasRaw  = Array.isArray(perfil.top5empresas) && perfil.top5empresas.some((e) => String(e || '').trim())
    ? perfil.top5empresas
    : (Array.isArray(auto.top5empresas) ? auto.top5empresas : [])
  const empresas     = empresasRaw.map((e) => String(e || '').trim()).filter(Boolean)
  const idiomas      = Array.isArray(perfil.idiomas) ? perfil.idiomas.filter((i) => i && i.idioma) : []
  const nivelEducativo = String(perfil.nivel_educativo || data?.nivel_educativo || '').trim()

  const ofertaValor  = oferta.oferta_valor    || ''
  const cultura      = oferta.cultura         || []
  const ikigaiV2     = (oferta.ikigai_v2 && oferta.ikigai_v2.pillar_scores) ? oferta.ikigai_v2 : null

  const ikigaiData   = {
    ikigai_amas:     oferta.ikigai_amas     || '',
    ikigai_bueno:    oferta.ikigai_bueno    || '',
    ikigai_necesita: oferta.ikigai_necesita || '',
    ikigai_pagar:    oferta.ikigai_pagar    || '',
  }

  const semanaBloques   = semana.bloques || {}
  const totalBloques    = Object.values(semanaBloques).filter(Boolean).length
  const ritmoSemanal    = mapearRitmoSemanal(semanaBloques)

  const rawRecursos     = Array.isArray(recursos) ? recursos : (Array.isArray(recursos.recursos) ? recursos.recursos : [])
  const recursosActivos = rawRecursos.filter(r => !r.b2cOnly && r.tengo).slice(0, 8)

  const expAniosRaw  = String(perfil.anios_experiencia || perfil.experiencia_anios || data?.anios_experiencia || data?.experiencia_anios || '').trim()
  const expAnios     = expAniosRaw ? tr(expMap, expAniosRaw) : ''
  const expUnit      = expAniosRaw && !/año|year/i.test(expAniosRaw) ? t('report.yearsUnit', 'años') : ''

  // Priorizar expectativa salarial mensual; fallback a salario_esperado / salario_monto
  const salarioRaw   = String(perfil.salario_esperado || data?.salario_esperado || '').trim()
  const [salBasePart, salMonedaPart] = salarioRaw ? salarioRaw.split(/\s+/) : ['', '']
  const moneda       = perfil.moneda || salMonedaPart || 'MXN'
  const expectativaRaw = String(perfil.expectativa_salarial_monto || '').trim() || salBasePart || String(perfil.salario_monto || '').trim()
  const expectativaNum = parseMonto(expectativaRaw, moneda)
  const expectativaFmt = expectativaNum > 0
    ? `${getMonedaSymbol(moneda)}${formatearMonto(String(Math.round(expectativaNum)), moneda)}`
    : ''
  const equipoPersonas = perfil.equipo_personas || data?.equipo_personas || ''

  const initials = (() => {
    const parts = nombre.split(' ').filter(Boolean)
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
    return (parts[0]?.[0] || 'E').toUpperCase()
  })()

  const dateLocale = i18n.language === 'en' ? 'en-US' : 'es-CO'
  const fecha = new Date().toLocaleDateString(dateLocale, { day: '2-digit', month: 'long', year: 'numeric' })

  // ── Render ───────────────────────────────────────────────────────────────────
  const sheet = (
        <div
          ref={reporteRef}
          style={{
            width: '210mm',
            background: C.white,
            boxShadow: embeddedData ? 'none' : '0 20px 60px rgba(0,0,0,0.12)',
            borderRadius: 4,
            overflow: 'hidden',
          }}
        >

          {/* ── HEADER ─────────────────────────────────────────────────────────── */}
          <div style={{
            background: '#f1f5f9',
            borderBottom: `3px solid ${C.blue}`,
            padding: '24px 36px',
            display: 'grid',
            gridTemplateColumns: 'auto 1fr auto',
            gap: 20,
            alignItems: 'center',
          }}>
            {/* Avatar */}
            <div style={{
              width: 68, height: 68, borderRadius: '50%',
              background: C.navy,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 24, fontWeight: 800, color: C.white,
              flexShrink: 0,
            }}>
              {initials}
            </div>

            {/* Nombre y cargo */}
            <div>
              <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase', color: C.blue, marginBottom: 4 }}>
                {t('report.headerEyebrow', 'Resumen de Autoconocimiento')}
              </div>
              <div style={{ fontSize: 26, fontWeight: 800, color: C.slate, letterSpacing: '-0.02em', lineHeight: 1.1, marginBottom: 4 }}>
                {nombre}
              </div>
              <div style={{ fontSize: 12, color: C.muted, fontWeight: 500 }}>
                {cargo}{ubicacion ? ` · ${ubicacion}` : ''}
              </div>
            </div>

            {/* Logo ELVIA */}
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <img
                src="/LOGOS/ELVIA_logo_fondo_transparente.png"
                alt="ELVIA"
                style={{ height: 28, objectFit: 'contain', filter: 'brightness(0) saturate(100%) invert(13%) sepia(50%) saturate(700%) hue-rotate(192deg) brightness(90%)' }}
              />
              <div style={{ fontSize: 9, color: C.muted2, marginTop: 6, letterSpacing: '0.1em' }}>
                {fecha}
              </div>
            </div>
          </div>

          {/* ── OFERTA DE VALOR ────────────────────────────────────────────────── */}
          {ofertaValor && (
            <div style={{ background: C.indigoSoft, borderBottom: `1px solid ${C.hairline}`, padding: '16px 36px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <div style={{ fontSize: 42, fontWeight: 900, color: C.indigo, lineHeight: 0.8, marginTop: 2, flexShrink: 0 }}>&ldquo;</div>
              <div>
                <div style={{ fontSize: 8, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', color: C.indigo, marginBottom: 5 }}>{t('report.valuePropEyebrow', 'Mi oferta de valor')}</div>
                <p style={{ fontSize: 13, lineHeight: 1.55, color: C.slate2, margin: 0, fontWeight: 500 }}>{ofertaValor}</p>
              </div>
            </div>
          )}

          {/* ── STATS STRIP ───────────────────────────────────────────────────── */}
          {(expAnios || expectativaFmt || equipoPersonas || hardSkills.length > 0) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', background: C.bg, borderBottom: `1px solid ${C.hairline}` }}>
              {[
                { v: expAnios || '—', unit: expUnit, label: t('report.stats.experience', 'Experiencia'), color: C.navy },
                { v: expectativaFmt || '—', unit: expectativaFmt ? moneda : '', label: t('report.stats.salaryExpectation', 'Expectativa salarial/mes'), color: C.amber },
                { v: equipoPersonas ? `+${equipoPersonas}` : hardSkills.length > 0 ? hardSkills.length : '—', unit: '', label: equipoPersonas ? t('report.stats.peopleLed', 'Personas lideradas') : t('report.stats.hardSkills', 'Hard Skills'), color: C.emerald },
                { v: empresas.length > 0 ? empresas.length : softSkills.length > 0 ? softSkills.length : '—', unit: '', label: empresas.length > 0 ? t('report.stats.targetCompanies', 'Empresas objetivo') : t('report.stats.powerSkills', 'Power Skills'), color: C.indigo },
              ].map((s, i) => (
                <div key={i} style={{ padding: '12px 16px', borderRight: i < 3 ? `1px solid ${C.hairline}` : 'none' }}>
                  <div style={{ fontSize: String(s.v).length > 8 ? 20 : 24, fontWeight: 800, color: s.color, letterSpacing: '-0.03em', lineHeight: 1.1 }}>
                    {s.v}
                    {s.unit && <span style={{ fontSize: 11, fontWeight: 600, color: C.muted2, marginLeft: 4 }}>{s.unit}</span>}
                  </div>
                  <div style={{ fontSize: 9, color: C.muted2, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: 4 }}>{s.label}</div>
                </div>
              ))}
            </div>
          )}

          {/* ── BODY: 2 columnas ──────────────────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 240px' }}>

            {/* Columna izquierda */}
            <div style={{ padding: '22px 28px 22px 36px', borderRight: `1px solid ${C.hairline}` }}>

              {/* IKIGAI */}
              {(ikigaiV2 || ikigaiData.ikigai_amas || ikigaiData.ikigai_bueno || ikigaiData.ikigai_necesita || ikigaiData.ikigai_pagar) && (
                <div style={{ marginBottom: 20 }}>
                  <SecTitle color={C.navy}>{t('report.ikigaiSection', 'Propósito · Ikigai')}</SecTitle>
                  {ikigaiV2 && (
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 10,
                      marginBottom: 10,
                      background: '#FAF9F6',
                      border: '1px solid #E2E8F0',
                      borderRadius: 10,
                      padding: 10,
                    }}>
                      <IkigaiVennDiagram
                        pillarScores={ikigaiV2.pillar_scores}
                        intersections={ikigaiV2.intersections}
                        forPdf
                      />
                      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
                        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8, padding: '8px 10px' }}>
                          <div style={{ fontSize: 8.5, fontWeight: 700, color: '#007A7D', textTransform: 'uppercase' }}>
                            {t('report.ikigaiV2.archetypeLabel', 'Arquetipo Profesional')}
                          </div>
                          <div style={{ fontSize: 12, fontWeight: 800, color: '#0B1F36', marginTop: 2 }}>
                            {ikigaiV2.archetype_name || ikigaiV2.archetype}
                          </div>
                          {ikigaiV2.archetype_tagline && (
                            <p style={{ fontSize: 9.5, color: C.muted, margin: '3px 0 0', lineHeight: 1.35 }}>
                              {ikigaiV2.archetype_tagline}
                            </p>
                          )}
                        </div>

                        {Array.isArray(ikigaiV2.talent_stack?.clusters) && ikigaiV2.talent_stack.clusters.length > 0 && (
                          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8, padding: '8px 10px' }}>
                            <div style={{ fontSize: 8.5, fontWeight: 700, color: '#0B1F36', textTransform: 'uppercase', marginBottom: 5 }}>
                              {t('report.ikigaiV2.talentStackLabel', 'Talent Stack WEF 2027')}
                            </div>
                            {ikigaiV2.talent_stack.clusters.map((cl) => (
                              <div key={cl.id} style={{ marginBottom: 4 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, fontWeight: 600, color: C.slate2 }}>
                                  <span>{cl.shortLabel || cl.label || cl.id}</span>
                                  <span style={{ color: '#007A7D' }}>{cl.score}%</span>
                                </div>
                                <div style={{ height: 4, background: '#E2E8F0', borderRadius: 4, overflow: 'hidden', marginTop: 2 }}>
                                  <div style={{ width: `${Math.min(100, Math.max(0, Number(cl.score || 0)))}%`, height: '100%', background: '#00B4B8' }} />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {IKIGAI_CONFIG.map((q) => (
                      <div key={q.key} style={{ background: q.bg, borderRadius: 8, padding: '10px 12px', borderLeft: `3px solid ${q.color}` }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: q.color, marginBottom: 3 }}>
                          {q.icon} {t(`report.ikigaiLabels.${q.key}`, q.label)}
                        </div>
                        <p style={{ fontSize: 11, color: C.slate2, margin: 0, lineHeight: 1.45 }}>
                          {ikigaiData[q.key] || <span style={{ color: C.muted2, fontStyle: 'italic' }}>{t('report.ikigaiIncomplete', 'Sin completar')}</span>}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* HARD SKILLS */}
              {hardSkills.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <SecTitle color={C.blue}>{t('report.hardSkillsSection', 'Hard Skills')}</SecTitle>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {hardSkills.map((s, i) => (
                      <span key={i} style={{
                        background: '#eff6ff', color: '#1d4ed8',
                        border: '1px solid #bfdbfe',
                        padding: '3px 10px', borderRadius: 20,
                        fontSize: 11, fontWeight: 600, lineHeight: 1.4,
                      }}>
                        {tr(skillItemMap, s)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* POWER SKILLS */}
              {softSkills.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <SecTitle color={C.indigo}>
                    {compV2
                      ? t('report.powerSkillsVerifiedSection', 'Power Skills Verificadas')
                      : t('report.powerSkillsSection', 'Power Skills')}
                  </SecTitle>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {softSkills.map((s, i) => (
                      <span key={i} style={{
                        background: compV2 ? '#EBF8F8' : C.indigoSoft,
                        color: compV2 ? '#007A7D' : C.indigo,
                        border: compV2 ? '1px solid #99E2E4' : `1px solid ${C.indigo}33`,
                        padding: '3px 10px', borderRadius: 20,
                        fontSize: 11, fontWeight: 600, lineHeight: 1.4,
                      }}>
                        {tr(skillItemMap, s)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* COMPETENCIAS 2.0 (WEF 2027) */}
              {compV2 && (
                <div style={{ marginBottom: 18 }}>
                  <SecTitle color="#0B1F36">
                    {t('report.competenciesV2.sectionTitle', 'Competencias 2.0 · Perfil Objetivo (WEF 2027)')}
                  </SecTitle>
                  <div style={{
                    display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6,
                    background: '#FAF9F6', border: '1px solid #E2E8F0', borderRadius: 8,
                    padding: '8px 10px', marginBottom: 10,
                  }}>
                    <div>
                      <div style={{ fontSize: 8, color: C.muted2, fontWeight: 700, textTransform: 'uppercase' }}>
                        {t('report.competenciesV2.bandLabel', 'Banda')}
                      </div>
                      <div style={{ fontSize: 10, fontWeight: 700, color: '#0B1F36', marginTop: 2 }}>
                        {t(`competencies.bands.${compV2.band}.shortLabel`, compV2.band)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 8, color: C.muted2, fontWeight: 700, textTransform: 'uppercase' }}>
                        {t('report.competenciesV2.fitLabel', 'Ajuste global')}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#007A7D', marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>
                        {compV2.overall_fit_pct}%
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 8, color: C.muted2, fontWeight: 700, textTransform: 'uppercase' }}>
                        {t('report.competenciesV2.humanLabel', 'Humano / Cog.')}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#0B1F36', marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>
                        {Number(compV2.human_cognitive_avg || 0).toFixed(1)}/10
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 8, color: C.muted2, fontWeight: 700, textTransform: 'uppercase' }}>
                        {t('report.competenciesV2.aiLabel', 'AI & Data')}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#0B1F36', marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>
                        {Number(compV2.ai_data_avg || 0).toFixed(1)}/10
                      </div>
                    </div>
                  </div>
                  {compV2.target_band && compV2.target_band !== compV2.band && compV2.target_readiness_pct != null && (
                    <div style={{
                      background: '#EBF8F8', border: '1px solid #99E2E4', borderRadius: 6,
                      padding: '6px 10px', marginBottom: 10, fontSize: 10, color: '#0B1F36',
                    }}>
                      <b>{t('report.competenciesV2.targetProjectionLabel', 'Proyección al nivel objetivo')}</b>{' '}
                      ({t(`competencies.bands.${compV2.target_band}.shortLabel`, compV2.target_band)}):{' '}
                      <b style={{ color: '#007A7D', fontVariantNumeric: 'tabular-nums' }}>{compV2.target_readiness_pct}%</b>
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {compV2.scores.map((sc) => {
                      const scoreVal = Number(sc.score || 0)
                      const expectedVal = Number(sc.expected || 0)
                      const gapVal = Number(sc.gap || 0)
                      const gapStr = gapVal > 0 ? `+${gapVal.toFixed(1)}` : gapVal.toFixed(1)
                      const isPositive = gapVal >= 0
                      return (
                        <div key={sc.id} style={{ fontSize: 10 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                            <span style={{ fontWeight: 600, color: C.slate2 }}>
                              {t(`competencies.names.${sc.id}`, sc.id)}
                            </span>
                            <span style={{ fontVariantNumeric: 'tabular-nums', color: C.muted, fontSize: 9.5 }}>
                              <b style={{ color: '#0B1F36' }}>{scoreVal.toFixed(1)}</b> / {expectedVal.toFixed(1)}{' '}
                              <span style={{ color: isPositive ? '#007A7D' : '#B45309', fontWeight: 700 }}>
                                ({gapStr})
                              </span>
                            </span>
                          </div>
                          <div style={{ position: 'relative', height: 6, background: '#E2E8F0', borderRadius: 4, overflow: 'visible' }}>
                            <div style={{
                              width: `${Math.min(100, Math.max(0, scoreVal * 10))}%`,
                              height: '100%',
                              background: isPositive ? '#007A7D' : '#0B1F36',
                              borderRadius: 4,
                            }} />
                            <div style={{
                              position: 'absolute',
                              left: `${Math.min(100, Math.max(0, expectedVal * 10))}%`,
                              top: -2,
                              width: 2,
                              height: 10,
                              background: '#00B4B8',
                            }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* CULTURA */}
              {cultura.length > 0 && (
                <div>
                  <SecTitle color={C.emerald}>{t('report.cultureSection', 'Cultura que busco')}</SecTitle>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {cultura.map((c, i) => {
                      const tc = CULTURA_COLORS[i % CULTURA_COLORS.length]
                      return (
                        <span key={i} style={{
                          background: tc.bg, color: tc.color,
                          padding: '3px 10px', borderRadius: 20,
                          fontSize: 11, fontWeight: 600,
                        }}>
                          # {tr(cultureMap, c)}
                        </span>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Columna derecha */}
            <div style={{ padding: '22px 36px 22px 20px', background: C.bg, display: 'flex', flexDirection: 'column', gap: 18 }}>

              {/* EMPRESAS OBJETIVO */}
              {empresas.length > 0 && (
                <div>
                  <SecTitle color={C.navy}>{t('report.targetCompaniesSection', 'Empresas objetivo')}</SecTitle>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {empresas.map((emp, i) => (
                      <div key={i} style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        background: C.white, borderRadius: 8, padding: '6px 10px',
                        border: `1px solid ${C.hairline}`,
                        fontSize: 12, fontWeight: 600, color: C.slate,
                      }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: C.blue, flexShrink: 0 }} />
                        {emp}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* NIVEL EDUCATIVO */}
              {nivelEducativo && (
                <div>
                  <SecTitle color={C.navy}>{t('report.educationSection', 'Nivel educativo')}</SecTitle>
                  <div style={{
                    background: C.white, borderRadius: 8, padding: '8px 10px',
                    border: `1px solid ${C.hairline}`, fontSize: 12, fontWeight: 700, color: C.slate,
                  }}>
                    {tr(eduMap, nivelEducativo)}
                  </div>
                </div>
              )}

              {/* IDIOMAS */}
              {idiomas.length > 0 && (
                <div>
                  <SecTitle color={C.navy}>{t('report.languagesSection', 'Idiomas')}</SecTitle>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {idiomas.map((idObj, i) => (
                      <div key={i} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        background: C.white, borderRadius: 8, padding: '6px 10px',
                        border: `1px solid ${C.hairline}`, fontSize: 11, color: C.slate,
                      }}>
                        <span style={{ fontWeight: 600 }}>{tr(langMap, idObj.idioma)}</span>
                        {idObj.nivel && (
                          <span style={{
                            fontSize: 9, fontWeight: 800, color: C.indigo,
                            background: C.indigoSoft, padding: '2px 6px', borderRadius: 10,
                          }}>{tr(cefrMap, idObj.nivel)}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* RITMO SEMANAL */}
              {totalBloques > 0 && (
                <div>
                  <SecTitle color={C.navy}>{t('report.weeklyRhythmSection', 'Ritmo semanal')}</SecTitle>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, marginBottom: 6 }}>
                    {ritmoSemanal.map((day, di) => {
                      const shortDisp = tr(dayShortsMap, day.short)
                      return (
                      <div key={di} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ textAlign: 'center', fontSize: 8, fontWeight: 700, color: C.muted2, letterSpacing: '0.05em', marginBottom: 1 }}>{shortDisp}</div>
                        <div title={t('report.morningTitle', { day: shortDisp, defaultValue: `${shortDisp} Mañana` })} style={{ height: 16, borderRadius: 3, background: day.am ? C.blue : C.hairline }} />
                        <div title={t('report.afternoonTitle', { day: shortDisp, defaultValue: `${shortDisp} Tarde/Noche` })} style={{ height: 16, borderRadius: 3, background: day.pm ? C.navy : C.hairline }} />
                      </div>
                      )
                    })}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: C.muted2, marginBottom: 4 }}>
                    <span>{t('report.morningLegend', '■ Mañana')}</span>
                    <span>{t('report.afternoonLegend', '■ Tarde/Noche')}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: C.muted }}>
                    <span><b style={{ color: C.slate, fontSize: 13 }}>{totalBloques}</b> {t('report.blocksLabel', 'bloques')}</span>
                    <span><b style={{ color: C.slate, fontSize: 13 }}>{totalBloques * 2}h</b> {t('report.perWeekLabel', '/ sem')}</span>
                  </div>
                </div>
              )}

              {/* RECURSOS ACTIVOS */}
              {recursosActivos.length > 0 && (
                <div>
                  <SecTitle color={C.navy}>{t('report.activeResourcesSection', 'Recursos activos')}</SecTitle>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {recursosActivos.map((r, i) => (
                      <div key={i} style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        padding: '4px 0',
                        borderTop: i > 0 ? `1px dashed ${C.hairline}` : 'none',
                        fontSize: 11, color: C.slate2,
                      }}>
                        <div style={{ width: 5, height: 5, borderRadius: '50%', background: C.emerald, flexShrink: 0 }} />
                        {r.nombre}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── FOOTER ────────────────────────────────────────────────────────── */}
          <div style={{
            background: C.navy,
            padding: '10px 36px',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', fontWeight: 500 }}>
              <Trans
                i18nKey="career:report.footer"
                defaults="Generado por <b>ELVIA</b> · Ecosistema de Carrera"
                components={{ b: <span style={{ color: C.blue, fontWeight: 700 }} /> }}
              />
            </div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)' }}>
              {fecha}
            </div>
          </div>

        </div>
  )

  if (embeddedData) {
    return <div style={{ fontFamily: FONT }}>{sheet}</div>
  }

  return (
    <div style={{ background: '#e8edf2', minHeight: '100vh', fontFamily: FONT, paddingBottom: 80 }}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        @media print { .no-print { display: none !important } }
      `}</style>

      {/* Barra de acción */}
      <div className="no-print" style={{ maxWidth: 860, margin: '0 auto', padding: '20px 16px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <button
          onClick={() => navigate(-1)}
          style={{ display: 'flex', alignItems: 'center', gap: 8, background: C.white, border: `1px solid ${C.hairline}`, borderRadius: 10, padding: '9px 18px', fontSize: 13, fontWeight: 600, color: C.muted, cursor: 'pointer', fontFamily: FONT }}
        >
          <ArrowLeft size={15} weight="bold" /> {t('report.back', 'Volver')}
        </button>
        <button
          onClick={handleDescargar}
          disabled={descargando}
          style={{ display: 'flex', alignItems: 'center', gap: 8, background: C.navy, color: C.white, border: 'none', borderRadius: 10, padding: '10px 24px', fontSize: 13, fontWeight: 700, cursor: descargando ? 'not-allowed' : 'pointer', opacity: descargando ? 0.6 : 1, fontFamily: FONT }}
        >
          <DownloadSimple size={17} weight="bold" />
          {descargando ? t('report.generating', 'Generando…') : t('report.downloadPdf', 'Descargar PDF')}
        </button>
      </div>

      {/* ── SHEET A4 ──────────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'center', padding: '0 16px' }}>
        {sheet}
      </div>
    </div>
  )
}

export default ReporteLaboral
