// routes/public.js — endpoints públicos sin PII (ej. detección de idioma por país de conexión).
// Lee únicamente headers estándar de edge/CDN (CF-IPCountry, x-country) sin registrar ni almacenar IPs.
const express = require('express');
const router = express.Router();

const SPANISH_COUNTRIES = new Set([
  'AR', 'BO', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'ES', 'GQ',
  'GT', 'HN', 'MX', 'NI', 'PA', 'PE', 'PR', 'PY', 'SV', 'UY', 'VE',
]);

function resolveLocaleFromHeaders(headers = {}) {
  const rawCountry =
    headers['cf-ipcountry'] ||
    headers['x-country'] ||
    headers['x-vercel-ip-country'] ||
    '';

  const country = String(rawCountry).trim().toUpperCase();
  const validCountry = /^[A-Z]{2}$/.test(country) && country !== 'XX' && country !== 'T1'
    ? country
    : null;

  if (validCountry) {
    return {
      country: validCountry,
      defaultLang: SPANISH_COUNTRIES.has(validCountry) ? 'es' : 'en',
    };
  }

  // Sin header de país (ej. desarrollo local o proxy sin geo): usar Accept-Language
  const acceptLang = String(headers['accept-language'] || '').toLowerCase();
  const primary = acceptLang.split(',')[0]?.trim() || '';
  const defaultLang = primary.startsWith('en') ? 'en' : 'es';

  return { country: null, defaultLang };
}

router.get('/locale', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(resolveLocaleFromHeaders(req.headers));
});

module.exports = router;
module.exports.resolveLocaleFromHeaders = resolveLocaleFromHeaders;
module.exports.SPANISH_COUNTRIES = SPANISH_COUNTRIES;
