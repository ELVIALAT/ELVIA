// Primitiva central del router de IA: resuelve provider+model por política, ejecuta y registra costo.
// Devuelve el TEXTO crudo del modelo — el parseo/retry/fallback vive en cada task (fiel al original).
const { TASKS, MODELS, resolve } = require('./policy');
const { resolveRuntimeRoute } = require('./routingConfig');
const { recordCost } = require('./cost/ledger');
const { getAiContext, normalizeAiLocale } = require('./context');
const {
  appendNeutralSpanishSystem,
  appendNeutralEnglishSystem,
  sanitizeVoseo,
} = require('./shared/spanishNeutral');

const PROVIDERS = {
  claude: require('./providers/claude'),
  gemini: require('./providers/gemini'),
  deepseek: require('./providers/deepseek'),
};

// Tareas puramente de extracción/normalización de datos crudos que deben preservar el idioma fuente salvo petición explícita.
const EXTRACTION_ONLY_TASKS = new Set([
  TASKS.CV_EXTRACT_PROFILE,
  TASKS.LINKEDIN_EXTRAER,
  TASKS.JOBS_CLEAN,
  TASKS.JOBS_FILTER,
]);

async function complete({ task, system, messages, maxTokens, temperature, cacheSystem, tenant, neutralSpanish, locale: explicitLocale }) {
  const aiCtx = getAiContext();
  const effectiveTenant = tenant || aiCtx.tenant || null;
  let { provider, model, neutralSpanish: policyNeutral } = await resolveRuntimeRoute(task, { tenantId: effectiveTenant });
  let impl = PROVIDERS[provider];
  if (!impl) throw new Error(`[ai] provider desconocido: ${provider}`);

  const locale = normalizeAiLocale(explicitLocale || aiCtx.locale || 'es');
  const isExtractionOnly = EXTRACTION_ONLY_TASKS.has(task);
  const applyEnglish = locale === 'en' && (!isExtractionOnly || Boolean(explicitLocale));
  const applyNeutral = locale === 'es' && Boolean(neutralSpanish ?? policyNeutral);

  const t0 = Date.now();
  let effectiveSystem = system;
  if (applyEnglish) {
    effectiveSystem = appendNeutralEnglishSystem(system);
  } else if (applyNeutral) {
    effectiveSystem = appendNeutralSpanishSystem(system);
  }

  let result;
  try {
    result = await impl.call({ model, system: effectiveSystem, messages, maxTokens, temperature, cacheSystem });
  } catch (err) {
    // Respaldo automático: si Gemini falla en runtime, cae sin fricción a Claude Haiku.
    if (provider === 'gemini' && PROVIDERS.claude && PROVIDERS.claude.isReady()) {
      console.warn(`[ai] failover gemini -> claude para ${task}:`, err?.message || 'ERR');
      provider = 'claude';
      model = MODELS.haiku;
      impl = PROVIDERS.claude;
      result = await impl.call({ model, system: effectiveSystem, messages, maxTokens, temperature, cacheSystem });
    } else {
      throw err;
    }
  }
  const { text, usage } = result;

  // Atribución de costo: tenant explícito gana; si no, el del request (AsyncLocalStorage).
  recordCost({ tenant: effectiveTenant, userId: aiCtx.userId || null, task, provider, model, usage });

  if (process.env.AI_LOG_TIMING === '1') {
    console.log(`[ai] ${task} via ${provider}/${model} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  return applyNeutral ? sanitizeVoseo(text) : text;
}

// ¿El provider que atendería esta task está configurado (API key presente)?
// Para consumidores que gatean su control de flujo por disponibilidad de IA (ej. jobs.service).
function isReady(task) {
  const { provider } = resolve(task);
  const impl = PROVIDERS[provider];
  return !!(impl && impl.isReady && impl.isReady());
}

module.exports = { complete, isReady };
