// Servicio central del Centro de Control de Mailings y Automatizaciones ELVIA.
// Costo IA: $0 (100% determinístico). Tope duro: 200 correos por corrida.
const { resend, FROM_EMAIL, escapeHtml } = require('../../platform/email/client');
const { buildWeeklyDigestEmail } = require('../../platform/email/transactional');
const {
  buildInactivity14dEmail,
  buildLicenseEnding15dEmail,
  buildHrWeeklyExecutiveDigestEmail,
  buildHrLicenseExpiryAlertEmail,
} = require('../../platform/email/automations');
const {
  buildManagedLicenseEmail,
} = require('../../platform/email/tenancy');
const { runWeeklyDigestJob } = require('../competencies/weeklyDigest.job');
const { getCurrentIsoWeekKey } = require('../competencies/weeklyPlan.builder');
const { recordAuditEvent } = require('../admin/audit.service');
const {
  AUTOMATION_KEYS,
  CRITICAL_KEYS,
} = require('./mailings.catalog');

const HARD_BATCH_CAP = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function appBaseUrl() {
  return (process.env.FRONTEND_URL || 'https://elvia.lat').trim().replace(/\/+$/, '');
}

async function defaultSendEmail({ to, subject, text, html }) {
  if (!process.env.RESEND_API_KEY || !resend) {
    throw httpError(503, 'RESEND_API_KEY no configurada.');
  }
  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to,
    reply_to: 'soporte@elvia.lat',
    subject,
    text,
    html,
  });
  if (error) {
    throw new Error(error.message || 'Error enviando correo vía Resend');
  }
}

function extractProgreso(jp) {
  if (!jp || typeof jp !== 'object') return 0;
  return Math.min(100, Math.max(0, Math.round(Number(jp.progreso_global || jp.progreso || 0))));
}

function daysSince(isoDate, nowMs) {
  if (!isoDate) return null;
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return null;
  return Math.floor((nowMs - ts) / DAY_MS);
}

function daysUntil(isoDate, nowMs) {
  if (!isoDate) return null;
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return null;
  return Math.ceil((ts - nowMs) / DAY_MS);
}

async function markEmailSent(db, userId, emailType, metadata = {}) {
  const { error } = await db
    .from('email_log')
    .insert({ user_id: userId, email_type: emailType, metadata });
  if (error) {
    if (error.code === '23505') return false;
    throw error;
  }
  return true;
}

async function hasEmailBeenSent(db, userId, emailType) {
  const { data } = await db
    .from('email_log')
    .select('id')
    .eq('user_id', userId)
    .eq('email_type', emailType)
    .maybeSingle();
  return Boolean(data?.id);
}

/**
 * Resuelve qué empresas activas reciben una automatización según switch global + overrides:
 * - Global ON  → todas las activas excepto override `is_enabled = false`.
 * - Global OFF → ninguna, excepto las que tengan override `is_enabled = true`.
 */
async function resolveEnabledCompanies(db, key, targetCompanyId = null) {
  const { data: setting, error: sErr } = await db
    .from('email_automation_settings')
    .select('*')
    .eq('key', key)
    .maybeSingle();
  if (sErr) throw sErr;
  if (!setting) throw httpError(404, 'Automatización no encontrada.');

  let compQ = db
    .from('companies')
    .select('id, name, slug, primary_color, logo_url, default_locale, is_active')
    .eq('is_active', true);
  if (targetCompanyId) compQ = compQ.eq('id', targetCompanyId);
  const { data: companies, error: cErr } = await compQ.order('name').range(0, 499);
  if (cErr) throw cErr;

  const { data: overrides, error: oErr } = await db
    .from('company_email_overrides')
    .select('company_id, is_enabled')
    .eq('automation_key', key);
  if (oErr) throw oErr;

  const overrideMap = new Map();
  for (const row of (overrides || [])) {
    overrideMap.set(row.company_id, Boolean(row.is_enabled));
  }

  const enabled = (companies || []).filter((c) => {
    if (overrideMap.has(c.id)) return overrideMap.get(c.id);
    return Boolean(setting.is_enabled);
  });

  return { setting, enabledCompanies: enabled, overrideMap };
}

async function getOverview(db) {
  const thirtyDaysAgo = new Date(Date.now() - 30 * DAY_MS).toISOString();
  const [settingsRes, companiesRes, overridesRes, runsRes] = await Promise.all([
    db.from('email_automation_settings').select('*').order('audience').order('key'),
    db.from('companies').select('id, name, slug, primary_color, default_locale, is_active').eq('is_active', true).order('name').range(0, 499),
    db.from('company_email_overrides').select('company_id, automation_key, is_enabled, updated_at').range(0, 1999),
    db.from('email_dispatch_runs').select('*').order('created_at', { ascending: false }).limit(30),
  ]);

  if (settingsRes.error) throw settingsRes.error;
  if (companiesRes.error) throw companiesRes.error;
  if (overridesRes.error) throw overridesRes.error;
  if (runsRes.error) throw runsRes.error;

  const { data: runs30 } = await db
    .from('email_dispatch_runs')
    .select('sent_count, dry_run, trigger_source')
    .gte('created_at', thirtyDaysAgo)
    .range(0, 4999);

  const sent30d = (runs30 || [])
    .filter((r) => !r.dry_run && r.trigger_source !== 'test')
    .reduce((sum, r) => sum + (Number(r.sent_count) || 0), 0);

  const automations = settingsRes.data || [];
  const configurable = automations.filter((a) => !a.locked_required);
  const lastRunByKey = new Map();
  for (const r of (runsRes.data || [])) {
    if (!lastRunByKey.has(r.automation_key)) {
      lastRunByKey.set(r.automation_key, r);
    }
  }

  return {
    automations: automations.map((a) => ({
      ...a,
      last_run: lastRunByKey.get(a.key) || null,
    })),
    companies: companiesRes.data || [],
    overrides: overridesRes.data || [],
    recentRuns: runsRes.data || [],
    summary: {
      activeCount: configurable.filter((a) => a.is_enabled).length,
      totalConfigurable: configurable.length,
      criticalProtected: automations.filter((a) => a.locked_required).length,
      overridesCount: (overridesRes.data || []).length,
      sent30d,
    },
  };
}

async function updateAutomation(db, { key, input, actor, req }) {
  if (CRITICAL_KEYS.includes(key)) {
    throw httpError(400, 'Los correos críticos de seguridad e invitaciones no pueden desactivarse.');
  }
  const { data: existing, error: eErr } = await db
    .from('email_automation_settings')
    .select('*')
    .eq('key', key)
    .maybeSingle();
  if (eErr) throw eErr;
  if (!existing) throw httpError(404, 'Automatización no encontrada.');
  if (existing.locked_required) {
    throw httpError(400, 'Esta automatización es obligatoria y no puede modificarse.');
  }

  const patch = { updated_by: actor?.id || null };
  if (typeof input.is_enabled === 'boolean') patch.is_enabled = input.is_enabled;
  if (input.send_day_of_week !== undefined) patch.send_day_of_week = input.send_day_of_week;
  if (input.send_hour_utc !== undefined) patch.send_hour_utc = input.send_hour_utc;

  const { data: updated, error: uErr } = await db
    .from('email_automation_settings')
    .update(patch)
    .eq('key', key)
    .select('*')
    .single();
  if (uErr) throw uErr;

  await recordAuditEvent({
    actorId: actor?.id || null,
    actorRole: actor?.role || null,
    category: 'config',
    action: 'mailings.automation_updated',
    targetType: 'email_automation',
    targetId: key,
    metadata: { is_enabled: updated.is_enabled, send_day_of_week: updated.send_day_of_week, send_hour_utc: updated.send_hour_utc },
    req,
    statusCode: 200,
  }, { db });

  return updated;
}

async function upsertCompanyOverride(db, { companyId, key, mode, actor, req }) {
  if (CRITICAL_KEYS.includes(key)) {
    throw httpError(400, 'Los correos críticos no admiten overrides por empresa.');
  }
  const { data: setting } = await db
    .from('email_automation_settings')
    .select('key, locked_required')
    .eq('key', key)
    .maybeSingle();
  if (!setting) throw httpError(404, 'Automatización no encontrada.');
  if (setting.locked_required) throw httpError(400, 'Esta automatización es obligatoria.');

  if (mode === 'inherit') {
    const { error } = await db
      .from('company_email_overrides')
      .delete()
      .eq('company_id', companyId)
      .eq('automation_key', key);
    if (error) throw error;
  } else {
    const { error } = await db
      .from('company_email_overrides')
      .upsert({
        company_id: companyId,
        automation_key: key,
        is_enabled: mode === 'on',
        updated_by: actor?.id || null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'company_id,automation_key' });
    if (error) throw error;
  }

  await recordAuditEvent({
    actorId: actor?.id || null,
    actorRole: actor?.role || null,
    companyId,
    category: 'config',
    action: 'mailings.company_override_updated',
    targetType: 'company_email_override',
    targetId: `${companyId}:${key}`,
    metadata: { key, mode },
    req,
    statusCode: 200,
  }, { db });

  return { ok: true, company_id: companyId, automation_key: key, mode };
}

function buildSimpleLifecyclePreview({ key, locale, company }) {
  const isEn = locale === 'en';
  const name = company?.name || 'Telefónica México';
  const color = company?.primary_color || '#00B4B8';
  const base = appBaseUrl();
  const slug = company?.slug || 'telefonica-mx';
  const loginUrl = `${base}/empresas/${slug}/login`;
  const companySafe = escapeHtml(name);
  const colorSafe = /^#[0-9a-fA-F]{3,8}$/.test(String(color)) ? color : '#00B4B8';
  const logoSafe = escapeHtml(`${base}/LOGOS/ELVIA_logo_fondo_transparente.png`);

  if (key === 'activation_reminders') {
    return buildManagedLicenseEmail({
      company: {
        name,
        slug,
        primary_color: color,
        default_locale: locale,
      },
      activationUrl: `${base}/empresas/${slug}/activar?token=preview`,
      days: 3,
      expiresAt: new Date(Date.now() + 3 * DAY_MS).toISOString(),
      reminder: true,
    });
  }

  const meta = {
    onboarding_day1: {
      subject: isEn ? `Your ${name} access is ready — start in 5 minutes` : `Tu acceso a ${name} está listo — empieza en 5 minutos`,
      heading: isEn ? 'Start your transition with calm & structure' : 'Arranca tu transición con calma y estructura',
      body: isEn
        ? 'You activated your access 24 hours ago. Completing Self-Discovery unlocks your Harvard CV, LinkedIn® Pro, and Interview Simulator.'
        : 'Activaste tu acceso hace 24 horas. Completar Autoconocimiento desbloquea tu CV Harvard, LinkedIn® Pro y el Simulador de Entrevistas.',
      cta: isEn ? 'Start now →' : 'Empezar ahora →',
    },
    onboarding_day3: {
      subject: isEn ? '25% completed — you are close to unlocking your Harvard CV' : '25% completado — te falta poco para desbloquear tu CV Harvard',
      heading: isEn ? 'Keep your momentum going' : '¡Ya llevas un 25% de avance!',
      body: isEn
        ? 'Finish the remaining Self-Discovery pillars to unlock ATS CV optimization, job matching, and personalized interview practice.'
        : 'Completa los pilares restantes de Autoconocimiento para activar la optimización de CV ATS, el match de vacantes y tu simulador.',
      cta: isEn ? 'Continue where I left off →' : 'Continuar donde lo dejé →',
    },
    recap_day7: {
      subject: isEn ? '7 days on ELVIA — your week-one progress recap' : 'Llevas 7 días en ELVIA — resumen de tu primera semana',
      heading: isEn ? 'Your first week snapshot' : 'Tu progreso en los primeros 7 días',
      body: isEn
        ? 'Self-Discovery: 65% · Harvard CV: 1 generated · Vacancies analyzed: 3 · Interviews simulated: 1.'
        : 'Autoconocimiento: 65% · CV Harvard: 1 generado · Vacantes analizadas: 3 · Entrevistas simuladas: 1.',
      cta: isEn ? 'Open platform →' : 'Ir a la plataforma →',
    },
  }[key];

  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;background:#F4F8FB;padding:24px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#0B1F36;padding:20px 24px;border-bottom:3px solid ${colorSafe};">
          <img src="${logoSafe}" alt="ELVIA" style="height:24px;background:#FFFFFF;padding:4px 8px;border-radius:6px;display:block;" />
          <p style="margin:12px 0 0;font-size:11px;color:#00B4B8;font-weight:bold;text-transform:uppercase;letter-spacing:.08em;">${companySafe}</p>
          <h1 style="margin:4px 0 0;font-size:20px;color:#FFFFFF;">${escapeHtml(meta.heading)}</h1>
        </td></tr>
        <tr><td style="padding:24px;color:#334155;font-size:14px;line-height:1.6;">
          <p style="margin:0 0 20px;">${escapeHtml(meta.body)}</p>
          <div style="text-align:center;">
            <a href="${escapeHtml(loginUrl)}" style="display:inline-block;background:#0B1F36;color:#FFFFFF;padding:12px 26px;border-radius:10px;text-decoration:none;font-weight:bold;">${escapeHtml(meta.cta)}</a>
          </div>
        </td></tr>
        <tr><td style="padding:14px 24px;background:#F8FAFC;text-align:center;font-size:11px;color:#94A3B8;">© ${new Date().getFullYear()} ELVIA</td></tr>
      </table>
    </div>`;
  return { subject: meta.subject, text: `${meta.heading}\n\n${meta.body}\n\n${loginUrl}`, html };
}

function buildPreview(key, { locale = 'es', company = null } = {}) {
  if (!AUTOMATION_KEYS.includes(key)) {
    throw httpError(404, 'Automatización no válida para vista previa.');
  }
  const isEn = locale === 'en';
  const base = appBaseUrl();
  const weekKey = getCurrentIsoWeekKey(new Date());
  const companyName = company?.name || 'Telefónica México';
  const primaryColor = company?.primary_color || '#00B4B8';
  const slug = company?.slug || 'telefonica-mx';
  const loginUrl = `${base}/empresas/${slug}/login`;
  const portalUrl = `${base}/empresas/${slug}/hr`;

  switch (key) {
    case 'participant_weekly_digest':
      return buildWeeklyDigestEmail({
        nombre: 'Alejandro',
        locale,
        weekKey,
        completedCount: 3,
        totalCount: 6,
        companyName,
        primaryColor,
        topGaps: [
          { label: isEn ? 'AI & Data Literacy' : 'Alfabetización en IA y Datos', actionsPct: 33 },
          { label: isEn ? 'Strategic Influence' : 'Influencia Estratégica', actionsPct: 67 },
        ],
        slots: [
          {
            category: 'gap_focus',
            dayLabel: isEn ? 'Mon' : 'Lun',
            time: '09:00',
            title: isEn ? 'AI & Data Literacy sprint' : 'Sprint de IA y Datos',
            actionText: isEn ? 'Complete 1 practical exercise and log evidence.' : 'Completa 1 ejercicio aplicado y registra tu evidencia.',
          },
          {
            category: 'cv_linkedin',
            dayLabel: isEn ? 'Wed' : 'Mié',
            time: '11:00',
            title: isEn ? 'Refine CV achievements' : 'Refinar logros en CV Harvard',
            actionText: isEn ? 'Quantify 2 key results from your last leadership role.' : 'Cuantifica 2 resultados clave de tu último rol.',
          },
          {
            category: 'job_search',
            dayLabel: isEn ? 'Fri' : 'Vie',
            time: '10:00',
            title: isEn ? 'Target outreach' : 'Networking estratégico',
            actionText: isEn ? 'Contact 3 hiring managers aligned with your target band.' : 'Conecta con 3 líderes alineados a tu posición objetivo.',
          },
        ],
        appUrl: `${base}/dashboard`,
        profileUrl: `${base}/perfil`,
      });
    case 'participant_inactivity_14d':
      return buildInactivity14dEmail({
        nombre: 'Alejandro',
        locale,
        companyName,
        primaryColor,
        progreso: 45,
        loginUrl,
        profileUrl: `${base}/perfil`,
      });
    case 'participant_license_ending_15d':
      return buildLicenseEnding15dEmail({
        nombre: 'Alejandro',
        locale,
        companyName,
        primaryColor,
        daysLeft: 15,
        loginUrl: `${base}/mis-cvs`,
        salaryGuideUrl: `${base}/guia-salarial`,
      });
    case 'hr_weekly_executive_digest':
      return buildHrWeeklyExecutiveDigestEmail({
        hrName: isEn ? 'HR Team' : 'Equipo de RR. HH.',
        locale,
        companyName,
        primaryColor,
        weekKey,
        portalUrl,
        metrics: {
          seatCount: 115,
          activated: 70,
          pending: 24,
          expiring48h: 6,
          expired: 6,
          available: 15,
          modules: { autoconocimiento: 57, cv: 51, linkedin: 30 },
          placementsTotal: 9,
          openTickets: 1,
        },
      });
    case 'hr_license_expiry_alert':
      return buildHrLicenseExpiryAlertEmail({
        hrName: isEn ? 'HR Team' : 'Equipo de RR. HH.',
        locale,
        companyName,
        primaryColor,
        expiringCount: 6,
        pendingTotal: 24,
        availableSeats: 15,
        portalUrl,
      });
    default:
      return buildSimpleLifecyclePreview({ key, locale, company });
  }
}

async function logDispatchRun(db, payload) {
  await db.from('email_dispatch_runs').insert({
    automation_key: payload.key,
    company_id: payload.companyId || null,
    trigger_source: payload.triggerSource || 'manual',
    dry_run: Boolean(payload.dryRun),
    evaluated_count: Number(payload.evaluated) || 0,
    sent_count: Number(payload.sent) || 0,
    skipped_count: Number(payload.skipped) || 0,
    error_count: Number(payload.errors) || 0,
    details: payload.details || {},
    executed_by: payload.executedBy || null,
  });
}

async function sendTestEmail(db, { key, toEmail, locale = 'es', companyId = null, actor, req, sendEmailFn = defaultSendEmail }) {
  let company = null;
  if (companyId) {
    const { data } = await db
      .from('companies')
      .select('id, name, slug, primary_color, default_locale')
      .eq('id', companyId)
      .maybeSingle();
    company = data || null;
  }
  const built = buildPreview(key, { locale, company });
  await sendEmailFn({
    to: toEmail,
    subject: `[PRUEBA] ${built.subject}`,
    text: built.text,
    html: built.html,
  });

  await logDispatchRun(db, {
    key,
    companyId: company?.id || null,
    triggerSource: 'test',
    dryRun: false,
    evaluated: 1,
    sent: 1,
    skipped: 0,
    errors: 0,
    details: { locale, mode: 'test_send' },
    executedBy: actor?.id || null,
  });

  await recordAuditEvent({
    actorId: actor?.id || null,
    actorRole: actor?.role || null,
    companyId: company?.id || null,
    category: 'config',
    action: 'mailings.test_sent',
    targetType: 'email_automation',
    targetId: key,
    metadata: { locale, recipient: toEmail },
    req,
    statusCode: 200,
  }, { db });

  return { ok: true, key, subject: `[PRUEBA] ${built.subject}` };
}

async function runSimpleCompanyParticipantJob({
  db,
  key,
  companies,
  dryRun,
  batchLimit,
  now,
  sendEmailFn,
}) {
  const nowMs = now.getTime();
  const base = appBaseUrl();
  let evaluated = 0;
  let sent = 0;
  let skipped = 0;
  let errors = 0;

  for (const company of companies) {
    if (sent >= batchLimit) break;
    const { data: allowRows } = await db
      .from('company_allowlist')
      .select('id, email, nombre, status, activated_user_id, activated_at, license_expires_at, activation_deadline, delivery_status, reminder_days, activation_days')
      .eq('company_id', company.id)
      .range(0, 999);

    const rows = allowRows || [];
    const userIds = rows.map((r) => r.activated_user_id).filter(Boolean);
    const profilesById = new Map();

    if (userIds.length > 0) {
      const { data: profRows } = await db
        .from('profiles')
        .select('id, email_principal, nombre1, preferred_locale, job_search_profile, last_active_at, updated_at, suspended')
        .in('id', userIds);
      for (const p of (profRows || [])) {
        profilesById.set(p.id, p);
      }
    }

    const slug = company.slug || '';
    const loginUrl = `${base}/empresas/${slug}/login`;

    for (const row of rows) {
      if (sent >= batchLimit) break;

      if (key === 'activation_reminders') {
        if (row.status !== 'pending' || row.delivery_status !== 'sent' || !row.activation_deadline) continue;
        evaluated += 1;
        const left = daysUntil(row.activation_deadline, nowMs);
        if (left === null || left <= 0 || left > 3 || left === row.activation_days || (left === 2 && row.reminder_days === 3) || (row.reminder_days !== null && left >= row.reminder_days)) {
          skipped += 1;
          continue;
        }
        try {
          if (!dryRun) {
            const built = buildManagedLicenseEmail({
              company,
              activationUrl: `${base}/empresas/${slug}/activar`,
              days: left,
              expiresAt: row.activation_deadline,
              reminder: true,
            });
            await sendEmailFn({ to: row.email, subject: built.subject, text: built.text, html: built.html });
            await db.from('company_allowlist').update({ reminder_days: left }).eq('id', row.id);
          }
          sent += 1;
        } catch {
          errors += 1;
        }
        continue;
      }

      if (row.status !== 'activated' || !row.activated_user_id || !row.activated_at) continue;
      const prof = profilesById.get(row.activated_user_id);
      if (!prof || prof.suspended) continue;
      const to = String(prof.email_principal || row.email || '').trim();
      if (!to || !to.includes('@')) continue;

      evaluated += 1;
      const progreso = extractProgreso(prof.job_search_profile);
      const locale = String(prof.preferred_locale || company.default_locale || 'es').toLowerCase().startsWith('en') ? 'en' : 'es';
      const nombre = prof.nombre1 || row.nombre || (locale === 'en' ? 'Professional' : 'Participante');

      if (key === 'onboarding_day1' || key === 'onboarding_day3' || key === 'recap_day7') {
        const dSince = daysSince(row.activated_at, nowMs);
        const matches =
          (key === 'onboarding_day1' && dSince >= 1 && dSince < 3 && progreso < 30) ||
          (key === 'onboarding_day3' && dSince >= 3 && dSince < 7 && progreso < 60) ||
          (key === 'recap_day7' && dSince >= 7 && dSince < 9);
        if (!matches) {
          skipped += 1;
          continue;
        }
        const already = await hasEmailBeenSent(db, prof.id, key);
        if (already) {
          skipped += 1;
          continue;
        }
        try {
          if (!dryRun) {
            const ok = await markEmailSent(db, prof.id, key, { company_id: company.id });
            if (!ok) {
              skipped += 1;
              continue;
            }
            const built = buildSimpleLifecyclePreview({ key, locale, company });
            await sendEmailFn({ to, subject: built.subject, text: built.text, html: built.html });
          }
          sent += 1;
        } catch {
          errors += 1;
        }
        continue;
      }

      if (key === 'participant_inactivity_14d') {
        const lastIso = prof.last_active_at || prof.updated_at || row.activated_at;
        const inactiveDays = daysSince(lastIso, nowMs);
        const expDays = daysUntil(row.license_expires_at, nowMs);
        if (inactiveDays === null || inactiveDays < 14 || (expDays !== null && expDays <= 0)) {
          skipped += 1;
          continue;
        }
        const dedupKey = `inactivity_14d_${getCurrentIsoWeekKey(now)}`;
        if (await hasEmailBeenSent(db, prof.id, dedupKey)) {
          skipped += 1;
          continue;
        }
        try {
          if (!dryRun) {
            const ok = await markEmailSent(db, prof.id, dedupKey, { company_id: company.id, inactive_days: inactiveDays });
            if (!ok) {
              skipped += 1;
              continue;
            }
            const built = buildInactivity14dEmail({
              nombre,
              locale,
              companyName: company.name,
              primaryColor: company.primary_color,
              progreso,
              loginUrl,
              profileUrl: `${base}/perfil`,
            });
            await sendEmailFn({ to, subject: built.subject, text: built.text, html: built.html });
          }
          sent += 1;
        } catch {
          errors += 1;
        }
        continue;
      }

      if (key === 'participant_license_ending_15d') {
        const expDays = daysUntil(row.license_expires_at, nowMs);
        if (expDays === null || expDays < 1 || expDays > 15) {
          skipped += 1;
          continue;
        }
        if (await hasEmailBeenSent(db, prof.id, 'license_ending_15d')) {
          skipped += 1;
          continue;
        }
        try {
          if (!dryRun) {
            const ok = await markEmailSent(db, prof.id, 'license_ending_15d', { company_id: company.id, days_left: expDays });
            if (!ok) {
              skipped += 1;
              continue;
            }
            const built = buildLicenseEnding15dEmail({
              nombre,
              locale,
              companyName: company.name,
              primaryColor: company.primary_color,
              daysLeft: expDays,
              loginUrl: `${base}/mis-cvs`,
              salaryGuideUrl: `${base}/guia-salarial`,
            });
            await sendEmailFn({ to, subject: built.subject, text: built.text, html: built.html });
          }
          sent += 1;
        } catch {
          errors += 1;
        }
      }
    }
  }

  return { evaluated, sent, skipped, errors };
}

async function runHrJob({ db, key, companies, dryRun, batchLimit, now, sendEmailFn }) {
  const nowMs = now.getTime();
  const base = appBaseUrl();
  const weekKey = getCurrentIsoWeekKey(now);
  let evaluated = 0;
  let sent = 0;
  let skipped = 0;
  let errors = 0;

  for (const company of companies) {
    if (sent >= batchLimit) break;

    const [hrRes, contractRes, allowRes, ticketsRes] = await Promise.all([
      db.from('profiles').select('id, email_principal, nombre1, preferred_locale').eq('company_id', company.id).eq('role', 'company_admin').neq('suspended', true),
      db.from('company_contracts').select('seat_count').eq('company_id', company.id).maybeSingle(),
      db.from('company_allowlist').select('status, activation_deadline, license_expires_at').eq('company_id', company.id).range(0, 999),
      db.from('company_support_tickets').select('id', { count: 'exact', head: true }).eq('company_id', company.id).in('status', ['open', 'in_progress']),
    ]);

    const hrAdmins = hrRes.data || [];
    if (hrAdmins.length === 0) continue;

    const allow = allowRes.data || [];
    const seatCount = Number(contractRes.data?.seat_count) || allow.length;
    const activated = allow.filter((r) => r.status === 'activated').length;
    const pendingRows = allow.filter((r) => r.status === 'pending');
    const pending = pendingRows.length;
    const expired = allow.filter((r) => r.status === 'expired' || (r.status === 'pending' && r.activation_deadline && Date.parse(r.activation_deadline) < nowMs)).length;
    const expiring48h = pendingRows.filter((r) => {
      const h = r.activation_deadline ? (Date.parse(r.activation_deadline) - nowMs) / 3600000 : null;
      return h !== null && h > 0 && h <= 48;
    }).length;
    const available = Math.max(0, seatCount - activated - pending);

    if (key === 'hr_license_expiry_alert' && expiring48h === 0) {
      evaluated += hrAdmins.length;
      skipped += hrAdmins.length;
      continue;
    }

    let modules = { autoconocimiento: 0, cv: 0, linkedin: 0 };
    let placementsTotal = 0;
    if (key === 'hr_weekly_executive_digest') {
      const [modRes, placeRes] = await Promise.all([
        db.from('profiles').select('job_search_profile').eq('company_id', company.id).neq('role', 'company_admin').range(0, 999),
        db.from('participant_placements').select('id', { count: 'exact', head: true }).eq('company_id', company.id),
      ]);
      for (const p of (modRes.data || [])) {
        const jp = p.job_search_profile || {};
        if (extractProgreso(jp) >= 100) modules.autoconocimiento += 1;
        if (jp.cv_confirmado) modules.cv += 1;
        if (jp.linkedin_optimizado || jp.linkedin?.completed_at) modules.linkedin += 1;
      }
      placementsTotal = Number(placeRes.count) || 0;
    }

    const portalUrl = `${base}/empresas/${company.slug}/hr`;

    for (const hr of hrAdmins) {
      if (sent >= batchLimit) break;
      const to = String(hr.email_principal || '').trim();
      if (!to || !to.includes('@')) continue;

      evaluated += 1;
      const dedupKey = key === 'hr_weekly_executive_digest'
        ? `hr_weekly_${company.id}_${weekKey}`
        : `hr_expiry_${company.id}_${now.toISOString().slice(0, 10)}`;

      if (await hasEmailBeenSent(db, hr.id, dedupKey)) {
        skipped += 1;
        continue;
      }

      const locale = String(hr.preferred_locale || company.default_locale || 'es').toLowerCase().startsWith('en') ? 'en' : 'es';
      const built = key === 'hr_weekly_executive_digest'
        ? buildHrWeeklyExecutiveDigestEmail({
            hrName: hr.nombre1 || (locale === 'en' ? 'HR Team' : 'Equipo de RR. HH.'),
            locale,
            companyName: company.name,
            primaryColor: company.primary_color,
            weekKey,
            portalUrl,
            metrics: {
              seatCount,
              activated,
              pending,
              expiring48h,
              expired,
              available,
              modules,
              placementsTotal,
              openTickets: Number(ticketsRes.count) || 0,
            },
          })
        : buildHrLicenseExpiryAlertEmail({
            hrName: hr.nombre1 || (locale === 'en' ? 'HR Team' : 'Equipo de RR. HH.'),
            locale,
            companyName: company.name,
            primaryColor: company.primary_color,
            expiringCount: expiring48h,
            pendingTotal: pending,
            availableSeats: available,
            portalUrl,
          });

      try {
        if (!dryRun) {
          const ok = await markEmailSent(db, hr.id, dedupKey, { company_id: company.id });
          if (!ok) {
            skipped += 1;
            continue;
          }
          await sendEmailFn({ to, subject: built.subject, text: built.text, html: built.html });
        }
        sent += 1;
      } catch {
        errors += 1;
      }
    }
  }

  return { evaluated, sent, skipped, errors };
}

async function runAutomation(db, {
  key,
  dryRun = true,
  companyId = null,
  triggerSource = 'manual',
  executedBy = null,
  batchLimit = HARD_BATCH_CAP,
  now = new Date(),
  sendEmailFn = defaultSendEmail,
}) {
  if (!AUTOMATION_KEYS.includes(key)) {
    throw httpError(404, 'Automatización no válida.');
  }
  const safeLimit = Math.min(Math.max(Number(batchLimit) || HARD_BATCH_CAP, 1), HARD_BATCH_CAP);
  const { enabledCompanies } = await resolveEnabledCompanies(db, key, companyId);

  let counts = { evaluated: 0, sent: 0, skipped: 0, errors: 0 };
  if (enabledCompanies.length > 0) {
    if (key === 'participant_weekly_digest') {
      const allowedCompanyIds = new Set(enabledCompanies.map((c) => c.id));
      const companiesById = new Map(enabledCompanies.map((c) => [c.id, c]));
      const res = await runWeeklyDigestJob({
        db,
        sendEmailFn,
        dryRun,
        batchLimit: safeLimit,
        now,
        allowedCompanyIds,
        companiesById,
      });
      counts = { evaluated: res.evaluated, sent: res.sent, skipped: res.skipped, errors: res.errors };
    } else if (key === 'hr_weekly_executive_digest' || key === 'hr_license_expiry_alert') {
      counts = await runHrJob({ db, key, companies: enabledCompanies, dryRun, batchLimit: safeLimit, now, sendEmailFn });
    } else {
      counts = await runSimpleCompanyParticipantJob({
        db,
        key,
        companies: enabledCompanies,
        dryRun,
        batchLimit: safeLimit,
        now,
        sendEmailFn,
      });
    }
  }

  await logDispatchRun(db, {
    key,
    companyId: companyId || null,
    triggerSource,
    dryRun,
    ...counts,
    details: { companies_enabled: enabledCompanies.length },
    executedBy,
  });

  return {
    ok: true,
    key,
    dryRun: Boolean(dryRun),
    companiesEnabled: enabledCompanies.length,
    ...counts,
  };
}

async function runMasterCron(db, { dryRun = false, now = new Date(), sendEmailFn = defaultSendEmail } = {}) {
  const { data: settings, error } = await db
    .from('email_automation_settings')
    .select('*')
    .eq('locked_required', false);
  if (error) throw error;

  const dayOfWeek = now.getUTCDay();
  const results = [];

  for (const s of (settings || [])) {
    if (s.cadence_type === 'weekly' && s.send_day_of_week !== null && Number(s.send_day_of_week) !== dayOfWeek) {
      results.push({ key: s.key, skippedReason: 'not_scheduled_day' });
      continue;
    }
    const { enabledCompanies } = await resolveEnabledCompanies(db, s.key);
    if (enabledCompanies.length === 0) {
      results.push({ key: s.key, skippedReason: 'disabled' });
      continue;
    }
    const res = await runAutomation(db, {
      key: s.key,
      dryRun,
      triggerSource: 'cron',
      now,
      sendEmailFn,
    });
    results.push(res);
  }

  return {
    ok: true,
    dryRun: Boolean(dryRun),
    dayOfWeek,
    results,
    executed_at: now.toISOString(),
  };
}

module.exports = {
  HARD_BATCH_CAP,
  resolveEnabledCompanies,
  getOverview,
  updateAutomation,
  upsertCompanyOverride,
  buildPreview,
  sendTestEmail,
  runAutomation,
  runMasterCron,
};
