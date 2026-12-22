// entrepreneurship.service — orquestación de negocio para Emprendimiento.
const {
  generarPlanConsultoria,
  generarOfertaFractional,
  isProviderReady,
  TASKS,
} = require('../../platform/ai');
const repo = require('./entrepreneurship.repository');
const { getCuratedFractionalPlatforms } = require('./fractionalPlatforms');
const { fetchRemoteJobs } = require('./remoteJobs.service');
const { getFxRates } = require('../../platform/fx/rates.service');

class DomainError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function buildPerfilSnapshot(profile) {
  const jp = profile?.job_search_profile || {};
  const p = jp.perfil || {};
  const auto = jp.autoconocimiento || {};
  const oferta = jp.oferta || {};
  return {
    nombre_cargo: p.nombre_cargo || '',
    cargo_objetivo: p.nombre_cargo || '',
    nivel_cargo: p.nivel_cargo || profile?.nivel_cargo || '',
    experiencia_anios: p.experiencia_anios ?? null,
    pais: p.pais || profile?.pais || '',
    ciudad: p.ciudad || profile?.ciudad || '',
    moneda: p.moneda || 'USD',
    areas: p.areas || (profile?.area ? String(profile.area).split(', ').filter(Boolean) : []),
    industrias: p.industrias || profile?.industrias_deseadas || [],
    hard_skills: auto.hard_skills || [],
    soft_skills: auto.soft_skills || [],
    oferta_valor: oferta.oferta_valor || '',
    ikigai_bueno: oferta.ikigai_bueno || '',
    ikigai_pagar: oferta.ikigai_pagar || '',
    idiomas: Array.isArray(p.idiomas) && p.idiomas.length ? p.idiomas : (profile?.idiomas || []),
  };
}

function buildCvFallbackFromProfile(profile) {
  const orig = profile?.job_search_profile?.cv_datos_originales?.datos;
  if (!orig || typeof orig !== 'object') return '';
  try {
    return JSON.stringify(orig).slice(0, 4000);
  } catch {
    return '';
  }
}

async function getOverview(db, userId) {
  const [{ profile, cvText }, plans] = await Promise.all([
    repo.getUserContext(db, userId),
    repo.getPlans(db, userId),
  ]);
  const snapshot = buildPerfilSnapshot(profile);
  const franchisesEnabled = await repo.isFranchisesEnabled(db, profile?.company_id || null);
  const hasCv = Boolean(cvText || buildCvFallbackFromProfile(profile));
  const hasProfileContext = Boolean(
    snapshot.hard_skills.length ||
    snapshot.oferta_valor ||
    snapshot.nombre_cargo ||
    hasCv,
  );
  return {
    plans,
    franchisesEnabled,
    readiness: {
      hasCv,
      hasProfileContext,
      cargo: snapshot.nombre_cargo || '',
      idiomasCount: Array.isArray(snapshot.idiomas) ? snapshot.idiomas.length : 0,
    },
  };
}

async function createConsultingPlan(db, userId, { enfoque = '' } = {}) {
  if (!isProviderReady(TASKS.ENTREPRENEURSHIP_CONSULTING)) {
    throw new DomainError('Servicio de IA no disponible temporalmente.', 503);
  }
  const { profile, cvText } = await repo.getUserContext(db, userId);
  const snapshot = buildPerfilSnapshot(profile);
  const effectiveCv = cvText || buildCvFallbackFromProfile(profile);

  const plan = await generarPlanConsultoria(
    { perfil: snapshot, cvText: effectiveCv, enfoque },
    { tenant: profile?.company_id || null },
  );

  try {
    await repo.upsertPlan(db, userId, 'consulting', plan);
  } catch (err) {
    // No perder el plan generado si la tabla aún no fue migrada en staging
    if (err?.code !== '42P01') throw err;
  }
  // Best-effort: registrar copia en cv_results para que aparezca en Mis Documentos → Reportes
  try {
    await db.from('cv_results').insert({
      user_id: userId,
      tipo: 'optimize',
      contenido: JSON.stringify(plan),
      metadata: {
        subtipo: 'plan_consultoria',
        filename: `Plan de Consultoría ${new Date().toISOString().slice(0, 10)}.pdf`,
        enfoque: String(enfoque || '').slice(0, 200),
      },
    });
  } catch {
    // no bloqueante si falla el registro en historial de documentos
  }
  return plan;
}

async function createFractionalOffer(db, userId, { rolObjetivo = '' } = {}) {
  if (!isProviderReady(TASKS.ENTREPRENEURSHIP_FRACTIONAL)) {
    throw new DomainError('Servicio de IA no disponible temporalmente.', 503);
  }
  const { profile, cvText } = await repo.getUserContext(db, userId);
  const snapshot = buildPerfilSnapshot(profile);
  const effectiveCv = cvText || buildCvFallbackFromProfile(profile);

  const offer = await generarOfertaFractional(
    { perfil: snapshot, cvText: effectiveCv, rolObjetivo: rolObjetivo || snapshot.nombre_cargo },
    { tenant: profile?.company_id || null },
  );

  try {
    await repo.upsertPlan(db, userId, 'fractional', offer);
  } catch (err) {
    if (err?.code !== '42P01') throw err;
  }
  return offer;
}

async function getFractionalPlatforms(db, userId, { specialty = '', region = '', role = '' } = {}) {
  let effectiveRole = role;
  if (!effectiveRole) {
    const { profile } = await repo.getUserContext(db, userId);
    effectiveRole = buildPerfilSnapshot(profile).nombre_cargo || '';
  }
  return {
    platforms: getCuratedFractionalPlatforms({ specialty, region, role: effectiveRole }),
    roleUsed: effectiveRole,
  };
}

async function getRemoteJobs(db, userId, { query = '', includeB2 = false, language = 'all', latamOnly = false } = {}) {
  const { profile } = await repo.getUserContext(db, userId);
  const snapshot = buildPerfilSnapshot(profile);
  return fetchRemoteJobs({
    query,
    candidateIdiomas: snapshot.idiomas,
    includeB2,
    languageFilter: language,
    latamOnly,
  });
}

async function getFranchises(db, userId, { sector, country, maxInvestment } = {}) {
  const { profile } = await repo.getUserContext(db, userId);
  const enabled = await repo.isFranchisesEnabled(db, profile?.company_id || null);
  if (!enabled) {
    return { enabled: false, franchises: [] };
  }
  const [franchises, fx] = await Promise.all([
    repo.listActiveFranchises(db, { sector, country, maxInvestment }),
    getFxRates(),
  ]);
  return {
    enabled: true,
    franchises,
    fx,
    userCountry: profile?.pais || null,
  };
}

module.exports = {
  DomainError,
  getOverview,
  createConsultingPlan,
  createFractionalOffer,
  getFractionalPlatforms,
  getRemoteJobs,
  getFranchises,
};
