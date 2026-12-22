// Agregador legal de Vacantes Remotas vía APIs públicas y feeds RSS oficiales.
// - Cero scraping no autorizado (whitelist fija de 5 fuentes oficiales).
// - Cero PII saliente (solo se envía keyword de rol/categoría; el perfil queda en ELVIA).
// - Filtrado por idiomas del candidato: Nativo + C2 + C1 por defecto (+ B2 opcional por toggle).
// - Caché en memoria (60 min), timeout estricto (4s por fuente) y Promise.allSettled.

const CACHE_TTL_MS = 60 * 60 * 1000; // 60 minutos
const PROVIDER_TIMEOUT_MS = 4000;

const _cache = new Map();

const LANGUAGE_NAME_TO_CODE = {
  espanol: 'es',
  spanish: 'es',
  castellano: 'es',
  ingles: 'en',
  english: 'en',
  portugues: 'pt',
  portuguese: 'pt',
  frances: 'fr',
  french: 'fr',
  aleman: 'de',
  german: 'de',
  italiano: 'it',
  italian: 'it',
};

const CODE_TO_LABEL = {
  es: 'Español',
  en: 'Inglés',
  pt: 'Portugués',
  fr: 'Francés',
  de: 'Alemán',
  it: 'Italiano',
};

const ADVANCED_LEVELS = new Set(['nativo', 'native', 'c2', 'c1']);
const B2_LEVELS = new Set(['b2']);

function normalizeText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function mapLanguageNameToCode(name) {
  const norm = normalizeText(name);
  if (LANGUAGE_NAME_TO_CODE[norm]) return LANGUAGE_NAME_TO_CODE[norm];
  for (const [k, code] of Object.entries(LANGUAGE_NAME_TO_CODE)) {
    if (norm.startsWith(k)) return code;
  }
  return null;
}

/**
 * Extrae los idiomas elegibles desde job_search_profile.perfil.idiomas (y fallback perfil.idiomas).
 * Regla aprobada: Nativo + C2 + C1 por defecto; si includeB2=true, incluye también B2.
 */
function resolveCandidateLanguages(rawIdiomas = [], { includeB2 = false } = {}) {
  const list = Array.isArray(rawIdiomas) ? rawIdiomas : [];
  const eligibleMap = new Map();
  const b2Map = new Map();

  for (const item of list) {
    if (!item) continue;
    const rawName = typeof item === 'string' ? item : (item.idioma || item.language || item.nombre || '');
    const rawLevel = typeof item === 'string' ? 'Nativo' : (item.nivel || item.level || '');
    const code = mapLanguageNameToCode(rawName);
    if (!code) continue;
    const levelNorm = normalizeText(rawLevel);
    if (ADVANCED_LEVELS.has(levelNorm)) {
      if (!eligibleMap.has(code)) {
        eligibleMap.set(code, { code, label: CODE_TO_LABEL[code] || rawName, level: rawLevel || 'Nativo' });
      }
    } else if (B2_LEVELS.has(levelNorm)) {
      if (!eligibleMap.has(code) && !b2Map.has(code)) {
        b2Map.set(code, { code, label: CODE_TO_LABEL[code] || rawName, level: 'B2' });
      }
    }
  }

  // Fallback seguro: si el usuario aún no registró idiomas, asumir Español (Nativo)
  if (eligibleMap.size === 0) {
    eligibleMap.set('es', { code: 'es', label: 'Español', level: 'Nativo', assumed: true });
  }

  const activeCodes = new Set(eligibleMap.keys());
  if (includeB2) {
    for (const code of b2Map.keys()) activeCodes.add(code);
  }

  return {
    eligibleLanguages: Array.from(eligibleMap.values()),
    b2Languages: Array.from(b2Map.values()),
    activeCodes: Array.from(activeCodes),
  };
}

// Clasificador determinístico de idioma (rápido, sin dependencias ESM problemáticas en Jest)
const STOPWORDS = {
  es: ['para', 'con', 'experiencia', 'trabajo', 'equipo', 'remoto', 'empresa', 'requisitos', 'buscamos', 'gestion', 'desarrollo', 'anos', 'puesto', 'salario', 'conocimientos', 'habilidades'],
  en: ['with', 'experience', 'team', 'remote', 'company', 'requirements', 'looking', 'skills', 'years', 'work', 'role', 'salary', 'responsibilities', 'benefits', 'strong', 'engineering'],
  pt: ['para', 'com', 'experiencia', 'equipe', 'remoto', 'empresa', 'requisitos', 'vaga', 'conhecimentos', 'habilidades', 'trabalho', 'desenvolvimento', 'anos', 'atuacao', 'beneficios'],
  fr: ['avec', 'experience', 'equipe', 'entreprise', 'poste', 'competences', 'mission', 'profil', 'recherche', 'teletravail', 'developpement', 'ans', 'gestion', 'candidat'],
  de: ['mit', 'erfahrung', 'team', 'unternehmen', 'stelle', 'aufgaben', 'profil', 'kenntnisse', 'arbeit', 'entwicklung', 'jahre', 'suchen', 'remote', 'vorteile'],
  it: ['con', 'esperienza', 'azienda', 'lavoro', 'competenze', 'requisiti', 'ruolo', 'sviluppo', 'anni', 'gestione', 'cerchiamo', 'offerta', 'remoto'],
};

function detectJobLanguage(title = '', description = '', location = '') {
  const combined = normalizeText(`${title} ${description} ${location}`);
  const tokens = combined.split(/[^a-z]+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return 'en';

  const scores = { es: 0, en: 0, pt: 0, fr: 0, de: 0, it: 0 };
  for (const tok of tokens) {
    for (const [lang, words] of Object.entries(STOPWORDS)) {
      if (words.includes(tok)) scores[lang] += 1;
    }
  }

  // Señales de acentos/diacríticos en texto original para desempatar ES/PT/FR/DE
  const raw = `${title} ${description}`;
  if (/[ñ¿¡]/i.test(raw)) scores.es += 3;
  if (/[ãõç]/i.test(raw)) scores.pt += 3;
  if (/[ßäöü]/i.test(raw)) scores.de += 3;

  let best = 'en';
  let bestScore = -1;
  for (const [lang, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      best = lang;
    }
  }
  return bestScore > 0 ? best : 'en';
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

function stripHtml(html) {
  // Decodificar dos veces por feeds RSS doblemente escapados (ej. WeWorkRemotely) ANTES de quitar etiquetas
  const decoded = decodeHtmlEntities(decodeHtmlEntities(html));
  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateClean(text, maxLen = 280) {
  const clean = String(text || '').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[,;:\-–—]+$/, '').trim()}…`;
}

function isSafeHttpsUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''));
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

function isLatamFriendly(location = '') {
  const loc = normalizeText(location);
  if (!loc) return true;
  return /worldwide|anywhere|global|latam|latin america|americas|mexico|colombia|chile|peru|argentina|spain|espana|remote|international/.test(loc);
}

async function fetchWithTimeout(fetchImpl, url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    return await fetchImpl(url, {
      ...opts,
      signal: controller.signal,
      headers: {
        'User-Agent': 'ELVIA-CareerPlatform/1.0 (+https://www.elvia.lat)',
        Accept: 'application/json, application/xml, text/xml;q=0.9',
        ...(opts.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

// ── Proveedores públicos legítimos (whitelist fija, cero PII saliente) ────────

async function fetchRemotive(query, fetchImpl) {
  const q = encodeURIComponent(String(query || '').trim().slice(0, 60));
  const url = q
    ? `https://remotive.com/api/remote-jobs?search=${q}&limit=20`
    : 'https://remotive.com/api/remote-jobs?limit=20';
  const res = await fetchWithTimeout(fetchImpl, url);
  if (!res.ok) throw new Error(`Remotive HTTP ${res.status}`);
  const data = await res.json();
  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
  return jobs.slice(0, 20).map((j) => {
    const snippet = truncateClean(stripHtml(j.description), 280);
    return {
      id: `remotive-${j.id}`,
      title: String(j.title || '').trim(),
      company: String(j.company_name || 'Empresa Remota').trim(),
      location: String(j.candidate_required_location || 'Worldwide').trim(),
      salary: j.salary ? String(j.salary).trim() : null,
      url: isSafeHttpsUrl(j.url) ? j.url : 'https://remotive.com/',
      source: 'Remotive',
      sourceUrl: 'https://remotive.com/',
      publishedAt: j.publication_date || null,
      tags: Array.isArray(j.tags) ? j.tags.slice(0, 5) : [],
      snippet,
      language: detectJobLanguage(j.title, snippet, j.candidate_required_location),
      latamFriendly: isLatamFriendly(j.candidate_required_location),
    };
  });
}

async function fetchHimalayas(query, fetchImpl) {
  const url = 'https://himalayas.app/jobs/api?limit=25';
  const res = await fetchWithTimeout(fetchImpl, url);
  if (!res.ok) throw new Error(`Himalayas HTTP ${res.status}`);
  const data = await res.json();
  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
  const qNorm = normalizeText(query);
  return jobs
    .filter((j) => !qNorm || normalizeText(`${j.title} ${j.excerpt || ''} ${(j.categories || []).join(' ')}`).includes(qNorm))
    .slice(0, 20)
    .map((j, idx) => {
      const location = Array.isArray(j.locationRestrictions) && j.locationRestrictions.length
        ? j.locationRestrictions.join(', ')
        : 'Worldwide';
      const snippet = truncateClean(stripHtml(j.excerpt || j.description || ''), 280);
      const jobUrl = j.applicationLink || j.guid || '';
      return {
        id: `himalayas-${j.guid || idx}`,
        title: String(j.title || '').trim(),
        company: String(j.companyName || 'Empresa Remota').trim(),
        location,
        salary: (j.minSalary || j.maxSalary) ? `${j.currency || 'USD'} ${j.minSalary || ''}-${j.maxSalary || ''}` : null,
        url: isSafeHttpsUrl(jobUrl) ? jobUrl : 'https://himalayas.app/jobs',
        source: 'Himalayas',
        sourceUrl: 'https://himalayas.app/',
        publishedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : null,
        tags: Array.isArray(j.categories) ? j.categories.slice(0, 5) : [],
        snippet,
        language: detectJobLanguage(j.title, snippet, location),
        latamFriendly: isLatamFriendly(location),
      };
    });
}

async function fetchJobicy(query, fetchImpl) {
  const q = encodeURIComponent(String(query || '').trim().slice(0, 60));
  const url = q
    ? `https://jobicy.com/api/v2/remote-jobs?count=20&tag=${q}`
    : 'https://jobicy.com/api/v2/remote-jobs?count=20';
  const res = await fetchWithTimeout(fetchImpl, url);
  if (!res.ok) throw new Error(`Jobicy HTTP ${res.status}`);
  const data = await res.json();
  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
  return jobs.slice(0, 20).map((j) => {
    const location = String(j.jobGeo || 'Worldwide').trim();
    const snippet = truncateClean(stripHtml(j.jobExcerpt || j.jobDescription || ''), 280);
    return {
      id: `jobicy-${j.id}`,
      title: String(j.jobTitle || '').trim(),
      company: String(j.companyName || 'Empresa Remota').trim(),
      location,
      salary: j.annualSalaryMin ? `${j.salaryCurrency || 'USD'} ${j.annualSalaryMin}-${j.annualSalaryMax || ''}` : null,
      url: isSafeHttpsUrl(j.url) ? j.url : 'https://jobicy.com/',
      source: 'Jobicy',
      sourceUrl: 'https://jobicy.com/',
      publishedAt: j.pubDate || null,
      tags: Array.isArray(j.jobIndustry) ? j.jobIndustry.slice(0, 4) : [],
      snippet,
      language: detectJobLanguage(j.jobTitle, snippet, location),
      latamFriendly: isLatamFriendly(location),
    };
  });
}

async function fetchRemoteOk(query, fetchImpl) {
  const url = 'https://remoteok.com/api';
  const res = await fetchWithTimeout(fetchImpl, url);
  if (!res.ok) throw new Error(`RemoteOK HTTP ${res.status}`);
  const data = await res.json();
  const rawList = Array.isArray(data) ? data.filter((item) => item && item.position && item.company) : [];
  const qNorm = normalizeText(query);
  return rawList
    .filter((j) => !qNorm || normalizeText(`${j.position} ${j.company} ${(j.tags || []).join(' ')}`).includes(qNorm))
    .slice(0, 20)
    .map((j) => {
      const location = String(j.location || 'Worldwide').trim();
      const snippet = truncateClean(stripHtml(j.description || ''), 280);
      return {
        id: `remoteok-${j.id}`,
        title: String(j.position || '').trim(),
        company: String(j.company || 'Empresa Remota').trim(),
        location,
        salary: (j.salary_min || j.salary_max) ? `USD ${j.salary_min || ''}-${j.salary_max || ''}` : null,
        url: isSafeHttpsUrl(j.url) ? j.url : 'https://remoteok.com/',
        source: 'RemoteOK',
        sourceUrl: 'https://remoteok.com/',
        publishedAt: j.date || null,
        tags: Array.isArray(j.tags) ? j.tags.slice(0, 5) : [],
        snippet,
        language: detectJobLanguage(j.position, snippet, location),
        latamFriendly: isLatamFriendly(location),
      };
    });
}

function parseRssTag(block, tag) {
  const re = new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? m[1].trim() : '';
}

async function fetchWeWorkRemotely(query, fetchImpl) {
  const url = 'https://weworkremotely.com/remote-jobs.rss';
  const res = await fetchWithTimeout(fetchImpl, url);
  if (!res.ok) throw new Error(`WWR HTTP ${res.status}`);
  const xml = await res.text();
  const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  const qNorm = normalizeText(query);
  const parsed = [];

  for (let i = 0; i < items.length && parsed.length < 20; i++) {
    const rawTitle = stripHtml(parseRssTag(items[i], 'title'));
    const [companyPart, ...titleParts] = rawTitle.split(':');
    const company = titleParts.length ? companyPart.trim() : 'WeWorkRemotely';
    const title = titleParts.length ? titleParts.join(':').trim() : rawTitle;
    const region = stripHtml(parseRssTag(items[i], 'region')) || 'Worldwide';
    const description = truncateClean(stripHtml(parseRssTag(items[i], 'description')), 280);
    const link = parseRssTag(items[i], 'link');
    const pubDate = parseRssTag(items[i], 'pubDate') || null;

    if (qNorm && !normalizeText(`${title} ${company} ${description}`).includes(qNorm)) continue;

    parsed.push({
      id: `wwr-${i}-${normalizeText(title).slice(0, 20)}`,
      title,
      company,
      location: region,
      salary: null,
      url: isSafeHttpsUrl(link) ? link : 'https://weworkremotely.com/',
      source: 'WeWorkRemotely',
      sourceUrl: 'https://weworkremotely.com/',
      publishedAt: pubDate,
      tags: ['Remote'],
      snippet: description,
      language: detectJobLanguage(title, description, region),
      latamFriendly: isLatamFriendly(region),
    });
  }
  return parsed;
}

const PROVIDERS = [
  { name: 'Remotive', fn: fetchRemotive },
  { name: 'Himalayas', fn: fetchHimalayas },
  { name: 'Jobicy', fn: fetchJobicy },
  { name: 'RemoteOK', fn: fetchRemoteOk },
  { name: 'WeWorkRemotely', fn: fetchWeWorkRemotely },
];

const TYPO_MAP = {
  suply: 'supply',
  suplly: 'supply',
  supplay: 'supply',
  chian: 'chain',
  chayn: 'chain',
  logisitca: 'logistica',
  logistca: 'logistica',
  logstica: 'logistica',
  mananger: 'manager',
  manger: 'manager',
  gernte: 'gerente',
  desarollador: 'desarrollador',
  finazas: 'finanzas',
  compas: 'compras',
  reclutamieto: 'reclutamiento',
  operaciones: 'operations',
};

const ES_EN_TOKEN_SYNONYMS = {
  logistica: ['logistics', 'supply', 'chain', 'warehouse', 'distribution', 'procurement'],
  logístico: ['logistics', 'supply', 'chain'],
  cadena: ['supply', 'chain'],
  suministro: ['supply', 'chain', 'procurement', 'sourcing'],
  compras: ['procurement', 'purchasing', 'sourcing', 'buyer'],
  operaciones: ['operations', 'supply', 'logistics', 'coo'],
  finanzas: ['finance', 'financial', 'cfo', 'accounting', 'fp&a'],
  comercial: ['sales', 'commercial', 'business', 'revenue', 'account'],
  ventas: ['sales', 'revenue', 'account', 'business'],
  marketing: ['marketing', 'growth', 'brand', 'content'],
  rrhh: ['hr', 'human', 'resources', 'people', 'talent'],
  recursos: ['hr', 'human', 'resources', 'people', 'talent'],
  humanos: ['hr', 'human', 'resources', 'people', 'talent'],
  proyectos: ['project', 'program', 'pmo', 'delivery'],
  proyecto: ['project', 'program', 'pmo'],
  producto: ['product', 'produto'],
  product: ['product', 'producto', 'produto'],
  gerente: ['manager', 'head', 'lead', 'director'],
  director: ['director', 'head', 'vp'],
  lider: ['lead', 'head', 'manager'],
  supply: ['supply', 'logistics', 'procurement', 'operations', 'sourcing'],
  chain: ['chain', 'supply', 'logistics', 'procurement'],
};

const QUERY_STOPWORDS = new Set(['de', 'del', 'la', 'el', 'en', 'y', 'o', 'a', 'para', 'con', 'of', 'the', 'and', 'in', 'for']);

function normalizeSearchQuery(raw) {
  const norm = normalizeText(raw);
  if (!norm) return '';
  return norm
    .split(/\s+/)
    .map((tok) => TYPO_MAP[tok] || tok)
    .join(' ');
}

function buildRelevanceTokens(cleanQuery) {
  const rawTokens = normalizeSearchQuery(cleanQuery)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !QUERY_STOPWORDS.has(t));
  const groups = [];
  for (const tok of rawTokens) {
    const syns = ES_EN_TOKEN_SYNONYMS[tok];
    if (syns) groups.push([tok, ...syns]);
    else groups.push([tok]);
  }
  return groups;
}

function matchesQueryRelevance(job, tokenGroups) {
  if (!tokenGroups || tokenGroups.length === 0) return true;
  const hay = normalizeText(`${job.title || ''} ${(job.tags || []).join(' ')} ${job.snippet || ''}`);
  // Para consultas específicas (ej. "supply chain"), exigir coincidencia en al menos un grupo principal
  // o que el título coincida directamente con alguna palabra clave significativa.
  const titleHay = normalizeText(`${job.title || ''} ${(job.tags || []).join(' ')}`);
  const genericRoles = new Set(['manager', 'director', 'head', 'lead', 'gerente', 'lider', 'senior', 'sr', 'jr', 'specialist']);
  const specificGroups = tokenGroups.filter((g) => !genericRoles.has(g[0]));
  const activeGroups = specificGroups.length > 0 ? specificGroups : tokenGroups;
  return activeGroups.some((syns) => syns.some((s) => titleHay.includes(s) || (s.length >= 5 && hay.includes(s))));
}

async function fetchRemoteJobs({
  query = '',
  candidateIdiomas = [],
  includeB2 = false,
  languageFilter = 'all',
  latamOnly = false,
  fetchImpl = global.fetch,
  bypassCache = false,
} = {}) {
  const { eligibleLanguages, b2Languages, activeCodes } = resolveCandidateLanguages(candidateIdiomas, { includeB2 });

  const cleanQuery = normalizeSearchQuery(String(query || '').trim().slice(0, 80));
  const tokenGroups = buildRelevanceTokens(cleanQuery);
  const cacheKey = `q:${normalizeText(cleanQuery)}`;
  const now = Date.now();
  let allJobs;
  let activeSources = [];

  const cached = !bypassCache ? _cache.get(cacheKey) : null;
  if (cached && cached.expiresAt > now) {
    allJobs = cached.jobs;
    activeSources = cached.sources;
  } else {
    const settled = await Promise.allSettled(PROVIDERS.map((p) => p.fn(cleanQuery, fetchImpl)));
    const dedup = new Map();
    settled.forEach((result, idx) => {
      if (result.status === 'fulfilled' && Array.isArray(result.value)) {
        activeSources.push(PROVIDERS[idx].name);
        for (const job of result.value) {
          if (!job.title) continue;
          const key = `${normalizeText(job.title)}|${normalizeText(job.company)}`;
          if (!dedup.has(key)) dedup.set(key, job);
        }
      }
    });
    allJobs = Array.from(dedup.values());
    if (!bypassCache && allJobs.length > 0) {
      _cache.set(cacheKey, { jobs: allJobs, sources: activeSources, expiresAt: now + CACHE_TTL_MS });
    }
  }

  const allowedSet = new Set(activeCodes);
  const filtered = allJobs
    .filter((job) => {
      if (!allowedSet.has(job.language)) return false;
      if (languageFilter && languageFilter !== 'all' && job.language !== languageFilter) return false;
      if (latamOnly && !job.latamFriendly) return false;
      if (tokenGroups.length > 0 && !matchesQueryRelevance(job, tokenGroups)) return false;
      return true;
    })
    // Priorizar LATAM/Worldwide y luego más recientes
    .sort((a, b) => {
      if (a.latamFriendly !== b.latamFriendly) return a.latamFriendly ? -1 : 1;
      return String(b.publishedAt || '').localeCompare(String(a.publishedAt || ''));
    })
    .slice(0, 40);

  return {
    jobs: filtered,
    total: filtered.length,
    eligibleLanguages,
    b2Languages,
    activeLanguageCodes: activeCodes,
    includeB2: Boolean(includeB2),
    sources: activeSources,
  };
}

function clearRemoteJobsCache() {
  _cache.clear();
}

module.exports = {
  resolveCandidateLanguages,
  detectJobLanguage,
  stripHtml,
  truncateClean,
  normalizeSearchQuery,
  matchesQueryRelevance,
  buildRelevanceTokens,
  fetchRemoteJobs,
  clearRemoteJobsCache,
};
