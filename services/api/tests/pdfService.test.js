const { generarPDF } = require('../src/services/pdfService');
const { generarWord } = require('../src/services/wordService');

describe('Exportación de CV Harvard (pdfService & wordService)', () => {
  const sampleCv = [
    'ALEJANDRO QA',
    'Ciudad de México, México | +52 5512345678 | alejandro@empresa.com',
    '────────────────────────────────────',
    'RESUMEN PROFESIONAL',
    'Director de Operaciones con ahorro ≥ €50,000 anuales → crecimiento sostenible.',
    '',
    'HABILIDADES & COMPETENCIAS',
    '• Estrategia corporativa ✓ Liderazgo',
    '• Operaciones LATAM ≈ 45 personas',
    '',
    'EXPERIENCIA PROFESIONAL',
    'Empresa Tech LATAM — Director de Operaciones | CDMX | 2020 - 2026',
    '• Reduje costos operativos en 18% manteniendo SLA ≥ 99%.',
  ].join('\n');

  test('generarPDF produce un buffer PDF válido sin fallar con símbolos Unicode (€, →, ≥, ✓, ≈)', async () => {
    const buf = await generarPDF(sampleCv);
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.length).toBeGreaterThan(500);
    expect(buf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  test('generarWord produce un buffer DOCX válido con encabezados con &', async () => {
    const buf = await generarWord(sampleCv);
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.length).toBeGreaterThan(1000);
    // Archivos .docx son ZIP (magic bytes PK)
    expect(buf.subarray(0, 2).toString('ascii')).toBe('PK');
  });
});
