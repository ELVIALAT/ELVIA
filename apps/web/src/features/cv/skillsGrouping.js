// features/cv/skillsGrouping.js
// Deduplica, prioriza las competencias más relevantes (máx. 12) y organiza
// las habilidades en 2 columnas ejecutivas limpias (formato Harvard ATS-Friendly).

const norm = (s) => String(s || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, ' ')
  .trim()

/**
 * Elimina duplicados exactos (insensible a acentos/mayúsculas) y omite entradas
 * genéricas cuando ya existe otra más específica que las contiene.
 */
export function deduplicarHabilidades(rawList = []) {
  const clean = (Array.isArray(rawList) ? rawList : [])
    .map((s) => String(s || '').trim())
    .filter(Boolean)

  const seen = new Set()
  const unique = []
  for (const item of clean) {
    const key = norm(item)
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(item)
    }
  }

  return unique.filter((item) => {
    const k = norm(item)
    if (k.length < 6) return true
    return !unique.some((other) => {
      const ok = norm(other)
      return ok.length > k.length && ok.includes(k)
    })
  })
}

// Prioridad ejecutiva: habilidades de negocio/estrategia/tecnología/liderazgo concreto
// sobre habilidades blandas genéricas cuando el usuario supera el tope recomendado (12).
const EXEC_CORE_RE = /\b(p&l|estrategia comercial|go-to-market|transformaci[oó]n organizacional|inteligencia artificial|b[uú]squeda ejecutiva|executive search)\b/i
const HIGH_IMPACT_RE = /\b(ia|inteligencia artificial|machine learning|low-code|no-code|p&l|estrategia|presupuestos?|proyectos?|agile|scrum|go-to-market|comercial|ventas?|ingresos|transformaci[oó]n|b[uú]squeda ejecutiva|executive search|headhunting|atracci[oó]n de talento|marca empleadora|liderazgo|stakeholders?|negociaci[oó]n|procesos?|clientes?|datos|python|sql|finanzas|operaciones?)\b/i
const SOFT_GENERIC_RE = /\b(aprendizaje continuo|curiosidad|empat[ií]a|escucha activa|gesti[oó]n del tiempo|trabajo en equipo|pensamiento cr[ií]tico)\b/i

/**
 * Selecciona hasta `maxItems` (default 12) habilidades más relevantes y las reparte
 * equitativamente en 2 columnas limpias para el CV Harvard.
 */
export function prepararHabilidadesColumnas(rawList = [], maxItems = 12) {
  const dedup = deduplicarHabilidades(rawList)
  const scored = dedup.map((label, idx) => {
    let score = 10
    if (HIGH_IMPACT_RE.test(label)) score += 20
    if (EXEC_CORE_RE.test(label)) score += 6
    if (SOFT_GENERIC_RE.test(label)) score -= 12
    // Evitar bloques excesivamente largos en una columna si hay mejores opciones
    if (label.length > 55) score -= 2
    return { label, idx, score }
  })

  // Seleccionar el top `maxItems` conservando el orden natural original
  const selected = scored
    .slice()
    .sort((a, b) => (b.score - a.score) || (a.idx - b.idx))
    .slice(0, maxItems)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.label)

  const omittedCount = Math.max(0, dedup.length - selected.length)

  // Si son <= 4 habilidades, una sola columna; si > 4, 2 columnas equilibradas
  if (selected.length <= 4) {
    return { columns: [selected], selected, omittedCount }
  }
  const mid = Math.ceil(selected.length / 2)
  return {
    columns: [selected.slice(0, mid), selected.slice(mid)],
    selected,
    omittedCount,
  }
}
