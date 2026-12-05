// Middleware: abre el store de contexto de IA (AsyncLocalStorage) al inicio del request.
// locale se lee del header X-ELVIA-Locale (o body.locale); userId/tenant se llenan downstream
// (auth → setAiUser, dailyCap → setAiTenant) y los lee `complete()` para idioma y ledger de costo.
// Debe montarse ANTES de las rutas para que el store exista cuando corra `auth` por-ruta.
const { runWithAiContext, setAiLocale } = require('../platform/ai/context');

const aiContext = (req, res, next) => runWithAiContext(() => {
  const rawHeader = req?.headers?.['x-elvia-locale'] ?? req?.headers?.['X-ELVIA-Locale'];
  const headerLocale = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  const rawLocale = headerLocale || req?.body?.locale;
  if (rawLocale) {
    setAiLocale(rawLocale);
  }
  return next();
});

module.exports = aiContext;
