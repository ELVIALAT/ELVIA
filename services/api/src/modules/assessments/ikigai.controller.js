// ikigai.controller — capa HTTP de Ikigai 2.0 (cero err.message crudo en 5xx, Cache-Control: no-store).
const svc = require('./ikigai.service');
const { getAiContext } = require('../../platform/ai/context');

function resolveLocale(req) {
  const header = req.headers['x-elvia-locale'];
  const aiLoc = getAiContext().locale;
  const raw = req.query?.locale || header || aiLoc || 'es';
  return String(raw).toLowerCase().startsWith('en') ? 'en' : 'es';
}

function handleErr(err, res, tag, fallbackMsg) {
  if (typeof err?.status === 'number' && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(`[assessments/ikigai/${tag}]`, err?.message || err);
  return res.status(500).json({ error: fallbackMsg });
}

async function getQuestions(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const locale = resolveLocale(req);
    return res.json(svc.getQuestions(locale));
  } catch (err) {
    return handleErr(err, res, 'questions', 'No pudimos cargar el instrumento de Ikigai 2.0.');
  }
}

async function getLatest(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const locale = resolveLocale(req);
    const data = await svc.getLatest(req.supabase, req.user.id, { locale });
    return res.json(data);
  } catch (err) {
    return handleErr(err, res, 'latest', 'No pudimos cargar tu evaluación de Ikigai.');
  }
}

async function submit(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const locale = resolveLocale(req);
    const ctx = { tenant: getAiContext().tenant || null };
    const result = await svc.submitAssessment(req.supabase, req.user.id, req.body, locale, ctx);
    return res.status(201).json(result);
  } catch (err) {
    return handleErr(err, res, 'submit', 'No pudimos procesar tu evaluación de Ikigai.');
  }
}

module.exports = {
  getQuestions,
  getLatest,
  submit,
};
