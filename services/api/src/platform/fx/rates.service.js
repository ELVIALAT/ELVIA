// rates.service.js — Catálogo LATAM + USA y servicio FX diario ($0) vía open.er-api.com
// Caché en memoria de 24 horas + fallback estático seguro (sin llamadas externas desde el navegador).

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const FX_API_URL = 'https://open.er-api.com/v6/latest/USD';

const LATAM_US_COUNTRIES = [
  {
    code: 'MX',
    name: 'México',
    nameEn: 'Mexico',
    currency: 'MXN',
    symbol: '$',
    cities: ['Ciudad de México', 'Monterrey', 'Guadalajara', 'Querétaro', 'Puebla', 'Mérida', 'Tijuana'],
  },
  {
    code: 'CO',
    name: 'Colombia',
    nameEn: 'Colombia',
    currency: 'COP',
    symbol: '$',
    cities: ['Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena'],
  },
  {
    code: 'CL',
    name: 'Chile',
    nameEn: 'Chile',
    currency: 'CLP',
    symbol: '$',
    cities: ['Santiago', 'Valparaíso', 'Concepción', 'Viña del Mar'],
  },
  {
    code: 'PE',
    name: 'Perú',
    nameEn: 'Peru',
    currency: 'PEN',
    symbol: 'S/',
    cities: ['Lima', 'Arequipa', 'Trujillo', 'Cusco'],
  },
  {
    code: 'AR',
    name: 'Argentina',
    nameEn: 'Argentina',
    currency: 'ARS',
    symbol: '$',
    cities: ['Buenos Aires', 'Córdoba', 'Rosario', 'Mendoza'],
  },
  {
    code: 'BR',
    name: 'Brasil',
    nameEn: 'Brazil',
    currency: 'BRL',
    symbol: 'R$',
    cities: ['São Paulo', 'Río de Janeiro', 'Belo Horizonte', 'Curitiba'],
  },
  {
    code: 'CR',
    name: 'Costa Rica',
    nameEn: 'Costa Rica',
    currency: 'CRC',
    symbol: '₡',
    cities: ['San José', 'Heredia', 'Alajuela', 'Cartago'],
  },
  {
    code: 'PA',
    name: 'Panamá',
    nameEn: 'Panama',
    currency: 'USD',
    symbol: '$',
    cities: ['Ciudad de Panamá', 'David', 'Colón'],
  },
  {
    code: 'EC',
    name: 'Ecuador',
    nameEn: 'Ecuador',
    currency: 'USD',
    symbol: '$',
    cities: ['Quito', 'Guayaquil', 'Cuenca'],
  },
  {
    code: 'UY',
    name: 'Uruguay',
    nameEn: 'Uruguay',
    currency: 'UYU',
    symbol: '$',
    cities: ['Montevideo', 'Punta del Este', 'Colonia'],
  },
  {
    code: 'DO',
    name: 'República Dominicana',
    nameEn: 'Dominican Republic',
    currency: 'DOP',
    symbol: 'RD$',
    cities: ['Santo Domingo', 'Santiago', 'Punta Cana'],
  },
  {
    code: 'GT',
    name: 'Guatemala',
    nameEn: 'Guatemala',
    currency: 'GTQ',
    symbol: 'Q',
    cities: ['Ciudad de Guatemala', 'Antigua', 'Quetzaltenango'],
  },
  {
    code: 'US',
    name: 'Estados Unidos',
    nameEn: 'United States',
    currency: 'USD',
    symbol: '$',
    cities: ['Miami', 'Houston', 'Austin', 'Dallas', 'Los Ángeles', 'Nueva York', 'Chicago'],
  },
];

const EXTRA_COUNTRY_ALIASES = {
  ES: { code: 'ES', name: 'España', nameEn: 'Spain', currency: 'EUR', symbol: '€', cities: ['Madrid', 'Barcelona'] },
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
};

const FALLBACK_USD_RATES = Object.freeze({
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
});

function normalizeCountryKey(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.\s]+/g, ' ')
    .trim()
    .toUpperCase();
}

function resolveCountryMeta(countryInput) {
  const key = normalizeCountryKey(countryInput);
  if (!key) return null;

  const byCode = LATAM_US_COUNTRIES.find((c) => c.code === key);
  if (byCode) return byCode;

  if (key === 'ES' || key === 'ESPANA' || key === 'SPAIN') {
    return EXTRA_COUNTRY_ALIASES.ES;
  }

  const alias = EXTRA_COUNTRY_ALIASES[key];
  if (typeof alias === 'string') {
    return LATAM_US_COUNTRIES.find((c) => c.code === alias) || null;
  }

  return (
    LATAM_US_COUNTRIES.find(
      (c) =>
        normalizeCountryKey(c.name) === key ||
        normalizeCountryKey(c.nameEn) === key
    ) || null
  );
}

let cachedFx = null;

function _resetFxCacheForTests() {
  cachedFx = null;
}

async function getFxRates({ fetchImpl, forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && cachedFx && now - cachedFx.fetchedAtMs < ONE_DAY_MS) {
    return cachedFx.payload;
  }

  const fetcher = fetchImpl || (process.env.NODE_ENV === 'test' ? null : global.fetch);
  if (typeof fetcher === 'function') {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4000) : null;
    try {
      const response = await fetcher(FX_API_URL, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller?.signal,
      });
      if (response && response.ok) {
        const json = await response.json();
        const rawRates = json && typeof json.rates === 'object' ? json.rates : null;
        if (rawRates && Number(rawRates.USD) === 1) {
          const mergedRates = { ...FALLBACK_USD_RATES };
          for (const code of Object.keys(FALLBACK_USD_RATES)) {
            const val = Number(rawRates[code]);
            if (Number.isFinite(val) && val > 0) {
              mergedRates[code] = val;
            }
          }
          const payload = {
            base: 'USD',
            rates: mergedRates,
            updatedAt: json.time_last_update_utc
              ? new Date(json.time_last_update_utc).toISOString()
              : new Date(now).toISOString(),
            source: 'open.er-api.com',
          };
          cachedFx = { fetchedAtMs: now, payload };
          return payload;
        }
      }
    } catch {
      // Fallback silencioso a última caché válida o tasas referenciales
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  if (cachedFx) {
    return cachedFx.payload;
  }

  return {
    base: 'USD',
    rates: { ...FALLBACK_USD_RATES },
    updatedAt: new Date(now).toISOString(),
    source: 'fallback',
  };
}

function convertAmount(amount, fromCurrency, toCurrency, rates = FALLBACK_USD_RATES) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric < 0) return null;
  const from = String(fromCurrency || 'USD').trim().toUpperCase();
  const to = String(toCurrency || 'USD').trim().toUpperCase();
  if (from === to) return numeric;

  const rateFrom = Number(rates?.[from] || FALLBACK_USD_RATES[from]);
  const rateTo = Number(rates?.[to] || FALLBACK_USD_RATES[to]);
  if (!Number.isFinite(rateFrom) || rateFrom <= 0 || !Number.isFinite(rateTo) || rateTo <= 0) {
    return null;
  }

  const usdValue = numeric / rateFrom;
  return Math.round(usdValue * rateTo);
}

function toUsd(amount, currencyCode, rates = FALLBACK_USD_RATES) {
  return convertAmount(amount, currencyCode, 'USD', rates);
}

module.exports = {
  ONE_DAY_MS,
  FX_API_URL,
  LATAM_US_COUNTRIES,
  FALLBACK_USD_RATES,
  resolveCountryMeta,
  getFxRates,
  convertAmount,
  toUsd,
  _resetFxCacheForTests,
};
