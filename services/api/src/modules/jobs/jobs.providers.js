// jobs.providers — integraciones de búsqueda de vacantes externas.
// Cada provider degrada con gracia (devuelve [] si falta su API key o falla).
// No tocan PII del usuario.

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

// Detecta resultados claramente de USA (incluye los 50 estados y sufijo "State" como "Delaware State").
const ES_USA_REGEX = /\b(united states|u\.s\.a?|usa|u\.s\b|\w+\s+state\b|alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington,?\s*d\.?\s*c\.?|washington|west virginia|wisconsin|wyoming|chicago|los angeles|san francisco|houston|dallas|austin|seattle|boston|denver|atlanta|phoenix|san diego|miami)\b/i;
const esResultadoUSA = (v) => ES_USA_REGEX.test(v.location || '');

async function searchJooble({ title, location, datecreated, employment_type, experience, radius, salary, page }) {
  const apiKey = process.env.JOOBLE_API_KEY;
  if (!apiKey) return [];
  try {
    const locNorm = normalizarUbicacionProvider(location);
    const body = { keywords: title, location: locNorm, resultsOnPage: 15, page: parseInt(page) || 1 };
    if (datecreated) body.datecreated = datecreated;
    if (employment_type) body.employment_type = employment_type;
    if (experience) body.experience = experience;
    if (radius) body.radius = parseInt(radius);
    if (salary) body.salary = parseInt(salary);
    const res = await fetch(`https://jooble.org/api/${apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.jobs || []).map(j => ({
      id: `jooble-${j.id}`, title: j.title, company: j.company, location: j.location,
      salary: j.salary || null, snippet: j.snippet, link: j.link, updated: j.updated, fuente: 'Jooble',
    }));
  } catch { return []; }
}

async function searchGoogleJobs({ title, location, datecreated }) {
  const apiKey = process.env.SERPAPI_KEY;
  if (!apiKey) return [];
  try {
    const gl = detectarGL(location);
    // Nota crítica SerpAPI: pasar `location` con acentos ("Ciudad de México, México") hace que
    // Google Jobs devuelva 0 resultados. Incluir la ubicación limpia en `q` + `gl` funciona al 100%.
    const locSimple = (location || '').split(',')[0].trim();
    const queryConUbicacion = locSimple ? `${title} ${locSimple}` : title;
    const params = new URLSearchParams({ engine: 'google_jobs', q: queryConUbicacion, hl: 'es', gl, api_key: apiKey });
    if (datecreated) {
      const chipMap = { '1': 'date_posted:today', '3': 'date_posted:3days', '7': 'date_posted:week', '30': 'date_posted:month' };
      if (chipMap[datecreated]) params.set('chips', chipMap[datecreated]);
    }
    const res = await fetch(`https://serpapi.com/search.json?${params}`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.jobs_results || []).map((j, i) => ({
      id: `serp-${i}-${j.title}`, title: j.title, company: j.company_name, location: j.location,
      salary: j.detected_extensions?.salary_range || null, snippet: j.description?.slice(0, 300) || '',
      link: j.apply_options?.[0]?.link || j.related_links?.[0]?.link || j.share_link || '',
      via: j.apply_options?.[0]?.title || null, updated: j.detected_extensions?.posted_at || null, fuente: 'Google Jobs',
    }));
  } catch { return []; }
}

const ADZUNA_COUNTRY_MAP = { mx: 'mx', co: 'co', ar: 'ar', cl: 'cl', pe: 'pe', es: 'es', br: 'br', us: 'us' };
async function searchAdzuna({ title, location, datecreated, employment_type }) {
  const appId = process.env.ADZUNA_APP_ID, appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) return [];
  try {
    const country = ADZUNA_COUNTRY_MAP[detectarGL(location)] || 'mx';
    const where = normalizarUbicacionProvider(location).split(',')[0].trim();
    const params = new URLSearchParams({ app_id: appId, app_key: appKey, results_per_page: '15', what: title, where, content_type: 'application/json' });
    if (employment_type) params.set('full_time', employment_type === 'Full-time' ? '1' : '0');
    if (datecreated && ['1', '3', '7', '30'].includes(datecreated)) params.set('max_days_old', datecreated);
    const res = await fetch(`https://api.adzuna.com/v1/api/jobs/${country}/search/1?${params}`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).map((j, i) => ({
      id: `adzuna-${j.id || i}`, title: j.title, company: j.company?.display_name || '', location: j.location?.display_name || '',
      salary: j.salary_min ? `${Math.round(j.salary_min).toLocaleString()} - ${Math.round(j.salary_max || j.salary_min).toLocaleString()}` : null,
      snippet: (j.description || '').slice(0, 300), link: j.redirect_url || '', updated: j.created || null, fuente: 'Adzuna',
    }));
  } catch { return []; }
}

async function searchJSearch({ title, location, employment_type }) {
  const apiKey = process.env.JSEARCH_API_KEY;
  if (!apiKey) return [];
  try {
    const locNorm = normalizarUbicacionProvider(location);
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
    return (data.data || []).map((j, i) => ({
      id: `jsearch-${j.job_id || i}`, title: j.job_title, company: j.employer_name || '',
      location: [j.job_city, j.job_state, j.job_country].filter(Boolean).join(', '),
      salary: j.job_min_salary ? `${j.job_min_salary.toLocaleString()} - ${(j.job_max_salary || j.job_min_salary).toLocaleString()} ${j.job_salary_currency || ''}`.trim() : null,
      snippet: (j.job_description || '').slice(0, 300), link: j.job_apply_link || j.job_google_link || '',
      updated: j.job_posted_at_datetime_utc || null, fuente: 'LinkedIn',
    }));
  } catch { return []; }
}

async function searchRemotive({ title }) {
  try {
    const params = new URLSearchParams({ search: title, limit: '10' });
    const res = await fetch(`https://remotive.com/api/remote-jobs?${params}`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.jobs || []).map(j => ({
      id: `remotive-${j.id}`, title: j.title, company: j.company_name || '', location: j.candidate_required_location || 'Remoto',
      salary: j.salary || null, snippet: (j.description || '').replace(/<[^>]*>/g, '').slice(0, 300),
      link: j.url || '', updated: j.publication_date || null, fuente: 'Remotive',
    }));
  } catch { return []; }
}

module.exports = {
  detectarGL, normalizarUbicacionProvider, expandirConsultasCargo, esResultadoUSA,
  searchJooble, searchGoogleJobs, searchAdzuna, searchJSearch, searchRemotive,
};
