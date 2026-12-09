// competencies.controller — capa HTTP del módulo Competencias 2.0 (cero err.message crudo en 5xx).
const svc = require('./competencies.service');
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
  console.error(`[competencies/${tag}]`, err?.message || err);
  return res.status(500).json({ error: fallbackMsg });
}

async function getInstrument(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const band = req.query?.band ? String(req.query.band).trim() : null;
    const locale = resolveLocale(req);
    const data = await svc.getInstrument(req.supabase, req.user.id, { band, locale });
    return res.json(data);
  } catch (err) {
    return handleErr(err, res, 'instrument', 'No pudimos cargar el instrumento de competencias.');
  }
}

async function getLatest(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const locale = resolveLocale(req);
    const data = await svc.getLatest(req.supabase, req.user.id, { locale });
    return res.json(data);
  } catch (err) {
    return handleErr(err, res, 'latest', 'No pudimos cargar tu evaluación de competencias.');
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
    return handleErr(err, res, 'submit', 'No pudimos procesar tu evaluación de competencias.');
  }
}

async function toggleAction(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await svc.upsertActionProgress(req.supabase, req.user.id, req.body);
    return res.json(data);
  } catch (err) {
    return handleErr(err, res, 'actions', 'No pudimos guardar el avance de la acción.');
  }
}

async function getWeeklyPlan(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const locale = resolveLocale(req);
    const weekKey = req.query?.week ? String(req.query.week).trim() : null;
    const data = await svc.getWeeklyPlan(req.supabase, req.user.id, { locale, weekKey });
    return res.json(data);
  } catch (err) {
    return handleErr(err, res, 'weekly-plan', 'No pudimos cargar tu plan semanal.');
  }
}

async function toggleWeeklyCheck(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await svc.toggleWeeklyCheckin(req.supabase, req.user.id, req.body);
    return res.json(data);
  } catch (err) {
    return handleErr(err, res, 'weekly-check', 'No pudimos actualizar tu bloque semanal.');
  }
}

async function updateDigestPreference(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await svc.updateDigestPreference(req.supabase, req.user.id, req.body.optOut);
    return res.json(data);
  } catch (err) {
    return handleErr(err, res, 'digest-pref', 'No pudimos actualizar tu preferencia de correo semanal.');
  }
}

module.exports = {
  getInstrument,
  getLatest,
  submit,
  toggleAction,
  getWeeklyPlan,
  toggleWeeklyCheck,
  updateDigestPreference,
};
