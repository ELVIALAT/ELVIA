// jobs.providers — integraciones de búsqueda de vacantes externas.
// Cada provider degrada con gracia (devuelve [] si falta su API key o falla).
// No tocan PII del usuario.

const {
  isProviderCircuitOpen,
  recordProviderFailure,
  recordProviderSuccess,
  resetProviderCircuits,
} = require('../monitoring/guardian.service');

const REMOTE_CACHE_TTL_MS = 15 * 60 * 1000;
const REMOTE_CACHE_MAX = 50;
const remoteCache = new Map();

function getCachedRemote(key) {
  const entry = remoteCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    remoteCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCachedRemote(key, data) {
  if (remoteCache.size >= REMOTE_CACHE_MAX) {
    const oldestKey = remoteCache.keys().next().value;
    if (oldestKey) remoteCache.delete(oldestKey);
  }
  remoteCache.set(key, { data, expiresAt: Date.now() + REMOTE_CACHE_TTL_MS });
}

function clearRemoteCache() {
  remoteCache.clear();
}

// Caché LRU/TTL de 12 horas para proveedores de vacantes (ahorra créditos SerpAPI/Adzuna/JSearch).
const PROVIDER_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const PROVIDER_CACHE_MAX = 300;
const providerCache = new Map();
let warnedMissingSerpApi = false;

function cleanEnvKey(raw) {
  return String(raw || '').trim().replace(/^['"]|['"]$/g, '');
}

function normalizeCachePart(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCachedProvider(key) {
  const entry = providerCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    providerCache.delete(key);
    return null;
  }
  // LRU: mover al final para conservar las entradas más usadas.
  providerCache.delete(key);
  providerCache.set(key, entry);
  return entry.data.slice();
}

function setCachedProvider(key, data) {
  // Solo cachear respuestas no vacías para no envenenar caché ante errores transitorios.
  if (!Array.isArray(data) || data.length === 0) return;
  if (providerCache.size >= PROVIDER_CACHE_MAX) {
    const oldestKey = providerCache.keys().next().value;
    if (oldestKey) providerCache.delete(oldestKey);
  }
  providerCache.set(key, { data: data.slice(), expiresAt: Date.now() + PROVIDER_CACHE_TTL_MS });
}

function clearProviderCache() {
  providerCache.clear();
  resetProviderCircuits();
  warnedMissingSerpApi = false;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Mapea texto de ubicación a country code (gl).
function detectarGL(location) {
  if (!location) return 'mx';
  const loc = location.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const map = [
    [['mexico', 'cdmx', 'ciudad de mexico', 'monterrey', 'guadalajara', 'puebla', 'queretaro'], 'mx'],
    [['colombia', 'bogota', 'medellin', 'cali', 'barranquilla'], 'co'],
    [['argentina', 'buenos aires', 'cordoba', 'rosario'], 'ar'],
    [['chile', 'santiago', 'valparaiso'], 'cl'],
    [['peru', 'lima', 'arequipa'], 'pe'],
    [['espana', 'spain', 'madrid', 'barcelona', 'valencia'], 'es'],
    [['ecuador', 'quito', 'guayaquil'], 'ec'],
    [['panama'], 'pa'],
    [['costa rica', 'san jose'], 'cr'],
    [['uruguay', 'montevideo'], 'uy'],
    [['dominicana', 'santo domingo'], 'do'],
    [['united states', 'estados unidos', 'usa', 'miami', 'new york', 'california', 'texas', 'florida', 'houston', 'dallas', 'austin', 'los angeles', 'chicago'], 'us'],
    [['brasil', 'brazil', 'sao paulo', 'rio de janeiro'], 'br'],
  ];
  for (const [keywords, gl] of map) {
    if (keywords.some(k => loc.includes(k))) return gl;
  }
  return 'mx';
}

// Normaliza ubicaciones en español para agregadores globales (Jooble/JSearch) que
// interpretan "Ciudad de México" como "DE" (Delaware State) si lleva " de " o acentos.
function normalizarUbicacionProvider(location) {
  if (!location) return 'Mexico';
  const raw = location.trim();
  const clean = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const cityMap = [
    [/ciudad de mexico|cdmx/, 'Mexico City, Mexico'],
    [/guadalajara/, 'Guadalajara, Mexico'],
    [/monterrey/, 'Monterrey, Mexico'],
    [/queretaro/, 'Queretaro, Mexico'],
    [/puebla/, 'Puebla, Mexico'],
    [/^mexico$/, 'Mexico'],
    [/bogota/, 'Bogota, Colombia'],
    [/medellin/, 'Medellin, Colombia'],
    [/cali\b/, 'Cali, Colombia'],
    [/barranquilla/, 'Barranquilla, Colombia'],
    [/^colombia$/, 'Colombia'],
    [/buenos aires/, 'Buenos Aires, Argentina'],
    [/^argentina$/, 'Argentina'],
    [/santiago/, 'Santiago, Chile'],
    [/^chile$/, 'Chile'],
    [/lima\b/, 'Lima, Peru'],
    [/^peru$/, 'Peru'],
    [/madrid/, 'Madrid, Spain'],
    [/barcelona/, 'Barcelona, Spain'],
    [/^espana$|^spain$/, 'Spain'],
    [/sao paulo/, 'Sao Paulo, Brazil'],
    [/rio de janeiro/, 'Rio de Janeiro, Brazil'],
    [/estados unidos|^usa$/, 'United States'],
  ];
  for (const [re, canonical] of cityMap) {
    if (re.test(clean)) return canonical;
  }
  return raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Limpia prefijos de nivel y traduce sustantivos de área a cargos reales buscables
// (ej. "C-Level Dirección General" → ["Director General", "Country Manager"]).
function expandirConsultasCargo(rawQuery) {
  let q = String(rawQuery || '')
    .replace(/\b(c-?level|senior|jr\.?|sr\.?)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!q) q = String(rawQuery || '').trim();

  const lower = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const variants = new Set();

  if (/direccion general|director general|ceo|country manager|managing director/.test(lower)) {
    variants.add('Director General');
    variants.add('Country Manager');
  } else if (/direccion comercial|director comercial|head of sales|vp comercial/.test(lower)) {
    variants.add('Director Comercial');
    variants.add('Head of Sales');
  } else if (/direccion de recursos humanos|direccion rrhh|director de recursos humanos|chro|head of people/.test(lower)) {
    variants.add('Director de Recursos Humanos');
    variants.add('Head of People');
  } else if (/direccion financiera|director de finanzas|cfo/.test(lower)) {
    variants.add('Director de Finanzas');
    variants.add('CFO');
  } else if (/direccion de operaciones|director de operaciones|coo/.test(lower)) {
    variants.add('Director de Operaciones');
    variants.add('Operations Director');
  } else if (/^direccion de\s+/i.test(q)) {
    variants.add(q.replace(/^direccion de\s+/i, 'Director de '));
    variants.add(q);
  } else if (/^gerencia de\s+/i.test(q)) {
    variants.add(q.replace(/^gerencia de\s+/i, 'Gerente de '));
    variants.add(q);
  } else {
    variants.add(q);
  }

  return [...variants].slice(0, 2);
}

// Traducción determinística ($0) de términos comunes ES -> EN para bolsas remotas globales.
function traducirCargoRemotoEN(rawQuery) {
  const clean = String(rawQuery || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(c-?level|senior|jr\.?|sr\.?|remoto|remote)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return String(rawQuery || '').trim();

  const glossary = [
    [/direccion general|director general|country manager/, 'Country Manager Executive'],
    [/direccion comercial|director comercial|ventas|comercial/, 'Sales Manager Head of Sales'],
    [/finanzas|financiero|contabilidad|cfo/, 'Finance Manager'],
    [/recursos humanos|rrhh|talento humano|gente/, 'Human Resources People'],
    [/operaciones|logistica|supply chain|coo/, 'Operations Manager'],
    [/marketing|mercadotecnia|growth/, 'Marketing Manager Growth'],
    [/proyectos?|project manager|pmo/, 'Project Manager'],
    [/producto|product manager/, 'Product Manager'],
    [/desarrollador|programador|ingeniero de software|software|frontend|backend|fullstack/, 'Software Engineer'],
    [/analista de datos|ciencia de datos|data/, 'Data Analyst'],
    [/diseno|ux|ui/, 'Product Designer UX'],
    [/atencion al cliente|soporte|customer success/, 'Customer Support Success'],
    [/gerente/, 'Manager'],
    [/director/, 'Director'],
  ];

  for (const [re, translated] of glossary) {
    if (re.test(clean)) return translated;
  }

  return clean
    .replace(/\b(de|del|en|para|por|y|la|el|los|las)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || clean;
}

function stripHtml(raw) {
  return String(raw || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesRemoteQuery(fields, queryText) {
  const haystack = fields
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const normalizedQuery = String(queryText || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (!normalizedQuery) return true;
  if (haystack.includes(normalizedQuery)) return true;

  const stop = new Set(['the', 'and', 'for', 'with', 'remote', 'remoto', 'head', 'of', 'in', 'de', 'del', 'la', 'el', 'y']);
  const tokens = normalizedQuery
    .split(/[^a-z0-9+.#]+/)
    .filter((tok) => tok.length >= 2 && !stop.has(tok));

  if (tokens.length === 0) return true;
  return tokens.some((tok) => haystack.includes(tok));
}

// Detecta resultados exclusivamente de USA; permite ofertas globales / LATAM / Americas.
const ES_USA_REGEX = /\b(united states|u\.s\.a?|usa|u\.s\b|\w+\s+state\b|alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington,?\s*d\.?\s*c\.?|washington|west virginia|wisconsin|wyoming|chicago|los angeles|san francisco|houston|dallas|austin|seattle|boston|denver|atlanta|phoenix|san diego|miami)\b/i;
const ALLOWS_LATAM_OR_GLOBAL_REGEX = /\b(worldwide|anywhere|global|latam|latin america|americas|south america|mexico|colombia|argentina|chile|peru|brazil|spain|espana)\b/i;
const STRICT_US_ONLY_REGEX = /\b(us[\s-]*only|usa[\s-]*only|only[\s-]*in[\s-]*(the[\s-]*)?us)\b/i;

function esResultadoUSA(v) {
  const loc = String(v?.location || '');
  if (!ES_USA_REGEX.test(loc)) return false;
  if (ALLOWS_LATAM_OR_GLOBAL_REGEX.test(loc) && !STRICT_US_ONLY_REGEX.test(loc)) {
    return false;
  }
  return true;
}

async function searchJooble({ title, location, datecreated, employment_type, experience, radius, salary, page }) {
  const apiKey = cleanEnvKey(process.env.JOOBLE_API_KEY);
  if (!apiKey) return [];
  const locNorm = normalizarUbicacionProvider(location);
  const pageNum = parseInt(page) || 1;
  const cacheKey = `jooble|${normalizeCachePart(title)}|${normalizeCachePart(locNorm)}|${datecreated || ''}|${employment_type || ''}|${experience || ''}|${radius || ''}|${salary || ''}|${pageNum}`;
  const cached = getCachedProvider(cacheKey);
  if (cached) return cached;
  if (isProviderCircuitOpen('jooble')) return [];
  try {
    const body = { keywords: title, location: locNorm, resultsOnPage: 15, page: pageNum };
    if (datecreated) body.datecreated = datecreated;
    if (employment_type) body.employment_type = employment_type;
    if (experience) body.experience = experience;
    if (radius) body.radius = parseInt(radius);
    if (salary) body.salary = parseInt(salary);
    const res = await fetch(`https://jooble.org/api/${apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!res.ok) {
      recordProviderFailure('jooble', `HTTP ${res.status}`);
      return [];
    }
    const data = await res.json();
    const results = (data.jobs || []).map(j => ({
      id: `jooble-${j.id}`, title: j.title, company: j.company, location: j.location,
      salary: j.salary || null, snippet: j.snippet, link: j.link, updated: j.updated, fuente: 'Jooble',
    }));
    recordProviderSuccess('jooble');
    setCachedProvider(cacheKey, results);
    return results;
  } catch (err) {
    recordProviderFailure('jooble', err?.name || 'fetch_error');
    return [];
  }
}

function normalizarUbicacionGoogleJobs(location) {
  if (!location) return 'Ciudad de México';
  const raw = String(location).split(',')[0].trim();
  const clean = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/^(cdmx|df|d\.f\.)$/.test(clean) || /\bcdmx\b/.test(clean)) return 'Ciudad de México';
  if (/\bedomex\b/.test(clean)) return 'Estado de México';
  if (/\bgdl\b/.test(clean)) return 'Guadalajara';
  if (/\bmty\b/.test(clean)) return 'Monterrey';
  return raw;
}

async function searchGoogleJobs({ title, location, datecreated }) {
  const apiKey = cleanEnvKey(process.env.SERPAPI_KEY);
  if (!apiKey) {
    if (!warnedMissingSerpApi) {
      warnedMissingSerpApi = true;
      console.warn('[jobs:google_jobs] SERPAPI_KEY no configurada');
    }
    return [];
  }
  const gl = detectarGL(location);
  // Normaliza abreviaturas (ej. CDMX → Ciudad de México) para mejorar resultados en Google Jobs.
  const locSimple = normalizarUbicacionGoogleJobs(location);
  const queryConUbicacion = locSimple ? `${title} ${locSimple}` : title;
  const cacheKey = `gjobs|${normalizeCachePart(queryConUbicacion)}|${gl}|${datecreated || ''}`;
  const cached = getCachedProvider(cacheKey);
  if (cached) return cached;
  if (isProviderCircuitOpen('google_jobs')) return [];
  try {
    const params = new URLSearchParams({ engine: 'google_jobs', q: queryConUbicacion, hl: 'es', gl, api_key: apiKey });
    if (datecreated) {
      const chipMap = { '1': 'date_posted:today', '3': 'date_posted:3days', '7': 'date_posted:week', '30': 'date_posted:month' };
      if (chipMap[datecreated]) params.set('chips', chipMap[datecreated]);
    }
    const res = await fetchWithTimeout(`https://serpapi.com/search.json?${params}`, {}, 18000);
    if (!res.ok) {
      console.warn('[jobs:google_jobs] HTTP', res.status);
      recordProviderFailure('google_jobs', `HTTP ${res.status}`);
      return [];
    }
    const data = await res.json();
    if (data?.error) {
      console.warn('[jobs:google_jobs] provider error:', String(data.error).slice(0, 120));
      recordProviderFailure('google_jobs', String(data.error).slice(0, 80));
      return [];
    }
    const results = (data.jobs_results || []).map((j, i) => ({
      id: `serp-${i}-${j.title}`, title: j.title, company: j.company_name, location: j.location,
      salary: j.detected_extensions?.salary_range || null, snippet: j.description?.slice(0, 300) || '',
      link: j.apply_options?.[0]?.link || j.related_links?.[0]?.link || j.share_link || '',
      via: j.apply_options?.[0]?.title || null, updated: j.detected_extensions?.posted_at || null, fuente: 'Google Jobs',
    }));
    recordProviderSuccess('google_jobs');
    setCachedProvider(cacheKey, results);
    return results;
  } catch (err) {
    console.warn('[jobs:google_jobs] error:', err?.name || 'fetch_error');
    recordProviderFailure('google_jobs', err?.name || 'fetch_error');
    return [];
  }
}

const ADZUNA_COUNTRY_MAP = { mx: 'mx', co: 'co', ar: 'ar', cl: 'cl', pe: 'pe', es: 'es', br: 'br', us: 'us' };
async function searchAdzuna({ title, location, datecreated, employment_type }) {
  const appId = cleanEnvKey(process.env.ADZUNA_APP_ID);
  const appKey = cleanEnvKey(process.env.ADZUNA_APP_KEY);
  if (!appId || !appKey) return [];
  const country = ADZUNA_COUNTRY_MAP[detectarGL(location)] || 'mx';
  const where = normalizarUbicacionProvider(location).split(',')[0].trim();
  const cacheKey = `adzuna|${normalizeCachePart(title)}|${normalizeCachePart(where)}|${country}|${datecreated || ''}|${employment_type || ''}`;
  const cached = getCachedProvider(cacheKey);
  if (cached) return cached;
  if (isProviderCircuitOpen('adzuna')) return [];
  try {
    const params = new URLSearchParams({
      app_id: appId,
      app_key: appKey,
      results_per_page: '15',
      what: title,
      'content-type': 'application/json',
    });
    if (where) params.set('where', where);
    if (employment_type) params.set('full_time', employment_type === 'Full-time' ? '1' : '0');
    if (datecreated && ['1', '3', '7', '30'].includes(datecreated)) params.set('max_days_old', datecreated);
    const res = await fetchWithTimeout(
      `https://api.adzuna.com/v1/api/jobs/${country}/search/1?${params}`,
      { headers: { Accept: 'application/json' } },
      8000,
    );
    if (!res.ok) {
      let detail = '';
      try { detail = String(await res.text()).replace(/\s+/g, ' ').slice(0, 120); } catch { /* noop */ }
      console.warn('[jobs:adzuna] HTTP', res.status, detail);
      recordProviderFailure('adzuna', `HTTP ${res.status}`);
      return [];
    }
    const data = await res.json();
    const results = (data.results || []).map((j, i) => ({
      id: `adzuna-${j.id || i}`, title: j.title, company: j.company?.display_name || '', location: j.location?.display_name || '',
      salary: j.salary_min ? `${Math.round(j.salary_min).toLocaleString()} - ${Math.round(j.salary_max || j.salary_min).toLocaleString()}` : null,
      snippet: (j.description || '').slice(0, 300), link: j.redirect_url || '', updated: j.created || null, fuente: 'Adzuna',
    }));
    recordProviderSuccess('adzuna');
    setCachedProvider(cacheKey, results);
    return results;
  } catch (err) {
    console.warn('[jobs:adzuna] error:', err?.name || 'fetch_error');
    recordProviderFailure('adzuna', err?.name || 'fetch_error');
    return [];
  }
}

async function searchJSearch({ title, location, employment_type }) {
  const apiKey = cleanEnvKey(process.env.JSEARCH_API_KEY);
  if (!apiKey) return [];
  const locNorm = normalizarUbicacionProvider(location);
  const cacheKey = `jsearch|${normalizeCachePart(title)}|${normalizeCachePart(locNorm)}|${employment_type || ''}`;
  const cached = getCachedProvider(cacheKey);
  if (cached) return cached;
  try {
    const query = locNorm ? `${title} in ${locNorm}` : title;
    const params = new URLSearchParams({ query, page: '1', num_pages: '1' });
    if (employment_type) {
      const typeMap = { 'Full-time': 'FULLTIME', 'Part-time': 'PARTTIME', 'Contract': 'CONTRACTOR', 'Internship': 'INTERN' };
      if (typeMap[employment_type]) params.set('employment_types', typeMap[employment_type]);
    }
    const res = await fetch(`https://jsearch.p.rapidapi.com/search?${params}`, {
      headers: { 'X-RapidAPI-Key': apiKey, 'X-RapidAPI-Host': 'jsearch.p.rapidapi.com' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const results = (data.data || []).map((j, i) => ({
      id: `jsearch-${j.job_id || i}`, title: j.job_title, company: j.employer_name || '',
      location: [j.job_city, j.job_state, j.job_country].filter(Boolean).join(', '),
      salary: j.job_min_salary ? `${j.job_min_salary.toLocaleString()} - ${(j.job_max_salary || j.job_min_salary).toLocaleString()} ${j.job_salary_currency || ''}`.trim() : null,
      snippet: (j.job_description || '').slice(0, 300), link: j.job_apply_link || j.job_google_link || '',
      updated: j.job_posted_at_datetime_utc || null, fuente: 'LinkedIn',
    }));
    setCachedProvider(cacheKey, results);
    return results;
  } catch { return []; }
}

async function searchRemotive({ title }) {
  const q = String(title || '').trim();
  const cacheKey = `remotive:${q.toLowerCase()}`;
  const cached = getCachedRemote(cacheKey);
  if (cached) return cached;

  try {
    const params = new URLSearchParams({ search: q, limit: '12' });
    const res = await fetchWithTimeout(`https://remotive.com/api/remote-jobs?${params}`);
    if (!res.ok) return [];
    const data = await res.json();
    const mapped = (data.jobs || []).map(j => ({
      id: `remotive-${j.id}`,
      title: j.title,
      company: j.company_name || '',
      location: j.candidate_required_location || 'Remoto',
      salary: j.salary || null,
      snippet: stripHtml(j.description).slice(0, 300),
      link: j.url || '',
      via: 'Remotive',
      updated: j.publication_date || null,
      fuente: 'Remotive',
    }));
    setCachedRemote(cacheKey, mapped);
    return mapped;
  } catch { return []; }
}

async function searchHimalayas({ title }) {
  const q = String(title || '').trim();
  const cacheKey = `himalayas:${q.toLowerCase()}`;
  const cached = getCachedRemote(cacheKey);
  if (cached) return cached;

  try {
    const params = new URLSearchParams({ q, limit: '15' });
    const res = await fetchWithTimeout(`https://himalayas.app/jobs/api/search?${params}`);
    if (!res.ok) return [];
    const data = await res.json();
    const mapped = (data.jobs || []).map((j, i) => {
      const locList = Array.isArray(j.locationRestrictions) && j.locationRestrictions.length > 0
        ? j.locationRestrictions.join(', ')
        : 'Worldwide (Remote)';
      const salary = j.minSalary && j.maxSalary
        ? `${Number(j.minSalary).toLocaleString()} - ${Number(j.maxSalary).toLocaleString()} ${j.currency || 'USD'}`
        : null;
      const updated = typeof j.pubDate === 'number'
        ? new Date(j.pubDate * 1000).toISOString()
        : (j.pubDate || null);
      return {
        id: `himalayas-${j.guid || j.slug || i}`,
        title: j.title || '',
        company: j.companyName || '',
        location: locList,
        salary,
        snippet: stripHtml(j.excerpt || j.description).slice(0, 300),
        link: j.applicationLink || j.guid || 'https://himalayas.app/jobs',
        via: 'Himalayas',
        updated,
        fuente: 'Himalayas',
      };
    });
    setCachedRemote(cacheKey, mapped);
    return mapped;
  } catch { return []; }
}

function mapJobicyGeo(location) {
  const gl = detectarGL(location);
  if (gl === 'mx') return 'mexico';
  if (['co', 'ar', 'cl', 'pe', 'ec', 'pa', 'cr', 'uy', 'do', 'br'].includes(gl)) return 'latam';
  if (gl === 'es') return 'europe';
  if (/us|usa|estados unidos/i.test(location || '')) return 'usa';
  return '';
}

async function searchJobicy({ title, location }) {
  const q = String(title || '').trim();
  const geo = mapJobicyGeo(location);
  const cacheKey = `jobicy:${q.toLowerCase()}:${geo}`;
  const cached = getCachedRemote(cacheKey);
  if (cached) return cached;

  try {
    const params = new URLSearchParams({ count: '20' });
    if (q) params.set('tag', q);
    if (geo) params.set('geo', geo);
    const res = await fetchWithTimeout(`https://jobicy.com/api/v2/remote-jobs?${params}`);
    if (!res.ok) return [];
    const data = await res.json();
    const mapped = (data.jobs || []).map((j, i) => {
      const salary = j.annualSalaryMin && j.annualSalaryMax
        ? `${Number(j.annualSalaryMin).toLocaleString()} - ${Number(j.annualSalaryMax).toLocaleString()} ${j.salaryCurrency || 'USD'}`
        : null;
      return {
        id: `jobicy-${j.id || i}`,
        title: stripHtml(j.jobTitle),
        company: j.companyName || '',
        location: j.jobGeo || 'Remote',
        salary,
        snippet: stripHtml(j.jobExcerpt || j.jobDescription).slice(0, 300),
        link: j.url || '',
        via: 'Jobicy',
        updated: j.pubDate || null,
        fuente: 'Jobicy',
      };
    });
    setCachedRemote(cacheKey, mapped);
    return mapped;
  } catch { return []; }
}

function extractXmlTag(block, tagName) {
  const m = block.match(new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i'));
  return m ? m[1] : '';
}

async function searchWeWorkRemotely({ title }) {
  try {
    let items = getCachedRemote('wwr:rss');
    if (!items) {
      const res = await fetchWithTimeout('https://weworkremotely.com/remote-jobs.rss', {
        headers: { Accept: 'application/rss+xml, application/xml, text/xml' },
      });
      if (!res.ok) return [];
      const xml = await res.text();
      const rawItems = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
      items = rawItems.map((block, idx) => {
        const fullTitle = stripHtml(extractXmlTag(block, 'title'));
        const colonIdx = fullTitle.indexOf(':');
        const company = colonIdx > 0 ? fullTitle.slice(0, colonIdx).trim() : '';
        const roleTitle = colonIdx > 0 ? fullTitle.slice(colonIdx + 1).trim() : fullTitle;
        const link = stripHtml(extractXmlTag(block, 'link')) || stripHtml(extractXmlTag(block, 'guid'));
        const region = stripHtml(extractXmlTag(block, 'region')) || 'Anywhere (Remote)';
        const pubDate = stripHtml(extractXmlTag(block, 'pubDate')) || null;
        const desc = stripHtml(extractXmlTag(block, 'description'));
        return {
          id: `wwr-${idx}-${roleTitle.slice(0, 24)}`,
          title: roleTitle,
          company,
          location: region,
          salary: null,
          snippet: desc.slice(0, 300),
          link,
          via: 'We Work Remotely',
          updated: pubDate,
          fuente: 'We Work Remotely',
        };
      });
      setCachedRemote('wwr:rss', items);
    }

    return items
      .filter((item) => matchesRemoteQuery([item.title, item.company, item.snippet], title))
      .slice(0, 12);
  } catch { return []; }
}

async function searchRemoteOK({ title }) {
  try {
    let jobs = getCachedRemote('remoteok:api');
    if (!jobs) {
      const res = await fetchWithTimeout('https://remoteok.com/api', {
        headers: {
          'User-Agent': 'ELVIA-CareerPlatform/1.0 (+https://elvia.lat)',
          Accept: 'application/json',
        },
      });
      if (!res.ok) return [];
      const raw = await res.json();
      const list = Array.isArray(raw) ? raw : [];
      // El índice 0 de RemoteOK contiene metadatos/términos legales; filtramos elementos sin position.
      jobs = list
        .filter((j) => j && j.position && (j.id || j.slug))
        .map((j) => {
          const tags = Array.isArray(j.tags) ? j.tags.join(' ') : '';
          const salary = j.salary_min && j.salary_max
            ? `${Number(j.salary_min).toLocaleString()} - ${Number(j.salary_max).toLocaleString()} USD`
            : null;
          return {
            id: `remoteok-${j.id || j.slug}`,
            title: j.position,
            company: j.company || '',
            location: j.location || 'Remote Worldwide',
            salary,
            snippet: stripHtml(j.description).slice(0, 300),
            tags,
            link: j.url || j.apply_url || 'https://remoteok.com/',
            via: 'Remote OK',
            updated: j.date || null,
            fuente: 'Remote OK',
          };
        });
      setCachedRemote('remoteok:api', jobs);
    }

    return jobs
      .filter((item) => matchesRemoteQuery([item.title, item.company, item.tags, item.snippet], title))
      .slice(0, 12)
      .map(({ tags: _t, ...rest }) => rest);
  } catch { return []; }
}

async function searchWorkingNomads({ title }) {
  try {
    let jobs = getCachedRemote('workingnomads:api');
    if (!jobs) {
      const res = await fetchWithTimeout('https://www.workingnomads.com/api/exposed_jobs/');
      if (!res.ok) return [];
      const raw = await res.json();
      const list = Array.isArray(raw) ? raw : [];
      jobs = list
        .filter((j) => j && j.title)
        .map((j, i) => ({
          id: `wn-${j.url || i}`,
          title: j.title,
          company: j.company_name || '',
          location: j.location || 'Anywhere (Remote)',
          salary: null,
          snippet: stripHtml(j.description).slice(0, 300),
          tags: j.tags || j.category_name || '',
          link: j.url || 'https://www.workingnomads.com/jobs',
          via: 'Working Nomads',
          updated: j.pub_date || null,
          fuente: 'Working Nomads',
        }));
      setCachedRemote('workingnomads:api', jobs);
    }

    return jobs
      .filter((item) => matchesRemoteQuery([item.title, item.company, item.tags, item.snippet], title))
      .slice(0, 12)
      .map(({ tags: _t, ...rest }) => rest);
  } catch { return []; }
}

module.exports = {
  detectarGL,
  normalizarUbicacionProvider,
  normalizarUbicacionGoogleJobs,
  expandirConsultasCargo,
  traducirCargoRemotoEN,
  matchesRemoteQuery,
  esResultadoUSA,
  cleanEnvKey,
  clearRemoteCache,
  clearProviderCache,
  searchJooble,
  searchGoogleJobs,
  searchAdzuna,
  searchJSearch,
  searchRemotive,
  searchHimalayas,
  searchJobicy,
  searchWeWorkRemotely,
  searchRemoteOK,
  searchWorkingNomads,
};
