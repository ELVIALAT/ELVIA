// jobs.service — lógica de negocio: fetch de vacante (SSRF-safe), búsqueda
// multi-provider con filtro IA, y compatibilidad CV vs vacante (con cache).
const { isAllowedJobUrl } = require('./jobs.ssrf');
const {
  limpiarDescripcionVacante, filtrarVacantesIndices, analizarCompatibilidadVacante,
  isProviderReady, TASKS,
} = require('../../platform/ai');
const providers = require('./jobs.providers');
const repo = require('./jobs.repository');

// Errores de dominio (el controller los mapea a HTTP con su status).
class DomainError extends Error { constructor(message, status, extra = {}) { super(message); this.status = status; Object.assign(this, extra); } }

const generarJobKey = (title, company) =>
  `${(title || '').toLowerCase().trim()}|${(company || '').toLowerCase().trim()}`;

// ── fetch-url: descarga y limpia una página de vacante (anti-SSRF) ──
async function fetchJobUrl(url) {
  if (!url || !isAllowedJobUrl(url)) {
    throw new DomainError('URL inválida o dominio no permitido. Por favor pega la descripción manualmente.', 400);
  }

  const response = await fetch(url, {
    redirect: 'manual', // anti-SSRF: no seguir redirects a IPs internas/metadata
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
    },
  });

  if (response.status >= 300 && response.status < 400) {
    throw new DomainError('La URL redirige a otra página. Por favor pega la descripción manualmente.', 400);
  }
  if (!response.ok) {
    let hostname = '';
    try { hostname = new URL(url).hostname.replace(/^www\./, ''); } catch { /* noop */ }
    if ([401, 403, 429].includes(response.status)) {
      throw new DomainError(`El sitio${hostname ? ` ${hostname}` : ''} bloqueó la lectura automática. Copia y pega la descripción manualmente.`, response.status);
    }
    if (response.status === 404) {
      throw new DomainError(`La vacante ya no está disponible${hostname ? ` en ${hostname}` : ''} (404). Pega la descripción manualmente.`, 404);
    }
    throw new DomainError(`No pudimos leer la vacante (Error ${response.status}). Pega la descripción manualmente.`, 400);
  }

  const contentType = response.headers.get('content-type');
  if (!contentType || (!contentType.includes('text/html') && !contentType.includes('text/plain'))) {
    throw new DomainError('La URL no devuelve HTML válido. Pega la descripción manualmente.', 400);
  }
  const contentLength = response.headers.get('content-length');
  if (contentLength && parseInt(contentLength) > 10 * 1024 * 1024) {
    throw new DomainError('La página es demasiado grande. Pega la descripción manualmente.', 413);
  }

  const html = await response.text();
  const texto = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s{2,}/g, '\n').trim();

  const textoRecortado = texto.length > 12000 ? texto.slice(0, 12000) : texto;

  if (!isProviderReady(TASKS.JOBS_CLEAN)) return { text: textoRecortado };
  return { text: await limpiarDescripcionVacante(textoRecortado) };
}

// ── similar: búsqueda multi-provider con dedup, post-filtro geo y filtro IA ──
function dedupe(vacantes) {
  const vistos = new Set();
  return vacantes.filter(v => {
    const key = `${v.title?.toLowerCase().trim()}|${v.company?.toLowerCase().trim()}`;
    if (vistos.has(key)) return false;
    vistos.add(key);
    return true;
  });
}

// Caché LRU/TTL de 12 horas para resultados completos de findSimilar (ahorra SerpAPI + filtro IA).
const SIMILAR_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const SIMILAR_CACHE_MAX = 200;
const similarCache = new Map();

function normPart(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildSimilarCacheKey({
  queryOriginal, location, datecreated, employment_type,
  experience, radius, salary, page, remoteOnly, companies,
}) {
  const companiesKey = (companies || []).map(normPart).filter(Boolean).sort().join(',');
  return [
    normPart(queryOriginal),
    normPart(location),
    datecreated || '',
    employment_type || '',
    experience || '',
    radius || '',
    salary || '',
    parseInt(page) || 1,
    remoteOnly ? '1' : '0',
    companiesKey,
  ].join('|');
}

function getCachedSimilar(key) {
  const entry = similarCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    similarCache.delete(key);
    return null;
  }
  similarCache.delete(key);
  similarCache.set(key, entry);
  return { ...entry.data, fromCache: true };
}

function setCachedSimilar(key, data) {
  if (!data || !Array.isArray(data.vacantes) || data.vacantes.length === 0) return;
  if (similarCache.size >= SIMILAR_CACHE_MAX) {
    const oldestKey = similarCache.keys().next().value;
    if (oldestKey) similarCache.delete(oldestKey);
  }
  similarCache.set(key, { data, expiresAt: Date.now() + SIMILAR_CACHE_TTL_MS });
}

function clearSimilarCache() {
  similarCache.clear();
}

// Cuota diaria silenciosa por usuario para búsquedas NUEVAS (no cacheadas).
// Las búsquedas servidas desde caché 12h son ilimitadas y no descuentan cuota.
const DAILY_SEARCH_CAP = Math.max(1, parseInt(process.env.JOBS_DAILY_SEARCH_CAP || '15', 10) || 15);
const dailySearchCounts = new Map();

function secondsUntilUtcMidnight() {
  const now = new Date();
  const nextMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(60, Math.ceil((nextMidnight - now.getTime()) / 1000));
}

function consumeDailySearchCap(userId) {
  if (!userId) return { allowed: true };
  const today = new Date().toISOString().slice(0, 10);
  if (dailySearchCounts.size > 500) {
    for (const k of dailySearchCounts.keys()) {
      if (!k.endsWith(`|${today}`)) dailySearchCounts.delete(k);
    }
  }
  const key = `${userId}|${today}`;
  const current = dailySearchCounts.get(key) || 0;
  if (current >= DAILY_SEARCH_CAP) {
    return { allowed: false, retryAfter: secondsUntilUtcMidnight(), limit: DAILY_SEARCH_CAP };
  }
  dailySearchCounts.set(key, current + 1);
  return { allowed: true, remaining: DAILY_SEARCH_CAP - (current + 1) };
}

function clearDailySearchCap() {
  dailySearchCounts.clear();
}

async function findSimilar(query) {
  const { keywords, title, location, datecreated, employment_type, experience, radius, salary, page, companies = [], remoteOnly: rawRemoteOnly, userId } = query;
  const queryOriginal = (keywords || title || '').trim();
  if (!queryOriginal) throw new DomainError('Se requiere el cargo o palabras clave', 400);

  const remoteOnly = rawRemoteOnly === true || rawRemoteOnly === 'true';
  const modoEmpresas = companies.length > 0;
  const cacheKey = buildSimilarCacheKey({
    queryOriginal, location, datecreated, employment_type,
    experience, radius, salary, page, remoteOnly, companies,
  });
  const cached = getCachedSimilar(cacheKey);
  if (cached) return cached;

  const cap = consumeDailySearchCap(userId);
  if (!cap.allowed) {
    throw new DomainError(
      'Has alcanzado tu límite diario de búsquedas nuevas para mantener recomendaciones de alta calidad. Puedes revisar tus búsquedas recientes o volver mañana.',
      429,
      { scope: 'jobs_daily_search', retryAfter: cap.retryAfter }
    );
  }

  const gl = providers.detectarGL(location);
  const queries = providers.expandirConsultasCargo(queryOriginal);
  const primaryQuery = queries[0] || queryOriginal;

  if (modoEmpresas) {
    // Ahorro SerpAPI (hasta 80%): 1 sola llamada a Google Jobs compartida con caché 12h;
    // Jooble / Adzuna / JSearch sí consultan cada empresa objetivo.
    const searchPromises = [
      providers.searchGoogleJobs({ title: primaryQuery, location, datecreated }),
      ...companies.flatMap(empresa => [
        providers.searchJooble({ title: `${primaryQuery} ${empresa}`, location, datecreated, employment_type, experience, radius, salary, page }),
        providers.searchAdzuna({ title: `${primaryQuery} ${empresa}`, location, datecreated, employment_type }),
        providers.searchJSearch({ title: `${primaryQuery} ${empresa}`, location, employment_type }),
      ]),
    ];
    const flat = (await Promise.all(searchPromises)).flat();
    let resultados = dedupe(flat);
    if (gl !== 'us') {
      resultados = resultados.filter(v => !providers.esResultadoUSA(v));
    }
    const norm = s => normPart(s);
    const enObjetivo = v => companies.some(e => {
      const target = norm(e);
      if (!target) return false;
      const comp = norm(v.company);
      return comp.includes(target);
    });
    resultados = resultados.filter(enObjetivo);
    if (resultados.length === 0) {
      return { vacantes: [], total: 0, modoEmpresas: true, emptyTargetCompanies: true, remoteMode: remoteOnly };
    }
    if (isProviderReady(TASKS.JOBS_FILTER)) {
      const ubicacionCtx = location || 'LATAM';
      const lista = resultados.map((v, i) => `${i}. ${v.title} | ${v.company || ''} | ${v.location || ''}`).join('\n');
      try {
        const indices = await filtrarVacantesIndices({ queryOriginal, ubicacionCtx, lista });
        if (indices.has(-1)) {
          resultados = [];
        } else if (indices.size > 0) {
          resultados = [...indices].filter((i) => i >= 0 && i < resultados.length).map((i) => resultados[i]);
        }
      } catch (e) {
        console.warn('[jobs.service] filtro IA (modoEmpresas) falló:', e.message);
      }
    }
    if (resultados.length === 0) {
      return { vacantes: [], total: 0, modoEmpresas: true, emptyTargetCompanies: true, remoteMode: remoteOnly };
    }
    const payload = { vacantes: resultados, total: resultados.length, modoEmpresas: true, emptyTargetCompanies: false, remoteMode: remoteOnly };
    setCachedSimilar(cacheKey, payload);
    return payload;
  }

  const esRemoto = remoteOnly || /remot|remote/i.test(location || '') || /remot|remote/i.test(queryOriginal);
  const remoteSearchTitle = (remoteOnly && !/remot/i.test(location || ''))
    ? 'Remote'
    : '';
  const providerLoc = remoteSearchTitle ? `${location || ''} ${remoteSearchTitle}`.trim() : location;

  // Ahorro SerpAPI (50%): 1 sola llamada a Google Jobs con primaryQuery;
  // priorizamos fuentes directas (Google Jobs -> Adzuna -> JSearch -> Jooble) al deduplicar.
  const providerCalls = [
    providers.searchGoogleJobs({ title: remoteSearchTitle ? `${primaryQuery} ${remoteSearchTitle}` : primaryQuery, location, datecreated }),
    ...queries.flatMap((qTitle) => [
      providers.searchAdzuna({ title: qTitle, location, datecreated, employment_type }),
      providers.searchJSearch({ title: qTitle, location: providerLoc, employment_type }),
      providers.searchJooble({ title: remoteSearchTitle ? `${qTitle} ${remoteSearchTitle}` : qTitle, location, datecreated, employment_type, experience, radius, salary, page }),
    ]),
  ];

  if (esRemoto) {
    const remoteTitle = providers.traducirCargoRemotoEN(primaryQuery);
    providerCalls.push(
      providers.searchRemotive({ title: remoteTitle }),
      providers.searchHimalayas({ title: remoteTitle }),
      providers.searchJobicy({ title: remoteTitle, location }),
      providers.searchWeWorkRemotely({ title: remoteTitle }),
      providers.searchRemoteOK({ title: remoteTitle }),
      providers.searchWorkingNomads({ title: remoteTitle }),
    );
  }

  const results = await Promise.all(providerCalls);
  let vacantes = dedupe(results.flat());

  // Bloqueo estricto: si la búsqueda NO es en EE. UU., jamás devolver vacantes exclusivas de EE. UU.
  if (gl !== 'us') {
    vacantes = vacantes.filter(v => !providers.esResultadoUSA(v));
  }
  if (vacantes.length === 0) return { vacantes: [], total: 0, remoteMode: esRemoto };

  if (!isProviderReady(TASKS.JOBS_FILTER)) {
    const payload = { vacantes, total: vacantes.length, sinFiltroIA: true, remoteMode: esRemoto };
    setCachedSimilar(cacheKey, payload);
    return payload;
  }

  // Filtro IA: relevancia real de cargo, seniority y ubicación
  const ubicacionCtx = esRemoto ? `${location || 'LATAM'} (Remoto internacional permitido)` : (location || 'LATAM');
  const lista = vacantes.map((v, i) => `${i}. ${v.title} | ${v.company || ''} | ${v.location || ''}`).join('\n');
  try {
    const indices = await filtrarVacantesIndices({ queryOriginal, ubicacionCtx, lista });
    if (indices.has(-1)) {
      vacantes = [];
    } else if (indices.size > 0) {
      vacantes = [...indices].filter((i) => i >= 0 && i < vacantes.length).map((i) => vacantes[i]);
    }
  } catch (e) {
    console.warn('[jobs.service] filtro IA falló:', e.message);
  }
  const payload = { vacantes, total: vacantes.length, remoteMode: esRemoto };
  setCachedSimilar(cacheKey, payload);
  return payload;
}

const { consumeDailyCap } = require('../../middleware/dailyCap');

// ── compatibility: score CV vs vacante (con cache, Claude por PII) ──
async function checkCompatibility(db, userId, body) {
  const { cvText, jobTitle, jobCompany, jobSnippet, jobLink, jobLocation, jobVia } = body;
  if (cvText.length > 50000) throw new DomainError('El CV es demasiado largo para analizar', 413, { maxChars: 50000 });
  if ((jobSnippet || '').length > 10000) throw new DomainError('La descripción de la vacante es demasiado larga', 413, { maxChars: 10000 });

  const jobKey = generarJobKey(jobTitle, jobCompany);

  const cached = await repo.getCachedCheck(db, jobKey);
  if (cached) return { score: cached.score, motivos: cached.motivos, fromCache: true };

  if (!isProviderReady(TASKS.JOBS_COMPAT)) throw new DomainError('Servicio de análisis no disponible temporalmente', 503);

  // Descontar cuota diaria únicamente en cache miss (cuando realmente se invoca a Claude)
  const cap = await consumeDailyCap(userId);
  if (!cap.allowed) {
    throw new DomainError(cap.error, 429, { scope: cap.scope, retryAfter: cap.retryAfter });
  }

  const { score, motivos } = await analizarCompatibilidadVacante({ cvText, jobTitle, jobSnippet });

  const jobData = { title: jobTitle, company: jobCompany || '', location: jobLocation || '', link: jobLink || '', via: jobVia || '', snippet: jobSnippet || '' };
  await repo.saveCheck(db, userId, { jobKey, score, motivos, jobData });

  return { score, motivos, fromCache: false };
}

module.exports = { fetchJobUrl, findSimilar, checkCompatibility, generarJobKey, clearSimilarCache, clearDailySearchCap, DAILY_SEARCH_CAP, DomainError };
