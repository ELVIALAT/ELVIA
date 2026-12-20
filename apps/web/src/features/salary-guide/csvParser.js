// features/salary-guide/csvParser.js — Parser RFC-4180 ligero (con soporte BOM y punto y coma).

function detectDelimiter(headerLine) {
  const commas = (headerLine.match(/,/g) || []).length
  const semis = (headerLine.match(/;/g) || []).length
  return semis > commas ? ';' : ','
}

function parseLine(line, delimiter) {
  const cells = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

export function parseSalaryCsv(rawText) {
  const text = String(rawText || '').replace(/^\uFEFF/, '')
  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  if (rawLines.length < 2) {
    return { headers: [], rows: [], error: 'El CSV debe incluir encabezados y al menos una fila de datos.' }
  }

  const delimiter = detectDelimiter(rawLines[0])
  const headers = parseLine(rawLines[0], delimiter).map((h) => h.trim().toLowerCase())
  const rows = rawLines.slice(1).map((line) => {
    const values = parseLine(line, delimiter)
    const obj = {}
    headers.forEach((h, idx) => {
      if (h) obj[h] = values[idx] ?? ''
    })
    return obj
  })

  return { headers, rows, error: null }
}
