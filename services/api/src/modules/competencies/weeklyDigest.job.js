// Job determinístico de Resumen Semanal por correo (costo IA $0, Resend, tope duro 200/corrida).
const { buildWeeklyAgenda, getCurrentIsoWeekKey } = require('./weeklyPlan.builder');
const { hydrateAssessment } = require('./competencies.service');
const { resend, FROM_EMAIL } = require('../../platform/email/client');
const { buildWeeklyDigestEmail } = require('../../platform/email/transactional');

const SIX_DAYS_MS = 6 * 24 * 60 * 60 * 1000;

async function defaultSendEmail({ to, subject, text, html }) {
  if (!process.env.RESEND_API_KEY || !resend) {
    throw new Error('RESEND_API_KEY no configurada');
  }
  return resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject,
    text,
    html,
  });
}

async function runWeeklyDigestJob({
  db,
  sendEmailFn = defaultSendEmail,
  dryRun = false,
  batchLimit = 200,
  now = new Date(),
}) {
  if (!db) throw new Error('Supabase admin no configurado');

  const limit = Math.min(Math.max(Number(batchLimit) || 200, 1), 200);
  const weekKey = getCurrentIsoWeekKey(now);
  const cutoffIso = new Date(now.getTime() - SIX_DAYS_MS).toISOString();
  const appBase = (process.env.FRONTEND_URL || 'https://elvia.lat').trim().replace(/\/+$/, '');

  const { data: profiles, error: profErr } = await db
    .from('profiles')
    .select('id, email, nombre1, preferred_locale, job_search_profile, weekly_digest_opt_out, weekly_digest_last_sent_at, suspended')
    .eq('weekly_digest_opt_out', false)
    .neq('suspended', true)
    .or(`weekly_digest_last_sent_at.is.null,weekly_digest_last_sent_at.lt.${cutoffIso}`)
    .limit(limit);

  if (profErr) throw profErr;

  const list = Array.isArray(profiles) ? profiles : [];
  let evaluated = 0;
  let sent = 0;
  let skipped = 0;
  let errors = 0;

  for (const prof of list) {
    evaluated += 1;
    const email = String(prof.email || '').trim();
    if (!email || !email.includes('@')) {
      skipped += 1;
      continue;
    }

    const scheduleBlocks = prof.job_search_profile?.semana?.bloques || {};
    const hasBlocks = Object.values(scheduleBlocks).some(Boolean);
    const hasCompV2 = Boolean(prof.job_search_profile?.autoconocimiento?.competencias_v2?.completed_at);

    if (!hasBlocks && !hasCompV2) {
      skipped += 1;
      continue;
    }

    try {
      const locale = String(prof.preferred_locale || 'es').toLowerCase().startsWith('en') ? 'en' : 'es';

      const { data: assessRows } = await db
        .from('competency_assessments')
        .select('id, user_id, band, target_band, target_readiness, instrument_version, locale, overall_fit_pct, human_cognitive_avg, ai_data_avg, scores, verified_power_skills, ai_synthesis, synthesis_source, duration_seconds, created_at')
        .eq('user_id', prof.id)
        .order('created_at', { ascending: false })
        .limit(1);

      const latestRow = Array.isArray(assessRows) && assessRows.length > 0 ? assessRows[0] : null;
      const hydrated = latestRow ? hydrateAssessment(latestRow, locale) : null;

      let actionProgress = [];
      if (latestRow) {
        const { data: progRows } = await db
          .from('competency_action_progress')
          .select('competency_id, action_key, completed')
          .eq('user_id', prof.id)
          .eq('assessment_id', latestRow.id);
        if (Array.isArray(progRows)) actionProgress = progRows;
      }

      const { data: checkins } = await db
        .from('weekly_plan_checkins')
        .select('slot_key, completed')
        .eq('user_id', prof.id)
        .eq('week_key', weekKey);

      const agenda = buildWeeklyAgenda({
        scheduleBlocks,
        assessment: hydrated,
        actionProgress,
        checkins: Array.isArray(checkins) ? checkins : [],
        locale,
        weekKey,
      });

      const emailBuilt = buildWeeklyDigestEmail({
        nombre: prof.nombre1 || (locale === 'en' ? 'Professional' : 'Participante'),
        locale,
        weekKey,
        completedCount: agenda.completedCount,
        totalCount: agenda.totalCount,
        slots: agenda.slots,
        appUrl: `${appBase}/dashboard`,
        profileUrl: `${appBase}/perfil`,
      });

      if (!dryRun) {
        await sendEmailFn({
          to: email,
          subject: emailBuilt.subject,
          text: emailBuilt.text,
          html: emailBuilt.html,
        });
        await db
          .from('profiles')
          .update({ weekly_digest_last_sent_at: now.toISOString() })
          .eq('id', prof.id);
      }
      sent += 1;
    } catch (err) {
      console.error('[WeeklyDigest] Error procesando participante:', err?.code || err?.message || 'Error');
      errors += 1;
    }
  }

  return {
    ok: true,
    dryRun: Boolean(dryRun),
    weekKey,
    evaluated,
    sent,
    skipped,
    errors,
  };
}

module.exports = { runWeeklyDigestJob };
