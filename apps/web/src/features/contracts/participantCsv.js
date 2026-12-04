// La plantilla de participantes admite CSV de Excel con comas o punto y coma.
export const SAMPLE_PARTICIPANT_EMAIL = 'camila.valenzuela@empresa-ejemplo.org'
const CSV_CONTENT =
  'sep=,\r\ncorreo_personal,nombre,apellido,area\r\ncamila.valenzuela@empresa-ejemplo.org,Camila,Valenzuela,Operaciones\r\n'
export const PARTICIPANTS_CSV_TEMPLATE =
  'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + CSV_CONTENT)

export function downloadParticipantsTemplate() {
  const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), CSV_CONTENT], {
    type: 'text/csv;charset=utf-8;',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'plantilla_participantes_elvia.csv'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const HEADER_ALIASES = {
  email: 'email',
  correo: 'email',
  correo_personal: 'email',
  nombre: 'nombre',
  apellido: 'apellido',
  area: 'area',
  área: 'area',
  departamento: 'area',
}

function splitRow(line, separator) {
  const fields = []
  let field = '', quoted = false, closed = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"' && quoted && line[i + 1] === '"') {
      field += '"'
      i++
    } else if (c === '"') {
      if (!quoted && (closed || field.trim())) throw new Error('Comillas mal ubicadas')
      if (quoted) closed = true
      quoted = !quoted
    } else if (!quoted && c === separator) {
      fields.push(field.trim())
      field = ''
      closed = false
    } else {
      if (closed && c.trim()) throw new Error('Contenido fuera de las comillas')
      field += c
    }
  }
  if (quoted) throw new Error('Comillas sin cerrar')
  fields.push(field.trim())
  return fields
}

export function parseParticipants(text) {
  const rawLines = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)
  let start = rawLines.findIndex(line => line.trim() !== '')
  if (start === -1) throw new Error('La plantilla está vacía.')
  let forcedSeparator = null
  const sepMatch = rawLines[start].trim().match(/^sep=([,;])$/i)
  if (sepMatch) {
    forcedSeparator = sepMatch[1]
    start++
    while (start < rawLines.length && rawLines[start].trim() === '') start++
  }
  if (start >= rawLines.length) throw new Error('La plantilla está vacía.')
  const lines = rawLines.slice(start)
  const separator = forcedSeparator || (lines[0].includes(';') ? ';' : ',')
  const rawHeader = splitRow(lines[0], separator).map(h => h.toLowerCase())
  const header = rawHeader.map(h => HEADER_ALIASES[h] || h)
  const emailIdx = header.indexOf('email')
  const nombreIdx = header.indexOf('nombre')
  const apellidoIdx = header.indexOf('apellido')
  const areaIdx = header.indexOf('area')
  if (
    emailIdx === -1 ||
    nombreIdx === -1 ||
    apellidoIdx === -1 ||
    new Set(rawHeader).size !== rawHeader.length ||
    new Set(header).size !== header.length
  ) {
    throw new Error('Usa la plantilla con columnas obligatorias (email, nombre, apellido) y encabezados únicos.')
  }
  const rows = [], issues = [], seen = new Set()
  let skippedSample = false
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    try {
      const fields = splitRow(lines[i], separator)
      if (fields.length !== rawHeader.length) throw new Error('Número de columnas incorrecto')
      const email = fields[emailIdx].toLowerCase()
      if (email === SAMPLE_PARTICIPANT_EMAIL) {
        skippedSample = true
        continue
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
        throw new Error('Correo inválido')
      if (seen.has(email)) throw new Error('Correo duplicado en el archivo')
      const nombre = (fields[nombreIdx] || '').trim()
      const apellido = (fields[apellidoIdx] || '').trim()
      if (!nombre || !apellido) throw new Error('Nombre y apellido son obligatorios')
      if (nombre.length > 80 || apellido.length > 80) throw new Error('Nombre o apellido demasiado largo')
      const area = areaIdx !== -1 ? (fields[areaIdx] || '').trim() : ''
      if (area.length > 100) throw new Error('Área demasiado larga')
      seen.add(email)
      rows.push({ email, nombre, apellido, area })
    } catch (error) {
      issues.push(`Fila ${i + 1}: ${error.message}`)
    }
  }
  if (!rows.length && !issues.length) {
    if (skippedSample) throw new Error('Agrega al menos un participante real en la plantilla.')
    throw new Error('La plantilla está vacía.')
  }
  return { rows, issues }
}
