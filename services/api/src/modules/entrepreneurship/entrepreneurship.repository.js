// entrepreneurship.repository — acceso a datos de Emprendimiento bajo RLS + config global.
const { supabaseAdmin } = require('../../lib/supabase');

async function getUserContext(db, userId) {
  // select('*') tolera diferencias de columnas opcionales entre instancias Supabase (RLS restringe a auth.uid() = id)
  const { data: profile, error: profErr } = await db
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (profErr) throw profErr;

  // Último CV del usuario (excluyendo infografías JSON) — columna real: contenido
  const { data: cvRows } = await db
    .from('cv_results')
    .select('contenido, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(5);

  const latestCv = (cvRows || []).find((r) => {
    const txt = String(r?.contenido || '').trim();
    return txt.length > 40 && !txt.startsWith('{');
  });

  return {
    profile: profile || null,
    cvText: latestCv?.contenido || '',
  };
}

async function getPlans(db, userId) {
  const { data, error } = await db
    .from('entrepreneurship_plans')
    .select('id, plan_type, payload, updated_at, expires_at')
    .eq('user_id', userId)
    .gt('expires_at', new Date().toISOString());
  if (error) {
    // Si la migración aún no se aplicó en un entorno nuevo, degradar con gracia en lectura
    if (error.code === '42P01') return { consulting: null, fractional: null };
    throw error;
  }
  const result = { consulting: null, fractional: null };
  for (const row of data || []) {
    if (row.plan_type === 'consulting' || row.plan_type === 'fractional') {
      result[row.plan_type] = { ...row.payload, updated_at: row.updated_at, expires_at: row.expires_at };
    }
  }
  return result;
}

async function upsertPlan(db, userId, planType, payload) {
  const nowIso = new Date().toISOString();
  const expiresIso = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await db
    .from('entrepreneurship_plans')
    .upsert(
      {
        user_id: userId,
        plan_type: planType,
        payload,
        updated_at: nowIso,
        expires_at: expiresIso,
      },
      { onConflict: 'user_id,plan_type' },
    )
    .select('id, plan_type, payload, updated_at, expires_at')
    .single();
  if (error) throw error;
  return data;
}

/**
 * Resuelve si Franquicias está habilitado para el usuario:
 * 1) Kill-switch global en landing_config ('franchises_enabled')
 * 2) Kill-switch por empresa cliente en companies.franchises_enabled (si pertenece a un tenant)
 */
async function isFranchisesEnabled(db, companyId, adminDb = supabaseAdmin) {
  const reader = adminDb || db;
  try {
    const { data: cfg } = await reader
      .from('landing_config')
      .select('config_value')
      .eq('config_key', 'franchises_enabled')
      .maybeSingle();

    if (cfg && String(cfg.config_value).toLowerCase() === 'false') {
      return false;
    }

    if (companyId) {
      const { data: comp } = await reader
        .from('companies')
        .select('franchises_enabled')
        .eq('id', companyId)
        .maybeSingle();
      if (comp && comp.franchises_enabled === false) {
        return false;
      }
    }
  } catch {
    // Si aún no existe la columna o tabla, default seguro: habilitado en MVP
  }
  return true;
}

async function listActiveFranchises(db, { sector, country, maxInvestment } = {}) {
  let query = db
    .from('franchises')
    .select('id, name, slug, logo_url, sector, country, city, currency_code, regions, investment_min_local, investment_max_local, investment_min_usd, investment_max_usd, franchise_fee_usd, royalty_info, estimated_roi_months, summary, highlights, partner_name, partner_verified, info_url, is_featured')
    .eq('is_active', true)
    .order('is_featured', { ascending: false })
    .order('name', { ascending: true })
    .range(0, 99);

  if (sector && sector !== 'todos') query = query.eq('sector', sector);
  if (country && country !== 'todos') query = query.eq('country', country);
  if (Number.isFinite(Number(maxInvestment)) && Number(maxInvestment) > 0) {
    query = query.lte('investment_min_usd', Number(maxInvestment));
  }

  const { data, error } = await query;
  if (error) {
    if (error.code === '42P01') return [];
    throw error;
  }
  return data || [];
}

module.exports = {
  getUserContext,
  getPlans,
  upsertPlan,
  isFranchisesEnabled,
  listActiveFranchises,
};
