// features/pipeline/pipelineData.js
// Helpers puros para notas acumulativas (sin borrado) y múltiples contactos validados
// en saved_jobs.notas (TEXT JSON v2) y saved_jobs.contacto (JSONB v2).
// Retrocompatibles con registros legacy (texto plano / objeto simple).

function makeId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export function formatDateTime(iso, lang = 'es') {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const locale = String(lang || '').startsWith('en') ? 'en-US' : 'es-MX'
  return d.toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// ── Notas acumulativas (sin eliminar) ─────────────────────────────────────────

/**
 * Convierte saved_jobs.notas (string legacy o JSON v2) en lista ordenada (más reciente primero).
 */
export function parseNotes(rawNotas, fallbackDate = null) {
  if (!rawNotas) return []

  if (typeof rawNotas === 'object' && rawNotas?.v === 2 && Array.isArray(rawNotas.items)) {
    return normalizeNoteItems(rawNotas.items)
  }

  if (typeof rawNotas === 'string') {
    const trimmed = rawNotas.trim()
    if (!trimmed) return []
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed)
        if (parsed && parsed.v === 2 && Array.isArray(parsed.items)) {
          return normalizeNoteItems(parsed.items)
        }
      } catch {
        // Texto plano que empieza con '{' — tratar como nota legacy
      }
    }
    return [
      {
        id: 'legacy_note_0',
        text: trimmed,
        createdAt: fallbackDate || null,
        updatedAt: null,
      },
    ]
  }

  return []
}

function normalizeNoteItems(items) {
  return items
    .filter((n) => n && typeof n.text === 'string' && n.text.trim().length > 0)
    .map((n, idx) => ({
      id: typeof n.id === 'string' && n.id.trim() ? n.id : `note_${idx}`,
      text: n.text.trim(),
      createdAt: n.createdAt || null,
      updatedAt: n.updatedAt || null,
    }))
    .sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0
      return tb - ta
    })
}

export function serializeNotes(items) {
  const safe = Array.isArray(items) ? normalizeNoteItems(items) : []
  return JSON.stringify({ v: 2, items: safe })
}

export function createNote(text) {
  return {
    id: makeId('note'),
    text: String(text || '').trim(),
    createdAt: new Date().toISOString(),
    updatedAt: null,
  }
}

export function updateNote(items, id, nextText) {
  const trimmed = String(nextText || '').trim()
  if (!trimmed) return Array.isArray(items) ? items : []
  const now = new Date().toISOString()
  return (Array.isArray(items) ? items : []).map((n) =>
    n.id === id ? { ...n, text: trimmed, updatedAt: now } : n,
  )
}

export function formatNotesForCsv(rawNotas, lang = 'es') {
  const notes = parseNotes(rawNotas)
  if (notes.length === 0) return ''
  return notes
    .map((n) => {
      const ts = formatDateTime(n.createdAt, lang)
      return ts ? `[${ts}] ${n.text}` : n.text
    })
    .join(' | ')
}

// ── Múltiples contactos validados ─────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_ALLOWED_RE = /^[+\d\s().-]+$/

export function isValidEmail(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return true
  return EMAIL_RE.test(trimmed)
}

export function isValidPhone(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return true
  if (!PHONE_ALLOWED_RE.test(trimmed)) return false
  const digits = trimmed.replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 15
}

export function validateContact(contact = {}) {
  const errors = {}
  const nombre = String(contact.nombre || '').trim()
  const email = String(contact.email || '').trim()
  const telefono = String(contact.telefono || '').trim()

  if (nombre.length < 2) errors.nombre = 'nameRequired'
  if (email && !isValidEmail(email)) errors.email = 'invalidEmail'
  if (telefono && !isValidPhone(telefono)) errors.telefono = 'invalidPhone'

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export function parseContacts(rawContacto) {
  if (!rawContacto || typeof rawContacto !== 'object') return []

  if (rawContacto.v === 2 && Array.isArray(rawContacto.items)) {
    return rawContacto.items
      .filter((c) => c && typeof c === 'object')
      .map((c, idx) => ({
        id: typeof c.id === 'string' && c.id.trim() ? c.id : `contact_${idx}`,
        nombre: String(c.nombre || '').trim(),
        cargo: String(c.cargo || '').trim(),
        empresa: String(c.empresa || '').trim(),
        email: String(c.email || '').trim(),
        telefono: String(c.telefono || '').trim(),
        createdAt: c.createdAt || null,
        updatedAt: c.updatedAt || null,
      }))
      .filter((c) => c.nombre || c.email || c.telefono || c.cargo || c.empresa)
  }

  // Formato legacy: { nombre, apellido, cargo, empresa, email, telefono }
  const fullName = [rawContacto.nombre, rawContacto.apellido]
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .join(' ')
  const email = String(rawContacto.email || '').trim()
  const telefono = String(rawContacto.telefono || '').trim()
  const cargo = String(rawContacto.cargo || '').trim()
  const empresa = String(rawContacto.empresa || '').trim()

  if (!fullName && !email && !telefono && !cargo && !empresa) return []

  return [
    {
      id: 'legacy_contact_0',
      nombre: fullName,
      cargo,
      empresa,
      email,
      telefono,
      createdAt: null,
      updatedAt: null,
    },
  ]
}

export function serializeContacts(items) {
  const safe = Array.isArray(items)
    ? items.map((c) => ({
        id: c.id || makeId('contact'),
        nombre: String(c.nombre || '').trim(),
        cargo: String(c.cargo || '').trim(),
        empresa: String(c.empresa || '').trim(),
        email: String(c.email || '').trim(),
        telefono: String(c.telefono || '').trim(),
        createdAt: c.createdAt || new Date().toISOString(),
        updatedAt: c.updatedAt || null,
      }))
    : []
  return { v: 2, items: safe }
}

export function createContact(fields = {}) {
  return {
    id: makeId('contact'),
    nombre: String(fields.nombre || '').trim(),
    cargo: String(fields.cargo || '').trim(),
    empresa: String(fields.empresa || '').trim(),
    email: String(fields.email || '').trim(),
    telefono: String(fields.telefono || '').trim(),
    createdAt: new Date().toISOString(),
    updatedAt: null,
  }
}

export function updateContact(items, id, fields = {}) {
  const now = new Date().toISOString()
  return (Array.isArray(items) ? items : []).map((c) =>
    c.id === id
      ? {
          ...c,
          nombre: String(fields.nombre || '').trim(),
          cargo: String(fields.cargo || '').trim(),
          empresa: String(fields.empresa || '').trim(),
          email: String(fields.email || '').trim(),
          telefono: String(fields.telefono || '').trim(),
          updatedAt: now,
        }
      : c,
  )
}

export function formatContactsForCsv(rawContacto) {
  const contacts = parseContacts(rawContacto)
  return {
    names: contacts.map((c) => c.nombre).filter(Boolean).join(' ; '),
    roles: contacts.map((c) => c.cargo).filter(Boolean).join(' ; '),
    companies: contacts.map((c) => c.empresa).filter(Boolean).join(' ; '),
    emails: contacts.map((c) => c.email).filter(Boolean).join(' ; '),
    phones: contacts.map((c) => c.telefono).filter(Boolean).join(' ; '),
  }
}
