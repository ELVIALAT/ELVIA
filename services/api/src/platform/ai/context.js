// Contexto de IA por request via AsyncLocalStorage.
// Permite que `complete()` (en lo profundo de las tasks) conozca el userId/tenant/locale del request
// sin tener que threadear el contexto por todas las firmas de controller→service→task.
//
// Flujo: middleware `aiContext` abre el store al inicio del request (con locale) → `auth` escribe userId →
// `dailyCap` escribe tenant (company_id, ya lo resuelve) → `complete` lo lee para el ledger de costo e idioma.
const { AsyncLocalStorage } = require('async_hooks');

const storage = new AsyncLocalStorage();

function normalizeAiLocale(locale) {
  const v = String(locale || '').trim().toLowerCase();
  return v === 'en' || v.startsWith('en-') || v.startsWith('en_') ? 'en' : 'es';
}

// Abre un store nuevo para el request y ejecuta el resto de la cadena dentro de él.
function runWithAiContext(fn) {
  const store = { userId: null, tenant: null };
  // Non-enumerable para preservar compatibilidad con aserciones estrictas { userId, tenant }
  Object.defineProperty(store, 'locale', {
    value: 'es',
    writable: true,
    enumerable: false,
    configurable: true,
  });
  return storage.run(store, fn);
}

// Lee el contexto actual (o {} si no hay store — p.ej. tareas fuera de un request HTTP).
function getAiContext() {
  return storage.getStore() || {};
}

function setAiUser(userId) {
  const s = storage.getStore();
  if (s) s.userId = userId;
}

function setAiTenant(tenant) {
  const s = storage.getStore();
  if (s) s.tenant = tenant;
}

function setAiLocale(locale) {
  const s = storage.getStore();
  if (s) s.locale = normalizeAiLocale(locale);
}

module.exports = { runWithAiContext, getAiContext, setAiUser, setAiTenant, setAiLocale, normalizeAiLocale };
