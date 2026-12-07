// franchiseGeo.js — Catálogo LATAM + USA de países, ciudades, monedas locales y conversión FX

export const LATAM_US_COUNTRIES = [
  {
    code: 'MX',
    name: 'México',
    nameEn: 'Mexico',
    currency: 'MXN',
    cities: ['Ciudad de México', 'Monterrey', 'Guadalajara', 'Querétaro', 'Puebla', 'Mérida', 'Tijuana'],
  },
  {
    code: 'CO',
    name: 'Colombia',
    nameEn: 'Colombia',
    currency: 'COP',
    cities: ['Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena'],
  },
  {
    code: 'CL',
    name: 'Chile',
    nameEn: 'Chile',
    currency: 'CLP',
    cities: ['Santiago', 'Valparaíso', 'Concepción', 'Viña del Mar'],
  },
  {
    code: 'PE',
    name: 'Perú',
    nameEn: 'Peru',
    currency: 'PEN',
    cities: ['Lima', 'Arequipa', 'Trujillo', 'Cusco'],
  },
  {
    code: 'AR',
    name: 'Argentina',
    nameEn: 'Argentina',
    currency: 'ARS',
    cities: ['Buenos Aires', 'Córdoba', 'Rosario', 'Mendoza'],
  },
  {
    code: 'BR',
    name: 'Brasil',
    nameEn: 'Brazil',
    currency: 'BRL',
    cities: ['São Paulo', 'Río de Janeiro', 'Belo Horizonte', 'Curitiba'],
  },
  {
    code: 'CR',
    name: 'Costa Rica',
    nameEn: 'Costa Rica',
    currency: 'CRC',
    cities: ['San José', 'Heredia', 'Alajuela', 'Cartago'],
  },
  {
    code: 'PA',
    name: 'Panamá',
    nameEn: 'Panama',
    currency: 'USD',
    cities: ['Ciudad de Panamá', 'David', 'Colón'],
  },
  {
    code: 'EC',
    name: 'Ecuador',
    nameEn: 'Ecuador',
    currency: 'USD',
    cities: ['Quito', 'Guayaquil', 'Cuenca'],
  },
  {
    code: 'UY',
    name: 'Uruguay',
    nameEn: 'Uruguay',
    currency: 'UYU',
    cities: ['Montevideo', 'Punta del Este', 'Colonia'],
  },
  {
    code: 'DO',
    name: 'República Dominicana',
    nameEn: 'Dominican Republic',
    currency: 'DOP',
    cities: ['Santo Domingo', 'Santiago', 'Punta Cana'],
  },
  {
    code: 'GT',
    name: 'Guatemala',
    nameEn: 'Guatemala',
    currency: 'GTQ',
    cities: ['Ciudad de Guatemala', 'Antigua', 'Quetzaltenango'],
  },
  {
    code: 'US',
    name: 'Estados Unidos',
    nameEn: 'United States',
    currency: 'USD',
    cities: ['Miami', 'Houston', 'Austin', 'Dallas', 'Los Ángeles', 'Nueva York', 'Chicago'],
  },
]

const EXTRA_ALIASES = {
  ES: { code: 'ES', name: 'España', nameEn: 'Spain', currency: 'EUR', cities: ['Madrid', 'Barcelona'] },
  ESPANA: 'ES',
  SPAIN: 'ES',
  USA: 'US',
  EEUU: 'US',
  'ESTADOS UNIDOS': 'US',
  'UNITED STATES': 'US',
  MEXICO: 'MX',
  COLOMBIA: 'CO',
  CHILE: 'CL',
  PERU: 'PE',
  ARGENTINA: 'AR',
  BRASIL: 'BR',
  BRAZIL: 'BR',
  'COSTA RICA': 'CR',
  PANAMA: 'PA',
  ECUADOR: 'EC',
  URUGUAY: 'UY',
  'REPUBLICA DOMINICANA': 'DO',
  'DOMINICAN REPUBLIC': 'DO',
  GUATEMALA: 'GT',
}

export const FALLBACK_FX_RATES = {
  USD: 1,
  MXN: 20.1,
  COP: 4320,
  CLP: 970,
  PEN: 3.74,
  ARS: 1020,
  BRL: 5.85,
  CRC: 510,
  UYU: 42.5,
  DOP: 60.5,
  GTQ: 7.72,
  EUR: 0.94,
}

export const VIEWER_CURRENCIES = ['USD', 'MXN', 'COP', 'CLP', 'PEN', 'ARS', 'BRL', 'CRC', 'UYU', 'DOP', 'GTQ', 'EUR']

function normalizeKey(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.\s]+/g, ' ')
    .trim()
    .toUpperCase()
}

export function resolveCountryFromText(pais) {
  const key = normalizeKey(pais)
  if (!key) return null

  const byCode = LATAM_US_COUNTRIES.find((c) => c.code === key)
  if (byCode) return byCode

  if (key === 'ES' || key === 'ESPANA' || key === 'SPAIN') {
    return EXTRA_ALIASES.ES
  }

  const alias = EXTRA_ALIASES[key]
  if (typeof alias === 'string') {
    return LATAM_US_COUNTRIES.find((c) => c.code === alias) || null
  }

  return (
    LATAM_US_COUNTRIES.find(
      (c) => normalizeKey(c.name) === key || normalizeKey(c.nameEn) === key
    ) || null
  )
}

export function convertCurrency(amount, fromCode, toCode, fxRates = FALLBACK_FX_RATES) {
  const numeric = Number(amount)
  if (!Number.isFinite(numeric) || numeric < 0) return null
  const from = String(fromCode || 'USD').trim().toUpperCase()
  const to = String(toCode || 'USD').trim().toUpperCase()
  if (from === to) return Math.round(numeric)

  const rates = fxRates || FALLBACK_FX_RATES
  const rFrom = Number(rates[from] || FALLBACK_FX_RATES[from])
  const rTo = Number(rates[to] || FALLBACK_FX_RATES[to])
  if (!Number.isFinite(rFrom) || rFrom <= 0 || !Number.isFinite(rTo) || rTo <= 0) {
    return null
  }

  return Math.round((numeric / rFrom) * rTo)
}

const CURRENCY_PREFIX = {
  USD: 'USD $',
  MXN: 'MXN $',
  COP: 'COP $',
  CLP: 'CLP $',
  PEN: 'PEN S/',
  ARS: 'ARS $',
  BRL: 'BRL R$',
  CRC: 'CRC ₡',
  UYU: 'UYU $',
  DOP: 'DOP RD$',
  GTQ: 'GTQ Q',
  EUR: 'EUR €',
}

export function formatLocalCurrency(amount, currencyCode = 'USD', locale = 'es-MX') {
  if (amount == null || amount === '' || !Number.isFinite(Number(amount))) return null
  const code = String(currencyCode || 'USD').trim().toUpperCase()
  const prefix = CURRENCY_PREFIX[code] || `${code} `
  const formatted = Math.round(Number(amount)).toLocaleString(locale === 'en' ? 'en-US' : 'es-MX')
  return `${prefix}${formatted}`
}
