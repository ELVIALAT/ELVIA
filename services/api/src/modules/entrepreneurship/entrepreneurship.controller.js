// entrepreneurship.controller — capa HTTP del módulo Emprendimiento (cero err.message crudo en 5xx).
const svc = require('./entrepreneurship.service');

function handleErr(err, res, tag, fallbackMsg) {
  if (typeof err?.status === 'number' && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(`[entrepreneurship/${tag}]`, err?.message || err);
  return res.status(500).json({ error: fallbackMsg });
}

async function overview(req, res) {
  try {
    return res.json(await svc.getOverview(req.supabase, req.user.id));
  } catch (err) {
    return handleErr(err, res, 'overview', 'No pudimos cargar tu espacio de Emprendimiento.');
  }
}

async function consultingPlan(req, res) {
  try {
    const plan = await svc.createConsultingPlan(req.supabase, req.user.id, req.body);
    return res.json({ plan });
  } catch (err) {
    return handleErr(err, res, 'consulting-plan', 'No pudimos generar tu plan de consultoría. Intenta de nuevo en un momento.');
  }
}

async function fractionalOffer(req, res) {
  try {
    const offer = await svc.createFractionalOffer(req.supabase, req.user.id, req.body);
    return res.json({ offer });
  } catch (err) {
    return handleErr(err, res, 'fractional-offer', 'No pudimos generar tu oferta de valor Fractional. Intenta de nuevo en un momento.');
  }
}

async function fractionalPlatforms(req, res) {
  try {
    const data = await svc.getFractionalPlatforms(req.supabase, req.user.id, {
      specialty: req.query.specialty || '',
      region: req.query.region || '',
      role: req.query.role || '',
    });
    return res.json(data);
  } catch (err) {
    return handleErr(err, res, 'fractional-platforms', 'No pudimos cargar el directorio de plataformas Fractional.');
  }
}

async function remoteJobs(req, res) {
  try {
    const includeB2 = String(req.query.includeB2 || '').toLowerCase() === 'true';
    const latamOnly = String(req.query.latamOnly || '').toLowerCase() === 'true';
    const data = await svc.getRemoteJobs(req.supabase, req.user.id, {
      query: req.query.q || '',
      includeB2,
      language: req.query.lang || 'all',
      latamOnly,
    });
    return res.json(data);
  } catch (err) {
    return handleErr(err, res, 'remote-jobs', 'No pudimos consultar las vacantes remotas en este momento.');
  }
}

async function franchises(req, res) {
  try {
    const data = await svc.getFranchises(req.supabase, req.user.id, {
      sector: req.query.sector || 'todos',
      country: req.query.country || 'todos',
      maxInvestment: req.query.maxInvestment || null,
    });
    return res.json(data);
  } catch (err) {
    return handleErr(err, res, 'franchises', 'No pudimos cargar el catálogo de franquicias.');
  }
}

module.exports = {
  overview,
  consultingPlan,
  fractionalOffer,
  fractionalPlatforms,
  remoteJobs,
  franchises,
};
