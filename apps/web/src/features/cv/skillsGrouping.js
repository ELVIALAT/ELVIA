// features/cv/skillsGrouping.js
// Deduplica y agrupa habilidades en categorías ejecutivas (formato Harvard ATS-Friendly)
// para evitar bloques densos de texto cuando el candidato tiene muchas competencias.

const norm = (s) => String(s || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, ' ')
  .trim()

/**
 * Elimina duplicados exactos (insensible a acentos/mayúsculas) y también
 * omite entradas genéricas cuando ya existe una más específica que las contiene
 * (ej. "Gestión de Proyectos" si ya está "Gestión de proyectos (Agile, Scrum...)").
 */
export function deduplicarHabilidades(rawList = []) {
  const clean = (Array.isArray(rawList) ? rawList : [])
    .map((s) => String(s || '').trim())
    .filter(Boolean)

  // 1. Quitar duplicados exactos normalizados preservando orden
  const seen = new Set()
  const unique = []
  for (const item of clean) {
    const key = norm(item)
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(item)
    }
  }

  // 2. Quitar entradas cortas que ya están contenidas en otra más específica
  return unique.filter((item) => {
    const k = norm(item)
    if (k.length < 6) return true
    return !unique.some((other) => {
      const ok = norm(other)
      return ok.length > k.length && ok.includes(k)
    })
  })
}

const BUCKETS = [
  {
    label: 'Tecnología, IA y Metodologías',
    re: /\b(ia|inteligencia artificial|machine learning|prompt|low-code|no-code|software|python|sql|excel|power bi|tableau|sap|erp|crm|cloud|aws|azure|data|datos|anal[ií]tica|automatizaci[oó]n|digital|agile|scrum|kanban|prince2|lean|six sigma|devops)\b/i,
  },
  {
    label: 'Estrategia, Negocio y Gestión',
    re: /\b(estrategia|p&l|presupuesto|finanzas|comercial|ventas?|venta consultiva|go-to-market|ingresos|crecimiento|clientes?|cuentas?|negociaci[oó]n|proyectos?|procesos?|operaciones?|cadena|supply|compras?|stakeholders?|transformaci[oó]n|marketing|producto|pricing|roi|kpi)\b/i,
  },
  {
    label: 'Liderazgo, Talento y Poder Personal',
    re: /\b(liderazgo|equipos?|personal|talento|headhunting|reclutamiento|b[uú]squeda ejecutiva|executive search|marca empleadora|employer branding|engagement|compromiso|cultura|rrhh|recursos humanos|coaching|mentor[ií]a|empat[ií]a|escucha|comunicaci[oó]n|pensamiento|aprendizaje|curiosidad|tiempo|trabajo en equipo|colaboraci[oó]n|adaptabilidad|resiliencia)\b/i,
  },
]

/**
 * Si hay <= 8 habilidades, devuelve null (render en una sola línea).
 * Si hay > 8 habilidades, devuelve un array de { label, items } limpio y escaneable.
 */
export function agruparHabilidadesHarvard(rawList = []) {
  const dedup = deduplicarHabilidades(rawList)
  if (dedup.length <= 8) return { flat: dedup, groups: null }

  const map = BUCKETS.map((b) => ({ label: b.label, items: [] }))
  const otras = []

  for (const skill of dedup) {
    const idx = BUCKETS.findIndex((b) => b.re.test(skill))
    if (idx !== -1) map[idx].items.push(skill)
    else otras.push(skill)
  }

  const groups = map.filter((g) => g.items.length > 0)
  if (otras.length > 0) {
    if (groups.length === 0) return { flat: dedup, groups: null }
    groups.push({ label: 'Otras Competencias', items: otras })
  }

  // Si todo cayó en una sola categoría, devolver plano para no añadir etiqueta redundante
  if (groups.length <= 1) return { flat: dedup, groups: null }
  return { flat: dedup, groups }
}
