// features/finance/calculos.js
// Motor financiero puro para Finanzas Personales en transición laboral (ELVIA).
// Fuente única de verdad compartida entre:
//   - Autoconocimiento (Pilar Finanzas Personales)
//   - Página /finanzas (Diagnóstico + Seguimiento Mensual)
//   - ReporteFinanzasPDF (Mis Documentos)
//   - Emprendimiento (Tarjeta de Capital Invertible Seguro)

import { MONEDAS_LIST } from '../career-project/constants'
import { detectarMoneda } from '../career-project/utils'

export const GASTOS_FIJOS_DEFAULT = [
  { id: 'vivienda',     nombre: 'Vivienda (renta o hipoteca)', monto: 0 },
  { id: 'alimentacion', nombre: 'Alimentación y súper básico', monto: 0 },
  { id: 'salud',        nombre: 'Salud y seguro médico',       monto: 0 },
  { id: 'servicios',    nombre: 'Servicios (luz, agua, gas, internet, celular)', monto: 0 },
  { id: 'educacion',    nombre: 'Educación / colegiaturas',    monto: 0 },
  { id: 'transporte',   nombre: 'Transporte esencial / auto',  monto: 0 },
  { id: 'deudas',       nombre: 'Compromisos financieros / deudas', monto: 0 },
]

export const GASTOS_VARIABLES_DEFAULT = [
  { id: 'ocio',          nombre: 'Restaurantes y entretenimiento', monto: 0 },
  { id: 'suscripciones', nombre: 'Suscripciones y membresías',     monto: 0 },
  { id: 'personales',    nombre: 'Compras personales / bienestar', monto: 0 },
  { id: 'otros_var',     nombre: 'Otros gastos variables',         monto: 0 },
]

export const GASTOS_BUSQUEDA_DEFAULT = [
  { id: 'linkedin',    nombre: 'LinkedIn Premium / plataformas',     descripcion: 'Visibilidad y contacto directo con reclutadores.', monto: 0, activo: false },
  { id: 'traslados',   nombre: 'Traslados y estacionamiento',        descripcion: 'Movilidad para entrevistas y reuniones.',          monto: 0, activo: false },
  { id: 'networking',  nombre: 'Networking y cafés / coworking',     descripcion: 'Reuniones clave y espacios de trabajo.',           monto: 0, activo: false },
  { id: 'formacion',   nombre: 'Capacitación / certificaciones',     descripcion: 'Cursos puntuales o herramientas digitales.',       monto: 0, activo: false },
  { id: 'imagen',      nombre: 'Imagen profesional / foto / varios', descripcion: 'Ajustes puntuales para entrevistas.',              monto: 0, activo: false },
]

export const INGRESOS_DEFAULT = [
  { id: 'hogar',      nombre: 'Ingreso de pareja / hogar',     monto: 0 },
  { id: 'freelance',  nombre: 'Consultoría / asesoría externa', monto: 0 },
  { id: 'rentas',     nombre: 'Rentas / rendimientos',         monto: 0 },
  { id: 'otros_ing',  nombre: 'Otros ingresos mensuales',      monto: 0 },
]

const toNum = (v) => {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

export function getMonedaSymbol(code) {
  return MONEDAS_LIST.find((m) => m.code === code)?.symbol || '$'
}

export function formatMoney(amount, moneda = 'MXN') {
  const sym = getMonedaSymbol(moneda)
  const val = Math.round(Number(amount) || 0)
  return `${sym}${val.toLocaleString('es-MX')}`
}

/**
 * Normaliza `job_search_profile.finanzas` (o migra suavemente desde `recursos` legacy)
 * a una estructura predecible para UI, PDF y cálculos.
 */
export function normalizeFinanzas(rawFinanzas, rawRecursos, pais = '') {
  const defaultMoneda = detectarMoneda(pais)
  const base = (rawFinanzas && typeof rawFinanzas === 'object') ? rawFinanzas : {}

  // Migrar gastos de búsqueda previos desde `recursos` legacy si aún no hay `gastosBusqueda`
  let gastosBusqueda = Array.isArray(base.gastosBusqueda) && base.gastosBusqueda.length > 0
    ? base.gastosBusqueda.map((g) => ({
        id: String(g.id || Date.now()),
        nombre: String(g.nombre || ''),
        descripcion: String(g.descripcion || ''),
        monto: toNum(g.monto),
        activo: Boolean(g.activo),
      }))
    : null

  if (!gastosBusqueda) {
    const legacyArr = Array.isArray(rawRecursos)
      ? rawRecursos
      : (Array.isArray(rawRecursos?.recursos) ? rawRecursos.recursos : [])
    const migrated = legacyArr
      .filter((r) => !r.b2cOnly && r.id !== 'elvia_plan' && r.id !== 'optima' && r.nombre)
      .map((r) => ({
        id: String(r.id),
        nombre: String(r.nombre),
        descripcion: String(r.descripcion || ''),
        monto: toNum(r.costo),
        activo: Boolean(r.tengo),
      }))
    gastosBusqueda = migrated.length > 0
      ? migrated
      : GASTOS_BUSQUEDA_DEFAULT.map((g) => ({ ...g }))
  }

  const normalizeItems = (arr, fallback) =>
    Array.isArray(arr) && arr.length > 0
      ? arr.map((x) => ({ id: String(x.id || Date.now()), nombre: String(x.nombre || ''), monto: toNum(x.monto) }))
      : fallback.map((x) => ({ ...x }))

  const meses = (base.meses && typeof base.meses === 'object') ? base.meses : {}

  return {
    version: 1,
    moneda: base.moneda || (!Array.isArray(rawRecursos) && rawRecursos?.moneda) || defaultMoneda,
    optOut: Boolean(base.optOut),
    completado: Boolean(base.completado),
    updatedAt: base.updatedAt || null,
    // Colchón inicial
    liquidacionNeta: toNum(base.liquidacionNeta),
    ahorrosLiquidos: toNum(base.ahorrosLiquidos),
    mesesReservaEmprendimiento: [3, 6, 9, 12].includes(Number(base.mesesReservaEmprendimiento))
      ? Number(base.mesesReservaEmprendimiento)
      : 6,
    // P&L mensual base
    ingresos: normalizeItems(base.ingresos, INGRESOS_DEFAULT),
    gastosFijos: normalizeItems(base.gastosFijos, GASTOS_FIJOS_DEFAULT),
    gastosVariables: normalizeItems(base.gastosVariables, GASTOS_VARIABLES_DEFAULT),
    gastosBusqueda,
    // Seguimiento mensual por clave 'YYYY-MM'
    meses,
  }
}

/**
 * Convierte `gastosBusqueda` al formato `recursos` legacy para mantener 100% compatibilidad
 * con ReporteCompensacion y cálculos existentes.
 */
export function toLegacyRecursos(finanzas) {
  const f = finanzas || {}
  const list = Array.isArray(f.gastosBusqueda) ? f.gastosBusqueda : []
  return {
    moneda: f.moneda || 'MXN',
    recursos: list.map((g) => ({
      id: g.id,
      nombre: g.nombre,
      descripcion: g.descripcion || '',
      costo: g.activo ? toNum(g.monto) : 0,
      tengo: Boolean(g.activo),
    })),
  }
}

/**
 * Calcula métricas clave del diagnóstico financiero:
 *   - Colchón total disponible
 *   - P&L mensual (Ingresos, Fijos, Variables, Búsqueda, Total Egresos, Balance Neto)
 *   - Burn Rate & Runway en escenario Normal vs Austeridad (solo fijos + búsqueda)
 *   - Semáforo financiero ('solido' | 'atencion' | 'alerta' | 'positivo')
 *   - Capital Invertible Seguro para Emprendimiento
 */
export function calcularResumenFinanciero(finanzas) {
  const f = normalizeFinanzas(finanzas)

  const colchonTotal = toNum(f.liquidacionNeta) + toNum(f.ahorrosLiquidos)
  const totalIngresos = f.ingresos.reduce((s, x) => s + toNum(x.monto), 0)
  const totalFijos = f.gastosFijos.reduce((s, x) => s + toNum(x.monto), 0)
  const totalVariables = f.gastosVariables.reduce((s, x) => s + toNum(x.monto), 0)
  const totalBusqueda = f.gastosBusqueda.reduce((s, x) => s + (x.activo ? toNum(x.monto) : 0), 0)

  const totalEgresosNormal = totalFijos + totalVariables + totalBusqueda
  const totalEgresosAusteridad = totalFijos + totalBusqueda

  // Balance neto (positivo = superávit, negativo = déficit financiado con colchón)
  const balanceMensual = totalIngresos - totalEgresosNormal
  const deficitNormal = Math.max(0, totalEgresosNormal - totalIngresos)
  const deficitAusteridad = Math.max(0, totalEgresosAusteridad - totalIngresos)

  // Runway en meses (null si no hay déficit porque ingresos >= egresos o egresos == 0)
  const flujoPositivoNormal = totalEgresosNormal > 0 && deficitNormal === 0
  const flujoPositivoAusteridad = totalEgresosAusteridad > 0 && deficitAusteridad === 0

  const runwayNormalMeses = deficitNormal > 0
    ? Number((colchonTotal / deficitNormal).toFixed(1))
    : null

  const runwayAusteridadMeses = deficitAusteridad > 0
    ? Number((colchonTotal / deficitAusteridad).toFixed(1))
    : null

  const mesesExtraAusteridad = (runwayNormalMeses !== null && runwayAusteridadMeses !== null)
    ? Number(Math.max(0, runwayAusteridadMeses - runwayNormalMeses).toFixed(1))
    : 0

  // Semáforo financiero
  let semaforo = 'sin_datos'
  if (totalEgresosNormal > 0 || colchonTotal > 0) {
    if (flujoPositivoNormal) semaforo = 'positivo'
    else if (runwayNormalMeses !== null && runwayNormalMeses >= 6) semaforo = 'solido'
    else if (runwayNormalMeses !== null && runwayNormalMeses >= 3) semaforo = 'atencion'
    else semaforo = 'alerta'
  }

  // Capital Invertible Seguro para Emprendimiento:
  // Descuenta N meses de gastos esenciales (fijos + búsqueda) como fondo intocable de estabilidad.
  const gastoBaseReserva = totalFijos > 0 ? totalFijos : totalEgresosNormal
  const reservaSeguridad = gastoBaseReserva * f.mesesReservaEmprendimiento
  const capitalInvertibleSeguro = Math.max(0, colchonTotal - reservaSeguridad)

  return {
    moneda: f.moneda,
    colchonTotal,
    totalIngresos,
    totalFijos,
    totalVariables,
    totalBusqueda,
    totalEgresosNormal,
    totalEgresosAusteridad,
    balanceMensual,
    deficitNormal,
    deficitAusteridad,
    flujoPositivoNormal,
    flujoPositivoAusteridad,
    runwayNormalMeses,
    runwayAusteridadMeses,
    mesesExtraAusteridad,
    semaforo,
    mesesReservaEmprendimiento: f.mesesReservaEmprendimiento,
    reservaSeguridad,
    capitalInvertibleSeguro,
  }
}

/**
 * Crea un registro mensual precargado con el presupuesto base del usuario.
 */
export function crearMesDesdeBase(finanzas) {
  const f = normalizeFinanzas(finanzas)
  return {
    ingresos: f.ingresos.map((x) => ({ ...x })),
    gastosFijos: f.gastosFijos.map((x) => ({ ...x })),
    gastosVariables: f.gastosVariables.map((x) => ({ ...x })),
    gastosBusqueda: f.gastosBusqueda
      .filter((x) => x.activo || toNum(x.monto) > 0)
      .map((x) => ({ id: x.id, nombre: x.nombre, monto: x.activo ? toNum(x.monto) : 0 })),
    notas: '',
    updatedAt: new Date().toISOString(),
  }
}

/**
 * Calcula el resumen cronológico de todos los meses registrados y el saldo restante
 * real del colchón inicial tras aplicar los balances reales mes a mes.
 */
export function calcularEvolucionMensual(finanzas) {
  const f = normalizeFinanzas(finanzas)
  const resumenBase = calcularResumenFinanciero(f)
  const keys = Object.keys(f.meses || {}).filter((k) => /^\d{4}-\d{2}$/.test(k)).sort()

  let saldoAcumulado = resumenBase.colchonTotal
  const historial = keys.map((ym) => {
    const m = f.meses[ym] || {}
    const ingresos = (m.ingresos || []).reduce((s, x) => s + toNum(x.monto), 0)
    const fijos = (m.gastosFijos || []).reduce((s, x) => s + toNum(x.monto), 0)
    const variables = (m.gastosVariables || []).reduce((s, x) => s + toNum(x.monto), 0)
    const busqueda = (m.gastosBusqueda || []).reduce((s, x) => s + toNum(x.monto), 0)
    const egresos = fijos + variables + busqueda
    const balance = ingresos - egresos
    saldoAcumulado = Math.max(0, saldoAcumulado + balance)
    return {
      ym,
      ingresos,
      fijos,
      variables,
      busqueda,
      egresos,
      balance,
      variacionVsPresupuesto: egresos - resumenBase.totalEgresosNormal,
      saldoRestante: saldoAcumulado,
      notas: m.notas || '',
    }
  })

  const runwayActualizadoMeses = resumenBase.deficitNormal > 0
    ? Number((saldoAcumulado / resumenBase.deficitNormal).toFixed(1))
    : null

  return {
    historial,
    saldoRestanteActual: saldoAcumulado,
    runwayActualizadoMeses,
  }
}

export function formatYearMonth(ym) {
  if (!/^\d{4}-\d{2}$/.test(ym || '')) return ym || ''
  const [y, m] = ym.split('-').map(Number)
  const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
  return `${MESES[(m - 1) % 12]} ${y}`
}

export function currentYearMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
