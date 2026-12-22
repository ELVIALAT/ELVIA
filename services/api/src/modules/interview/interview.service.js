// interview.service — lógica de negocio. No conoce HTTP; usa el repository.
const {
  generarPreguntasEntrevista,
  evaluarEntrevista,
  analizarEntornoEntrevista,
} = require('../../platform/ai');
const repo = require('./interview.repository');

class ValidationError extends Error { constructor(m) { super(m); this.code = 'VALIDATION'; } }

// Genera las preguntas de la entrevista (negocio puro, sin DB).
async function generarPreguntas(body) {
  const { empresa, cargo, entrevistador, descripcion, numPreguntas, cv_base } = body;
  if (!cargo) throw new ValidationError('El campo cargo es requerido');

  const preguntas = await generarPreguntasEntrevista({
    empresa: empresa || 'la empresa',
    cargo,
    entrevistador: entrevistador || 'HR',
    descripcion: descripcion || '',
    numPreguntas: Math.min(Math.max(parseInt(numPreguntas) || 10, 5), 20),
    cv_base: cv_base || '',
  });
  return { preguntas };
}

// Evalúa la entrevista y persiste el reporte final (no el feedback por pregunta).
async function evaluar(db, userId, body) {
  const { empresa, cargo, entrevistador, preguntas, respuestas, feedbackPorPregunta, esFinal, cv_base } = body;
  if (!preguntas?.length || !respuestas?.length) {
    throw new ValidationError('Faltan preguntas o respuestas');
  }

  const resultado = await evaluarEntrevista({
    empresa: empresa || 'la empresa',
    cargo,
    entrevistador: entrevistador || 'HR',
    preguntas,
    respuestas,
    feedbackPorPregunta: !!feedbackPorPregunta,
    cv_base: cv_base || '',
  });

  // Guarda evaluaciones finales (o cuando esFinal=true aunque el usuario haya elegido feedback por pregunta).
  if ((esFinal === true || !feedbackPorPregunta) && db && userId) {
    await repo.saveReport(db, userId, { resultado, preguntas, respuestas, cargo, empresa, entrevistador });
  }

  return resultado;
}

// Evalúa 1 fotograma efímero de cámara con opt-in explícito.
// PRIVACIDAD B2B: la imagen jamás se persiste en DB, Storage ni logs.
async function analizarEntorno(body) {
  const { imageBase64, mediaType, metricasLocales, consentimiento } = body || {};
  if (consentimiento !== true || !imageBase64) {
    throw new ValidationError('Se requiere consentimiento explícito e imagen válida');
  }

  const match = String(imageBase64).match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i);
  const cleanBase64 = (match ? match[2] : String(imageBase64)).replace(/\s+/g, '');
  const resolvedMediaType = mediaType || (match ? match[1].toLowerCase() : 'image/jpeg');

  return analizarEntornoEntrevista({
    imageBase64: cleanBase64,
    mediaType: resolvedMediaType,
    metricasLocales: metricasLocales || null,
  });
}

module.exports = { generarPreguntas, evaluar, analizarEntorno, ValidationError };
