// interview.controller — capa HTTP. Delega al service y mapea errores.
const svc = require('./interview.service');
const tts = require('./interview.tts');
const { getAiContext } = require('../../platform/ai/context');

// POST /api/interview/tts — voz premium del entrevistador (devuelve audio mp3).
async function speak(req, res, next) {
  try {
    const { text, voice, locale: bodyLocale } = req.body; // validado por Zod
    const rawHeader = req.headers?.['x-elvia-locale'];
    const headerLocale = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    const locale = bodyLocale || headerLocale || getAiContext().locale || 'es';
    const audio = await tts.synthesize(text, voice, locale);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', audio.length);
    res.setHeader('Cache-Control', 'no-store');
    return res.send(audio);
  } catch (err) {
    if (err.code === 'TTS_DISABLED') return res.status(503).json({ error: err.message });
    if (err.code === 'EMPTY') return res.status(400).json({ error: err.message });
    // Errores del proveedor TTS externo (clave vencida, cuota, red) degradan limpiamente a 503
    // para que el cliente use la voz neuronal del navegador sin ensuciar alertas 5xx.
    console.warn('[interview/tts] degradando a fallback navegador:', err.status || err.code || err.message);
    return res.status(503).json({ error: 'Voz premium temporalmente no disponible' });
  }
}

async function generarPreguntas(req, res, next) {
  try {
    return res.json(await svc.generarPreguntas(req.body));
  } catch (err) {
    if (err.code === 'VALIDATION') return res.status(400).json({ error: err.message });
    next(err);
  }
}

async function evaluar(req, res, next) {
  try {
    return res.json(await svc.evaluar(req.supabase, req.user?.id, req.body));
  } catch (err) {
    if (err.code === 'VALIDATION') return res.status(400).json({ error: err.message });
    next(err);
  }
}

async function analizarEntorno(req, res, next) {
  try {
    const result = await svc.analizarEntorno(req.body);
    res.setHeader('Cache-Control', 'no-store');
    return res.json(result);
  } catch (err) {
    if (err.code === 'VALIDATION') return res.status(400).json({ error: err.message });
    next(err);
  }
}

module.exports = { generarPreguntas, evaluar, speak, analizarEntorno };
