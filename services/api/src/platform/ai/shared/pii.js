// Anti-alucinación de PII de contacto + bloque de datos verificados.
// Portado verbatim desde deepseekService (camino vivo). NO inventamos PII jamás:
// si el modelo devuelve un email/URL que no estaba en el input ni en el perfil verificado, se elimina.

const _emailRegex = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const _urlRegex = /(https?:\/\/[^\s|<>"']+|(?:linkedin\.com|github\.com|behance\.net|dribbble\.com|medium\.com|notion\.so)\/[^\s|<>"']+)/gi;
// Teléfono real: opcional +código de país, opcional (código de área) balanceado, y bloques de dígitos.
// Evita capturar paréntesis sueltos (ej. "2018 - 2020 (2") o cifras financieras con separadores de miles.
const _phoneRegex = /(?:\+\d{1,3}[\s\-.]?)?(?:\(\d{1,4}\)[\s\-.]?)?\d[\d\s\-.]{5,}\d/g;
const _thousandsNumberRegex = /^\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?$/;
const _yearRangeRegex = /^(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}$/;
const _currencyPrefixRegex = /(?:\$|USD|US\$|MXN|COP|EUR|PEN|CLP|ARS|BRL|GBP|€)\s*$/i;

const extraerEmails = (text) => { if (!text) return new Set(); return new Set((text.match(_emailRegex) || []).map(s => s.toLowerCase().trim())); };
const extraerUrls = (text) => { if (!text) return new Set(); return new Set((text.match(_urlRegex) || []).map(s => s.toLowerCase().trim().replace(/[.,;]$/, ''))); };
const extraerTelefonos = (text) => { if (!text) return new Set(); return new Set((text.match(_phoneRegex) || []).map(s => s.replace(/\D/g, '')).filter(s => s.length >= 7)); };

const sanitizarContactoAlucinado = (cvOptimizado, cvOriginal, perfilVerificado = {}) => {
  if (!cvOptimizado) return { cv: cvOptimizado, hallucinated: [] };
  const emailsPermitidos = extraerEmails(cvOriginal);
  if (perfilVerificado.email) emailsPermitidos.add(perfilVerificado.email.toLowerCase().trim());
  const urlsPermitidas = extraerUrls(cvOriginal);
  if (perfilVerificado.linkedin_url) urlsPermitidas.add(perfilVerificado.linkedin_url.toLowerCase().trim());
  const telefonosPermitidos = extraerTelefonos(cvOriginal);
  if (perfilVerificado.telefono1) { const t = String(perfilVerificado.telefono1).replace(/\D/g, ''); if (t.length >= 7) telefonosPermitidos.add(t); }
  if (perfilVerificado.indicativo1 && perfilVerificado.telefono1) { const t = (String(perfilVerificado.indicativo1) + String(perfilVerificado.telefono1)).replace(/\D/g, ''); if (t.length >= 7) telefonosPermitidos.add(t); }

  const hallucinated = [];
  let cv = cvOptimizado;
  const emailsEnOutput = cvOptimizado.match(_emailRegex) || [];
  for (const email of emailsEnOutput) {
    if (!emailsPermitidos.has(email.toLowerCase().trim())) {
      hallucinated.push(`email:${email}`);
      cv = cv.replace(new RegExp(`\\s*\\|\\s*${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\|?\\s*`, 'gi'), '');
    }
  }
  const urlsEnOutput = cvOptimizado.match(_urlRegex) || [];
  for (const url of urlsEnOutput) {
    const norm = url.toLowerCase().trim().replace(/[.,;]$/, '');
    let permitida = false;
    for (const ok of urlsPermitidas) { if (norm.includes(ok.replace(/^https?:\/\//, '')) || ok.includes(norm.replace(/^https?:\/\//, ''))) { permitida = true; break; } }
    if (!permitida) {
      hallucinated.push(`url:${url}`);
      cv = cv.replace(new RegExp(`\\s*\\|\\s*${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\|?\\s*`, 'gi'), '');
    }
  }
  const phoneMatches = [...cv.matchAll(_phoneRegex)];
  for (const m of phoneMatches) {
    const trimmed = m[0].trim();
    // Evitar falsos positivos: rangos de años ("2020 - 2024"), montos con separador de miles
    // LATAM ("1.200.000", "2.500.000") y cifras precedidas por moneda ("$2.300.000", "USD 1500000").
    if (_yearRangeRegex.test(trimmed)) continue;
    if (_thousandsNumberRegex.test(trimmed)) continue;
    const prefix = cv.slice(Math.max(0, m.index - 8), m.index);
    if (_currencyPrefixRegex.test(prefix)) continue;

    const digits = trimmed.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) continue;
    let permitido = false;
    for (const ok of telefonosPermitidos) {
      if (digits === ok || digits.endsWith(ok) || ok.endsWith(digits)) {
        permitido = true;
        break;
      }
    }
    if (!permitido) {
      hallucinated.push(`phone:${trimmed}`);
      const esc = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      cv = cv.replace(new RegExp(`\\s*\\|\\s*${esc}|${esc}\\s*\\|?\\s*`, 'i'), '');
    }
  }
  cv = cv.replace(/\s*\|\s*\|\s*/g, ' | ').replace(/^\s*\|\s*/gm, '').replace(/\s*\|\s*$/gm, '');
  return { cv: cv.trim(), hallucinated };
};

const construirBloqueVerificado = (perfilVerificado = {}) => {
  const p = perfilVerificado;
  const lineas = [];
  if (p.nombre1 || p.apellido1) lineas.push(`- Nombre completo: ${[p.nombre1, p.apellido1].filter(Boolean).join(' ')}`);
  if (p.email) lineas.push(`- Email: ${p.email}`);
  if (p.telefono1) lineas.push(`- Teléfono: ${p.indicativo1 || ''} ${p.telefono1}`.trim());
  if (p.pais) lineas.push(`- País: ${p.pais}`);
  if (p.ciudad) lineas.push(`- Ciudad: ${p.ciudad}`);
  if (p.linkedin_url) lineas.push(`- LinkedIn: ${p.linkedin_url}`);
  if (lineas.length === 0) return '';
  return `\n═══════════════════════════════════════════════════════════════════\nDATOS DE CONTACTO VERIFICADOS DEL USUARIO:\n${lineas.join('\n')}\n\nREGLA: usa estos datos TEXTUALMENTE si aparecen en el CV. NO uses ningún dato que no esté aquí ni en el CV original. Si falta, OMÍTELO.\n═══════════════════════════════════════════════════════════════════\n`;
};

module.exports = { sanitizarContactoAlucinado, construirBloqueVerificado };
