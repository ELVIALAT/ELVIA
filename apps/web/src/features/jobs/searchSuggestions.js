// searchSuggestions.js — Motor determinista ($0 IA) para roles sugeridos,
// ubicación por defecto y detección suave de búsquedas alejadas del perfil.

export function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const STOPWORDS = new Set([
  'de', 'del', 'la', 'las', 'el', 'los', 'en', 'y', 'e', 'o', 'a', 'para', 'por', 'con', 'sin',
  'al', 'un', 'una', 'unos', 'unas',
  'of', 'the', 'and', 'in', 'for', 'to', 'at', 'with', 'on', 'or',
  'sr', 'jr', 'senior', 'junior', 'lead', 'semi', 'mid', 'ii', 'iii', 'iv',
  'bilingue', 'bilingual', 'remoto', 'remote', 'hibrido', 'hybrid', 'presencial', 'onsite',
  'general', 'regional', 'nacional', 'global', 'internacional', 'latam', 'mexico', 'cdmx',
  'gerente', 'gerencia', 'director', 'direccion', 'jefe', 'jefatura', 'coordinador', 'coordinacion',
  'subdirector', 'vp', 'head', 'manager', 'leader', 'lider', 'especialista', 'specialist',
  'analista', 'analyst', 'ejecutivo', 'executive', 'consultor', 'consultant', 'asistente',
  'assistant', 'supervisor', 'superintendente', 'encargado', 'responsable', 'socio', 'partner',
  'chief', 'officer', 'area', 'departamento',
])

const SYNONYM_GROUPS = [
  ['logistica', 'logistics', 'supply', 'chain', 'distribucion', 'distribution', 'almacen', 'warehouse', 'operaciones', 'operations', 'cadena', 'suministro', 'transporte', 'trafico', 'flota', 'inventario', 'inventarios', 'fulfillment'],
  ['compras', 'procurement', 'abastecimiento', 'sourcing', 'proveedores', 'vendor', 'vendors', 'adquisiciones', 'purchasing', 'negociacion'],
  ['finanzas', 'financiero', 'financiera', 'finance', 'financial', 'contabilidad', 'contable', 'accounting', 'tesoreria', 'treasury', 'controller', 'contraloria', 'cfo', 'auditoria', 'fiscal', 'impuestos', 'fpa', 'presupuesto'],
  ['comercial', 'ventas', 'sales', 'negocios', 'business', 'account', 'cuentas', 'keyaccount', 'kam', 'trade', 'retail', 'ingresos', 'revenue', 'clientes', 'cco'],
  ['marketing', 'mercadeo', 'mercadotecnia', 'marca', 'brand', 'growth', 'digital', 'publicidad', 'comunicacion', 'medios', 'seo', 'sem', 'cmo', 'contenidos', 'content', 'ecommerce'],
  ['rrhh', 'recursos', 'humanos', 'talento', 'talent', 'people', 'hr', 'nomina', 'payroll', 'reclutamiento', 'recruiting', 'cultura', 'capacitacion', 'formacion', 'compensaciones', 'chro', 'hrbp'],
  ['tecnologia', 'sistemas', 'software', 'ti', 'it', 'datos', 'data', 'cloud', 'devops', 'ciberseguridad', 'cybersecurity', 'arquitecto', 'architect', 'desarrollador', 'developer', 'ingeniero', 'engineer', 'frontend', 'backend', 'fullstack', 'producto', 'product', 'cto', 'cio', 'analytics', 'inteligencia', 'artificial', 'sap', 'erp'],
  ['legal', 'juridico', 'juridica', 'abogado', 'abogada', 'lawyer', 'counsel', 'compliance', 'cumplimiento', 'regulatorio', 'contratos', 'derecho', 'clo'],
  ['proyectos', 'proyecto', 'project', 'projects', 'pmo', 'scrum', 'agile', 'programa', 'program', 'delivery', 'portafolio', 'transformacion'],
  ['manufactura', 'manufacturing', 'produccion', 'production', 'planta', 'plant', 'calidad', 'quality', 'lean', 'sixsigma', 'mantenimiento', 'maintenance', 'ingenieria', 'industrial', 'seguridad', 'ehs'],
  ['telecomunicaciones', 'telecom', 'telco', 'redes', 'network', 'networks', 'infraestructura', 'infrastructure', 'conectividad', 'fibra', 'radio', 'sitios', 'noc'],
]

const TOKEN_TO_GROUP = new Map()
SYNONYM_GROUPS.forEach((group, idx) => {
  group.forEach((term) => TOKEN_TO_GROUP.set(term, idx))
})

const KNOWN_CITIES = [
  { match: ['cdmx', 'ciudad de mexico', 'mexico city', 'd f', 'distrito federal'], label: 'CDMX, México', country: 'México' },
  { match: ['monterrey', 'mty', 'nuevo leon'], label: 'Monterrey, México', country: 'México' },
  { match: ['guadalajara', 'gdl', 'jalisco'], label: 'Guadalajara, México', country: 'México' },
  { match: ['queretaro'], label: 'Querétaro, México', country: 'México' },
  { match: ['puebla'], label: 'Puebla, México', country: 'México' },
  { match: ['tijuana'], label: 'Tijuana, México', country: 'México' },
  { match: ['merida'], label: 'Mérida, México', country: 'México' },
  { match: ['leon guanajuato'], label: 'León, México', country: 'México' },
  { match: ['toluca'], label: 'Toluca, México', country: 'México' },
  { match: ['bogota'], label: 'Bogotá, Colombia', country: 'Colombia' },
  { match: ['medellin'], label: 'Medellín, Colombia', country: 'Colombia' },
  { match: ['cali'], label: 'Cali, Colombia', country: 'Colombia' },
  { match: ['barranquilla'], label: 'Barranquilla, Colombia', country: 'Colombia' },
  { match: ['lima'], label: 'Lima, Perú', country: 'Perú' },
  { match: ['santiago'], label: 'Santiago, Chile', country: 'Chile' },
  { match: ['buenos aires', 'caba'], label: 'Buenos Aires, Argentina', country: 'Argentina' },
  { match: ['cordoba argentina'], label: 'Córdoba, Argentina', country: 'Argentina' },
  { match: ['madrid'], label: 'Madrid, España', country: 'España' },
  { match: ['barcelona'], label: 'Barcelona, España', country: 'España' },
  { match: ['miami'], label: 'Miami, USA', country: 'USA' },
  { match: ['houston'], label: 'Houston, USA', country: 'USA' },
  { match: ['austin'], label: 'Austin, USA', country: 'USA' },
  { match: ['dallas'], label: 'Dallas, USA', country: 'USA' },
  { match: ['new york', 'nueva york'], label: 'New York, USA', country: 'USA' },
  { match: ['los angeles'], label: 'Los Angeles, USA', country: 'USA' },
]

const MEXICAN_CITY_NAMES = KNOWN_CITIES.filter((c) => c.country === 'México').flatMap((c) => c.match)

const SECTION_HEADER_RE = /^(experiencia|experience|trayectoria|historial|educacion|education|formacion|habilidades|skills|resumen|summary|perfil|profile|idiomas|languages|certificaciones|certifications|logros|achievements|contacto|contact|proyectos|projects|referencias|references)$/i
const EXPERIENCE_START_RE = /^(experiencia(\s+laboral|\s+profesional)?|experience|work\s+experience|professional\s+experience|trayectoria(\s+profesional)?)\s*:?\s*$/i
const SECTION_END_RE = /^(educacion|education|formacion(\s+academica)?|habilidades|skills|competencias|idiomas|languages|certificaciones|certifications|cursos|courses|referencias|references|herramientas|tools|otros|others|intereses|interests)\s*:?\s*$/i

const ROLE_SIGNAL_RE = /\b(director|directora|gerente|subdirector|subdirectora|jefe|jefa|coordinador|coordinadora|manager|lead|lider|head|vp|vicepresidente|chief|cfo|cto|coo|cmo|ceo|cio|chro|especialista|specialist|analista|analyst|consultor|consultora|consultant|arquitecto|architect|ingeniero|ingeniera|engineer|desarrollador|developer|supervisor|supervisora|superintendente|contralor|controller|abogado|abogada|counsel|product owner|scrum master|account executive|ejecutivo|ejecutiva|administrador|administradora)\b/i

const LEVEL_TO_TITLE = {
  'c level': 'Director',
  'c-level': 'Director',
  'vp': 'VP de',
  'vicepresidencia': 'VP de',
  'vicepresidente': 'VP de',
  'direccion': 'Director de',
  'director': 'Director de',
  'subdireccion': 'Subdirector de',
  'gerencia senior': 'Gerente Senior de',
  'gerencia': 'Gerente de',
  'gerente': 'Gerente de',
  'jefatura': 'Jefe de',
  'jefe': 'Jefe de',
  'coordinacion': 'Coordinador de',
  'coordinador': 'Coordinador de',
  'especialista': 'Especialista de',
  'senior': 'Especialista de',
  'analista': 'Analista de',
  'consultoria': 'Consultor de',
  'liderazgo': 'Líder de',
}

function parseRawContent(rawCvRow) {
  const raw = rawCvRow?.contenido
  if (!raw) return null
  if (typeof raw === 'object') return raw
  const text = String(raw).trim()
  if (!text.startsWith('{')) return null
  try {
    const parsed = JSON.parse(text)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

function cleanRoleCandidate(raw) {
  if (!raw) return ''
  let s = String(raw)
    .replace(/\b(19|20)\d{2}\s*[-–—a/]\s*((19|20)\d{2}|actual(idad)?|presente|present|hoy)\b/gi, '')
    .replace(/\b(ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic|jan|apr|aug|dec)[a-z.]*\s+(19|20)\d{2}/gi, '')
    .replace(/^[-•*·\s]+/, '')
    .split(/\s*[|•—–]\s*|\s+-\s+|\s+en\s+(?=[A-ZÁÉÍÓÚÑ])/)[0]
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/[:;,.\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (s.length < 3 || s.length > 60) return ''
  if (/@|https?:\/\/|www\.|\d{7,}/i.test(s)) return ''
  const norm = normalizeText(s)
  if (SECTION_HEADER_RE.test(norm)) return ''
  // Descartar placeholders de CV anonimizados ("Empresa 1", "Company 2") y títulos sueltos genéricos ("Líder", "Gerente")
  if (/^(empresa|company|cliente|client|compania|organizacion|puesto|cargo)\s*\d*$/i.test(norm)) return ''
  const meaningful = norm.split(' ').filter((tok) => tok.length >= 3 && !STOPWORDS.has(tok))
  if (meaningful.length === 0) return ''
  // Descartar líneas completamente en mayúsculas que parezcan encabezados largos o nombres sin señal de rol
  if (s === s.toUpperCase() && !ROLE_SIGNAL_RE.test(s)) return ''
  // Descartar frases con exceso de palabras (descripciones en vez de título)
  if (s.split(' ').length > 7) return ''
  return s
}

function cleanAreaLabel(area) {
  const first = String(area || '')
    .split(/[/(]/)[0]
    .replace(/[-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!first || normalizeText(first) === 'otro' || normalizeText(first) === 'other') return ''
  return first
}

function levelPrefix(level) {
  const norm = normalizeText(level)
  if (!norm) return ''
  if (LEVEL_TO_TITLE[norm]) return LEVEL_TO_TITLE[norm]
  if (norm.includes('direc')) return 'Director de'
  if (norm.includes('subdirec')) return 'Subdirector de'
  if (norm.includes('geren')) return 'Gerente de'
  if (norm.includes('jefa') || norm.includes('jefe')) return 'Jefe de'
  if (norm.includes('coord')) return 'Coordinador de'
  if (norm.includes('analist')) return 'Analista de'
  if (norm.includes('espec')) return 'Especialista de'
  if (norm.includes('consul')) return 'Consultor de'
  if (norm.includes('vp') || norm.includes('vice')) return 'VP de'
  if (norm.includes('lider') || norm.includes('lead')) return 'Líder de'
  return ''
}

export function extractRolesFromCv(cvText = '', rawCvRow = null) {
  const roles = []
  const seen = new Set()
  const addRole = (val) => {
    const cleaned = cleanRoleCandidate(val)
    if (!cleaned) return
    const key = normalizeText(cleaned)
    if (!key || seen.has(key)) return
    seen.add(key)
    roles.push(cleaned)
  }

  const parsed = parseRawContent(rawCvRow)
  if (parsed) {
    if (parsed.titulo || parsed.cargo || parsed.title) {
      addRole(parsed.titulo || parsed.cargo || parsed.title)
    }
    if (Array.isArray(parsed.experiencia)) {
      for (const exp of parsed.experiencia.slice(0, 6)) {
        addRole(exp?.cargo || exp?.puesto || exp?.title || exp?.role)
      }
    }
  }

  if (cvText) {
    const lines = String(cvText)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)

    // 1. Revisar encabezado del CV (primeras 6 líneas) buscando títulos claros
    for (const line of lines.slice(0, 6)) {
      if (ROLE_SIGNAL_RE.test(line)) addRole(line)
    }

    // 2. Revisar sección de Experiencia
    let inExperience = false
    let scanned = 0
    for (const line of lines) {
      const normLine = normalizeText(line)
      if (!inExperience && EXPERIENCE_START_RE.test(line)) {
        inExperience = true
        continue
      }
      if (inExperience) {
        if (SECTION_END_RE.test(line)) break
        scanned += 1
        if (scanned > 40) break
        if (/^[-•*]/.test(line)) continue
        if (ROLE_SIGNAL_RE.test(line) && !SECTION_HEADER_RE.test(normLine)) {
          addRole(line)
        }
      }
    }
  }

  return roles.slice(0, 6)
}

function matchKnownCity(text) {
  const norm = normalizeText(text)
  if (!norm) return ''
  for (const city of KNOWN_CITIES) {
    for (const alias of city.match) {
      const re = new RegExp(`\\b${alias.replace(/\s+/g, '\\s+')}\\b`, 'i')
      if (re.test(norm)) return city.label
    }
  }
  return ''
}

export function extractCityFromCv(cvText = '', rawCvRow = null) {
  const parsed = parseRawContent(rawCvRow)
  if (parsed) {
    const rawLoc = [parsed.ciudad || parsed.city, parsed.pais || parsed.country].filter(Boolean).join(', ')
    const matched = matchKnownCity(rawLoc || parsed.ubicacion || parsed.location || '')
    if (matched) return matched
    if (parsed.ciudad || parsed.city) return rawLoc
  }

  if (cvText) {
    const head = String(cvText).split(/\r?\n/).slice(0, 10).join(' | ')
    const matched = matchKnownCity(head)
    if (matched) return matched
  }
  return ''
}

export function buildSuggestedRoles({ jobSearchProfile = null, cvText = '', rawCvRow = null, max = 5 } = {}) {
  const results = []
  const seen = new Set()
  const add = (candidate) => {
    if (results.length >= max) return
    const cleaned = String(candidate || '').replace(/\s+/g, ' ').trim()
    if (cleaned.length < 3 || cleaned.length > 60) return
    const key = normalizeText(cleaned)
    if (!key || seen.has(key)) return
    seen.add(key)
    results.push(cleaned)
  }

  const perfilJp = jobSearchProfile?.perfil || {}

  // 1. Cargo objetivo del Perfilador
  const cargoObjetivo = String(perfilJp.cargo_objetivo || '').trim()
  if (cargoObjetivo) {
    cargoObjetivo
      .split(/[,;|/]+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .forEach(add)
  }

  // 2. Títulos recientes del CV guardado
  extractRolesFromCv(cvText, rawCvRow).forEach(add)

  // 3. Combinaciones limpias de nivel + áreas del Perfilador
  const rawLevels = [
    ...(Array.isArray(perfilJp.niveles_cargo) ? perfilJp.niveles_cargo : []),
    ...(perfilJp.nivel_cargo_actual ? [perfilJp.nivel_cargo_actual] : []),
  ]
  const rawAreas = Array.isArray(perfilJp.areas)
    ? perfilJp.areas
    : Array.isArray(perfilJp.areas_interes)
      ? perfilJp.areas_interes
      : []
  const cleanAreas = rawAreas.map(cleanAreaLabel).filter(Boolean)

  if (rawLevels.length > 0 && cleanAreas.length > 0) {
    const prefix = levelPrefix(rawLevels[0])
    if (prefix) {
      cleanAreas.forEach((area) => {
        if (prefix === 'Director') {
          add(`Director de ${area}`)
        } else {
          add(`${prefix} ${area}`)
        }
      })
    }
  }

  // 4. Fallback a áreas limpias si hay menos de 2 roles
  if (results.length < 2 && cleanAreas.length > 0) {
    cleanAreas.forEach(add)
  }

  return results.slice(0, max)
}

export function resolveDefaultLocation({ perfil = null, jobSearchProfile = null, cvText = '', rawCvRow = null, fallback = 'México' } = {}) {
  // 1. Perfil del usuario (ciudad + país)
  const perfilLoc = [perfil?.ciudad, perfil?.pais].filter((v) => v && String(v).trim()).join(', ')
  if (perfilLoc) return perfilLoc

  // 2. Primera ciudad preferida del Perfilador
  const preferidas = jobSearchProfile?.perfil?.ciudades_preferidas
  if (Array.isArray(preferidas) && preferidas.length > 0) {
    const first = String(preferidas[0] || '').trim()
    if (first) {
      if (!first.includes(',')) {
        const normFirst = normalizeText(first)
        if (MEXICAN_CITY_NAMES.some((m) => normFirst === m || normFirst.includes(m))) {
          const matched = matchKnownCity(first)
          return matched || `${first}, México`
        }
      }
      return first
    }
  }

  // 3. Ciudad detectada en el CV guardado
  const cvCity = extractCityFromCv(cvText, rawCvRow)
  if (cvCity) return cvCity

  // 4. Fallback general
  return fallback
}

function meaningfulTokens(text) {
  return normalizeText(text)
    .split(' ')
    .filter((tok) => tok.length >= 3 && !STOPWORDS.has(tok))
}

export function isDistantRoleSearch({ query = '', suggestedRoles = [], areas = [], cvText = '' } = {}) {
  const normQuery = normalizeText(query)
  if (normQuery.length < 4) return { isDistant: false }

  const hasAnchor =
    (Array.isArray(suggestedRoles) && suggestedRoles.length > 0) ||
    (Array.isArray(areas) && areas.length > 0) ||
    (typeof cvText === 'string' && cvText.trim().length >= 40)
  if (!hasAnchor) return { isDistant: false }

  const queryTokens = meaningfulTokens(query)
  if (queryTokens.length === 0) return { isDistant: false }

  const cvRoles = cvText ? extractRolesFromCv(cvText) : []
  const anchorText = [
    ...(suggestedRoles || []),
    ...(areas || []),
    ...cvRoles,
    String(cvText || '').slice(0, 3000),
  ].join(' ')

  const anchorTokens = new Set(meaningfulTokens(anchorText))
  const anchorGroups = new Set()
  const anchorStems = new Set()

  for (const tok of anchorTokens) {
    if (TOKEN_TO_GROUP.has(tok)) anchorGroups.add(TOKEN_TO_GROUP.get(tok))
    if (tok.length >= 5) anchorStems.add(tok.slice(0, 5))
  }

  for (const qt of queryTokens) {
    if (anchorTokens.has(qt)) return { isDistant: false }
    if (TOKEN_TO_GROUP.has(qt) && anchorGroups.has(TOKEN_TO_GROUP.get(qt))) return { isDistant: false }
    if (qt.length >= 5 && anchorStems.has(qt.slice(0, 5))) return { isDistant: false }
  }

  return {
    isDistant: true,
    suggestedRoles: (suggestedRoles || []).slice(0, 3),
  }
}
