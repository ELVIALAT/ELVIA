// La plantilla de participantes admite CSV de Excel con comas o punto y coma.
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
  const lines = text.trim().replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)
  const separator = lines[0].includes(';') ? ';' : ','
  const header = splitRow(lines[0], separator).map(h => h.toLowerCase())
  if (!header.includes('email') || new Set(header).size !== header.length)
    throw new Error('Usa la plantilla con una columna email y encabezados únicos.')
  const rows = [], issues = [], seen = new Set()
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    try {
      const fields = splitRow(lines[i], separator)
      if (fields.length !== header.length) throw new Error('Número de columnas incorrecto')
      const email = fields[header.indexOf('email')].toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
        throw new Error('Correo inválido')
      if (seen.has(email)) throw new Error('Correo duplicado en el archivo')
      const nombre = fields[header.indexOf('nombre')] || ''
      const apellido = fields[header.indexOf('apellido')] || ''
      if (nombre.length > 80 || apellido.length > 80) throw new Error('Nombre o apellido demasiado largo')
      seen.add(email)
      rows.push({ email, nombre, apellido })
    } catch (error) {
      issues.push(`Fila ${i + 1}: ${error.message}`)
    }
  }
  if (!rows.length && !issues.length) throw new Error('La plantilla está vacía.')
  return { rows, issues }
}
