// features/career-project/compensacion.js
// Fuente única de verdad para el cálculo de compensación anualizada, prestaciones,
// bonos y fusión de datos entre `profiles` y `job_search_profile`.
// Consumida tanto por PanelCompensacion (UI) como por ReporteCompensacion (PDF).
import { MEXICO_DETALLE, MONEDAS_LIST } from './constants'
import { detectarMoneda, formatearMonto, parseMonto } from './utils'

const FREQ_MESES_POR_PAGO = { Mensual: 1, Trimestral: 3, Semestral: 6, Anual: 12 }
const FREQ_PAGOS_AL_ANIO  = { Mensual: 12, Trimestral: 4, Semestral: 2, Anual: 1 }

export function getMonedaSymbol(moneda) {
  return MONEDAS_LIST.find((m) => m.code === moneda)?.symbol || '$'
}

export function formatearDinero(monto, moneda = 'MXN') {
  const num = typeof monto === 'number' ? monto : parseMonto(String(monto || ''), moneda)
  if (!num) return ''
  return `${moneda} ${formatearMonto(String(Math.round(num)), moneda)}`
}

/**
 * Rellena valores por defecto de `prestaciones_detalle` para prestaciones marcadas en México
 * que el usuario dejó con su valor por defecto sin editar manualmente el input.
 */
export function normalizarPrestacionesDetalle(paisPrestaciones, prestaciones = [], detalle = {}) {
  const out = { ...(detalle || {}) }
  if (paisPrestaciones === 'México') {
    if (out['Días de vacaciones'] === undefined || out['Días de vacaciones'] === '') {
      out['Días de vacaciones'] = MEXICO_DETALLE['Días de vacaciones'].default
    }
    for (const p of prestaciones || []) {
      const cfg = MEXICO_DETALLE[p]
      if (cfg?.default && (out[p] === undefined || out[p] === '')) {
        out[p] = cfg.default
      }
    }
  }
  return out
}

/**
 * Unifica las columnas de `profiles` (donde viven prestaciones/bonos principales)
 * con `job_search_profile` (donde viven salario_monto, fondo_ahorro_monto, bonos_extra,
 * expectativa_salarial_monto, expectativa_prestaciones y recursos).
 */
export function mergeCompensacionData(perfil = {}, jsp = {}) {
  const pCol = perfil || {}
  const jp   = jsp?.perfil || {}

  const salarioRaw = String(pCol.salario_esperado || '').trim()
  const [salMontoCol, salMonedaCol] = salarioRaw ? salarioRaw.split(/\s+/) : ['', '']

  const pais = pCol.pais || jp.pais || ''
  const pais_prestaciones = pCol.pais_prestaciones || jp.pais_prestaciones || pais || ''
  const moneda = jp.moneda || salMonedaCol || detectarMoneda(pais_prestaciones || pais) || 'MXN'
  const salario_monto = jp.salario_monto || salMontoCol || ''

  const prestaciones = Array.isArray(pCol.prestaciones) && pCol.prestaciones.length > 0
    ? pCol.prestaciones
    : (Array.isArray(jp.prestaciones) ? jp.prestaciones : [])

  const rawDetalle = (pCol.prestaciones_detalle && Object.keys(pCol.prestaciones_detalle).length > 0)
    ? pCol.prestaciones_detalle
    : (jp.prestaciones_detalle || {})

  const prestaciones_detalle = normalizarPrestacionesDetalle(pais_prestaciones, prestaciones, rawDetalle)

  const recursosObj = jsp?.recursos
  const recursosArr = Array.isArray(recursosObj)
    ? recursosObj
    : (Array.isArray(recursosObj?.recursos) ? recursosObj.recursos : [])
  const recursosMoneda = (!Array.isArray(recursosObj) && recursosObj?.moneda)
    ? recursosObj.moneda
    : detectarMoneda(pais)

  return {
    perfil: {
      ...jp,
      pais,
      pais_prestaciones,
      moneda,
      salario_monto,
      prestaciones,
      prestaciones_detalle,
      bono_activo: pCol.bono_activo ?? jp.bono_activo ?? false,
      bono_tipo: pCol.bono_tipo ?? jp.bono_tipo ?? '',
      bono_esquema: pCol.bono_esquema ?? jp.bono_esquema ?? '',
      bono_frecuencia: pCol.bono_frecuencia ?? jp.bono_frecuencia ?? '',
      bono_pct: pCol.bono_pct ?? jp.bono_pct ?? '',
      bono_num_salarios: pCol.bono_num_salarios ?? jp.bono_num_salarios ?? '',
      bono_monto: pCol.bono_monto ?? jp.bono_monto ?? '',
      variable_monto: pCol.variable_monto ?? jp.variable_monto ?? '',
      prestaciones_otros: pCol.prestaciones_otros ?? jp.prestaciones_otros ?? '',
      fondo_ahorro_monto: jp.fondo_ahorro_monto ?? pCol.fondo_ahorro_monto ?? '',
      bonos_extra: Array.isArray(jp.bonos_extra) ? jp.bonos_extra : (Array.isArray(pCol.bonos_extra) ? pCol.bonos_extra : []),
      expectativa_salarial_monto: jp.expectativa_salarial_monto ?? '',
      expectativa_prestaciones: jp.expectativa_prestaciones ?? '',
    },
    recursos: {
      recursos: recursosArr,
      moneda: recursosMoneda,
    },
  }
}

/**
 * Calcula un bono individual (monto por periodo y monto anualizado).
 */
export function calcularBonoAnual(bono, salarioMensual, moneda) {
  if (!bono || !bono.tipo) return { periodo: 0, anual: 0, descripcion: '' }

  if (bono.tipo === 'Variable mensual') {
    const mensual = parseMonto(bono.variable_monto || '', moneda)
    const anual = mensual * 12
    const desc = mensual > 0
      ? `Variable mensual — ${formatearDinero(mensual, moneda)} / mes (${formatearDinero(anual, moneda)} anual)`
      : 'Variable mensual'
    return { periodo: mensual, anual, descripcion: desc }
  }

  const mC = FREQ_MESES_POR_PAGO[bono.frecuencia] || 1
  const mA = FREQ_PAGOS_AL_ANIO[bono.frecuencia] || 1
  const freqLabel = bono.frecuencia ? ` (${bono.frecuencia})` : ''

  if (bono.esquema === '%' && bono.pct) {
    const pct = parseFloat(bono.pct) || 0
    const periodo = salarioMensual * mC * (pct / 100)
    const anual = periodo * mA
    const extra = anual > 0 ? ` ≈ ${formatearDinero(anual, moneda)}/año` : ''
    return {
      periodo,
      anual,
      descripcion: `${bono.tipo} — ${bono.pct}% del salario${freqLabel}${extra}`,
    }
  }

  if (bono.esquema === 'Número de salarios' && bono.num_salarios) {
    const numSal = parseFloat(bono.num_salarios) || 0
    const periodo = numSal * salarioMensual
    const anual = periodo * mA
    const extra = anual > 0 ? ` ≈ ${formatearDinero(anual, moneda)}/año` : ''
    return {
      periodo,
      anual,
      descripcion: `${bono.tipo} — ${bono.num_salarios} salario(s)${freqLabel}${extra}`,
    }
  }

  if (bono.esquema === 'Valor' && bono.monto) {
    const periodo = parseMonto(bono.monto, moneda)
    const anual = periodo * mA
    const extra = mA > 1 && anual > 0 ? ` (${formatearDinero(anual, moneda)}/año)` : ''
    return {
      periodo,
      anual,
      descripcion: `${bono.tipo} — ${formatearDinero(periodo, moneda)}${freqLabel}${extra}`,
    }
  }

  return { periodo: 0, anual: 0, descripcion: `${bono.tipo}${freqLabel}` }
}

/**
 * Calcula todo el desglose anualizado, prestaciones legibles, bonos y recursos.
 * Acepta tanto `lp` (de PanelCompensacion) como `data.perfil` (de ReporteCompensacion).
 */
export function calcularCompensacion(perfilInput = {}, extra = {}) {
  const p = perfilInput || {}
  const moneda = p.moneda || detectarMoneda(p.pais_prestaciones || p.pais) || 'MXN'
  const paisPrestaciones = p.pais_prestaciones || p.pais || ''
  const prestaciones = Array.isArray(p.prestaciones) ? p.prestaciones : []
  const detalle = normalizarPrestacionesDetalle(paisPrestaciones, prestaciones, p.prestaciones_detalle)

  const salarioMensual = parseMonto(p.salario_monto || '', moneda)
  const expectativaMensual = parseMonto(p.expectativa_salarial_monto || '', moneda)

  const diasVac = parseInt(detalle['Días de vacaciones'] || extra?.dias_vacaciones || '12', 10) || 12
  const tieneAguinaldo = prestaciones.includes('Aguinaldo')
  const tienePrimaVac = prestaciones.includes('Prima vacacional')
  const tieneFondo = prestaciones.includes('Fondo de ahorro')

  const diasAg = tieneAguinaldo ? (parseFloat(detalle['Aguinaldo'] || '30') || 30) : 0
  const primaPct = tienePrimaVac ? (parseFloat(detalle['Prima vacacional'] || '25') || 25) : 0
  const valesDes = prestaciones.includes('Vales de despensa') ? parseMonto(detalle['Vales de despensa'] || '', moneda) : 0
  const valesGas = prestaciones.includes('Vales de gasolina') ? parseMonto(detalle['Vales de gasolina'] || '', moneda) : 0
  const valesOtr = prestaciones.includes('Otros vales') ? parseMonto(detalle['Otros vales'] || '', moneda) : 0
  const fondoMensual = tieneFondo ? parseMonto(p.fondo_ahorro_monto || '', moneda) : 0
  const carAl = prestaciones.includes('Car allowance') ? parseMonto(detalle['Car allowance'] || '', moneda) : 0
  const ptu = prestaciones.includes('PTU') ? parseMonto(detalle['PTU'] || '', moneda) : 0

  const aguinaldoCalc = salarioMensual > 0 && diasAg > 0 ? Math.round((salarioMensual / 30) * diasAg) : 0
  const primaCalc = salarioMensual > 0 && primaPct > 0 ? Math.round((salarioMensual / 30) * diasVac * (primaPct / 100)) : 0

  const bonosRaw = [
    ...(p.bono_activo && p.bono_tipo ? [{
      tipo: p.bono_tipo,
      esquema: p.bono_esquema,
      frecuencia: p.bono_frecuencia,
      pct: p.bono_pct,
      num_salarios: p.bono_num_salarios,
      monto: p.bono_monto,
      variable_monto: p.variable_monto,
    }] : []),
    ...(Array.isArray(p.bonos_extra) ? p.bonos_extra.filter((b) => b && b.tipo) : []),
  ]

  const bonosCalculados = bonosRaw.map((b) => calcularBonoAnual(b, salarioMensual, moneda))
  const bonosAnual = Math.round(bonosCalculados.reduce((s, b) => s + b.anual, 0))

  const lineasAnuales = salarioMensual > 0 ? [
    { label: 'Salario mensual × 12', v: salarioMensual * 12 },
    ...(aguinaldoCalc > 0 ? [{ label: `Aguinaldo (${diasAg} días)`, v: aguinaldoCalc }] : []),
    ...(primaCalc > 0 ? [{ label: `Prima vacacional (${primaPct}% sobre ${diasVac} días)`, v: primaCalc }] : []),
    ...(valesDes > 0 ? [{ label: 'Vales de despensa × 12', v: valesDes * 12 }] : []),
    ...(valesGas > 0 ? [{ label: 'Vales de gasolina × 12', v: valesGas * 12 }] : []),
    ...(valesOtr > 0 ? [{ label: 'Otros vales × 12', v: valesOtr * 12 }] : []),
    ...(fondoMensual > 0 ? [{ label: 'Fondo de ahorro × 12', v: fondoMensual * 12 }] : []),
    ...(carAl > 0 ? [{ label: 'Car allowance × 12', v: carAl * 12 }] : []),
    ...(bonosAnual > 0 ? [{ label: 'Bonos / Variables (anual)', v: bonosAnual }] : []),
    ...(ptu > 0 ? [{ label: 'PTU', v: ptu }] : []),
  ] : []

  const totalAnual = Math.round(lineasAnuales.reduce((s, l) => s + l.v, 0))

  // Lista legible de prestaciones para el reporte (incluyendo Días de vacaciones en México)
  const prestacionesItems = []
  if (paisPrestaciones === 'México' && detalle['Días de vacaciones']) {
    prestacionesItems.push({ label: 'Días de vacaciones', value: `${diasVac} días al año` })
  }
  for (const item of prestaciones) {
    if (item === 'Días de vacaciones') continue
    const val = detalle[item]
    let display = 'Incluida'
    if (item === 'Aguinaldo') {
      display = aguinaldoCalc > 0
        ? `${diasAg} días (≈ ${formatearDinero(aguinaldoCalc, moneda)}/año)`
        : `${diasAg} días`
    } else if (item === 'Prima vacacional') {
      display = primaCalc > 0
        ? `${primaPct}% (≈ ${formatearDinero(primaCalc, moneda)}/año)`
        : `${primaPct}%`
    } else if (item === 'Fondo de ahorro') {
      const parts = []
      if (val) parts.push(`${val}%`)
      if (fondoMensual > 0) parts.push(`${formatearDinero(fondoMensual, moneda)}/mes`)
      display = parts.length ? parts.join(' · ') : 'Incluida'
    } else if (val !== undefined && val !== '') {
      const cfg = paisPrestaciones === 'México' ? MEXICO_DETALLE[item] : null
      if (cfg?.tipo === 'monto') {
        const suffix = item === 'PTU' ? '/año' : '/mes'
        display = `${moneda} ${val}${suffix}`
      } else if (cfg?.tipo === 'pct') {
        display = `${val}%`
      } else if (cfg?.tipo === 'dias') {
        display = `${val} días`
      } else if (typeof val === 'object') {
        display = Object.values(val).filter(Boolean).join(' · ') || 'Incluida'
      } else {
        display = String(val)
      }
    }
    prestacionesItems.push({ label: item, value: display })
  }

  return {
    moneda,
    paisPrestaciones,
    salarioMensual,
    salarioMensualTexto: salarioMensual > 0 ? formatearDinero(salarioMensual, moneda) : '',
    expectativaMensual,
    expectativaMensualTexto: expectativaMensual > 0 ? formatearDinero(expectativaMensual, moneda) : '',
    expectativaPrestaciones: p.expectativa_prestaciones || '',
    otrosBeneficios: p.prestaciones_otros || '',
    diasVac,
    aguinaldoCalc,
    primaCalc,
    prestacionesItems,
    bonosDescripciones: bonosCalculados.map((b) => b.descripcion).filter(Boolean),
    bonosAnual,
    lineasAnuales,
    totalAnual,
    totalAnualTexto: totalAnual > 0 ? formatearDinero(totalAnual, moneda) : '',
  }
}
