// Plantillas bilingües (es/en) y co-brandeables para automatizaciones de Participantes y RR. HH.
// Costo IA: $0 (renderizado determinístico con escape HTML y validación de URLs).
const { escapeHtml } = require('./client');
const normalizeLocale = (locale) => (String(locale || '').trim().toLowerCase().startsWith('en') ? 'en' : 'es');

const safeLinkUrl = (rawUrl, fallback = 'https://elvia.lat') => {
  try {
    const u = new URL(String(rawUrl || '').trim());
    return (u.protocol === 'https:' || u.protocol === 'http:') ? u.toString() : fallback;
  } catch {
    return fallback;
  }
};

const safeHexColor = (raw, fallback = '#00B4B8') => {
  const s = String(raw || '').trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(s) ? s : fallback;
};

const baseOrigin = (rawUrl) => {
  try {
    const u = new URL(safeLinkUrl(rawUrl, 'https://elvia.lat'));
    return u.origin;
  } catch {
    return 'https://elvia.lat';
  }
};

function renderShell({
  origin,
  eyebrow,
  title,
  companyName,
  accentColor,
  bodyHtml,
  ctaLabel,
  ctaUrl,
  footerNote,
  isEn,
}) {
  const logoSafe = escapeHtml(`${origin}/LOGOS/ELVIA_logo_fondo_transparente.png`);
  const companySafe = companyName ? escapeHtml(companyName) : '';
  const color = safeHexColor(accentColor, '#00B4B8');
  const ctaSafe = escapeHtml(safeLinkUrl(ctaUrl, origin));
  const year = new Date().getFullYear();

  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #F4F8FB; padding: 24px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; overflow: hidden;">
        <tr>
          <td style="background: #0B1F36; padding: 22px 26px; border-bottom: 3px solid ${color};">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
              <tr>
                <td style="vertical-align: middle;">
                  <img src="${logoSafe}" alt="ELVIA" style="height: 24px; display: block; background: #FFFFFF; padding: 4px 8px; border-radius: 6px;" />
                </td>
                ${companySafe ? `<td style="text-align: right; vertical-align: middle; font-size: 12px; color: #CBD5E1; font-weight: bold;">${companySafe}</td>` : ''}
              </tr>
            </table>
            <p style="margin: 14px 0 4px; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #00B4B8; font-weight: bold;">
              ${escapeHtml(eyebrow)}
            </p>
            <h1 style="margin: 0; font-size: 21px; line-height: 1.3; color: #FFFFFF;">
              ${escapeHtml(title)}
            </h1>
          </td>
        </tr>
        <tr>
          <td style="padding: 24px 26px; color: #334155; font-size: 14px; line-height: 1.6;">
            ${bodyHtml}
            ${ctaLabel ? `
              <div style="text-align: center; margin: 26px 0 8px;">
                <a href="${ctaSafe}" style="display: inline-block; background: #0B1F36; color: #FFFFFF; padding: 13px 28px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 14px;">
                  ${escapeHtml(ctaLabel)}
                </a>
              </div>` : ''}
          </td>
        </tr>
        <tr>
          <td style="padding: 16px 26px; background: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center;">
            <p style="margin: 0 0 6px; font-size: 12px; color: #64748B;">${footerNote}</p>
            <p style="margin: 0; font-size: 11px; color: #94A3B8;">© ${year} ELVIA · ${isEn ? 'Executive Career Transition Platform' : 'Plataforma de Transición Laboral y Empleabilidad'}</p>
          </td>
        </tr>
      </table>
    </div>
  `;
}

/**
 * 1) Reactivación empática por inactividad (14 días sin actividad).
 */
function buildInactivity14dEmail({
  nombre = 'Participante',
  locale = 'es',
  companyName = '',
  primaryColor = '#00B4B8',
  progreso = 0,
  loginUrl = 'https://elvia.lat/dashboard',
  profileUrl = 'https://elvia.lat/perfil',
} = {}) {
  const isEn = normalizeLocale(locale) === 'en';
  const pct = Math.min(100, Math.max(0, Math.round(Number(progreso) || 0)));
  const origin = baseOrigin(loginUrl);
  const nameSafe = escapeHtml(String(nombre || '').trim() || (isEn ? 'Professional' : 'Participante'));
  const profileSafe = escapeHtml(safeLinkUrl(profileUrl, `${origin}/perfil`));

  const subject = isEn
    ? 'We are here whenever you are ready to resume your transition'
    : 'Estamos aquí para retomar tu plan a tu ritmo';

  const bodyHtml = `
    <p style="margin: 0 0 14px;">
      ${isEn
        ? `Hi <strong>${nameSafe}</strong>, we noticed it has been two weeks since your last visit. Job transitions take energy, and pausing for a moment is completely normal.`
        : `Hola <strong>${nameSafe}</strong>, notamos que hace dos semanas no entras a la plataforma. Sabemos que una transición laboral requiere foco y calma, y tomar un respiro es parte del proceso.`}
    </p>
    <div style="background: #F4F8FB; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px 18px; margin: 16px 0;">
      <p style="margin: 0 0 8px; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.06em; color: #007A7D;">
        ${isEn ? 'Your current progress' : 'Tu avance actual'} · ${pct}%
      </p>
      <div style="background: #E2E8F0; border-radius: 999px; height: 8px; overflow: hidden;">
        <div style="background: #00B4B8; width: ${pct}%; height: 100%; border-radius: 999px;"></div>
      </div>
      <p style="margin: 12px 0 0; font-size: 13px; color: #475569;">
        ${isEn
          ? 'A single 20-minute session is enough to move forward: update one section of your Harvard CV, check salary bands in Salary Guide, or practice one interview question.'
          : 'Con solo 20 minutos esta semana puedes recuperar impulso: ajusta tu CV Harvard, consulta referencias en Guía Salarial o practica una respuesta clave de entrevista.'}
      </p>
    </div>
  `;

  const text = isEn
    ? `Hi ${nombre},\n\nWe noticed it has been 14 days since your last visit. Your current progress is ${pct}%.\nWhenever you are ready, a 20-minute session can help you regain momentum.\n\nResume here: ${loginUrl}\nPreferences: ${profileUrl}\n`
    : `Hola ${nombre},\n\nNotamos que hace 14 días no ingresas a ELVIA. Tu avance actual es de ${pct}%.\nCuando estés listo, una sesión breve de 20 minutos te ayudará a retomar impulso.\n\nRetomar aquí: ${loginUrl}\nPreferencias: ${profileUrl}\n`;

  const html = renderShell({
    origin,
    eyebrow: isEn ? 'Gentle check-in' : 'Acompañamiento activo',
    title: isEn ? `Resume at your pace, ${nombre}` : `Retoma tu avance a tu ritmo, ${nombre}`,
    companyName,
    accentColor: primaryColor,
    bodyHtml,
    ctaLabel: isEn ? 'Continue my plan →' : 'Continuar mi plan →',
    ctaUrl: loginUrl,
    footerNote: isEn
      ? `Manage notification preferences in <a href="${profileSafe}" style="color: #007A7D; text-decoration: underline;">My Profile</a>.`
      : `Administra tus preferencias en <a href="${profileSafe}" style="color: #007A7D; text-decoration: underline;">Mi Perfil</a>.`,
    isEn,
  });

  return { subject, text, html };
}

/**
 * 2) Aviso de cierre de licencia (15 días antes de expirar).
 */
function buildLicenseEnding15dEmail({
  nombre = 'Participante',
  locale = 'es',
  companyName = '',
  primaryColor = '#00B4B8',
  daysLeft = 15,
  loginUrl = 'https://elvia.lat/mis-cvs',
  salaryGuideUrl = 'https://elvia.lat/guia-salarial',
} = {}) {
  const isEn = normalizeLocale(locale) === 'en';
  const days = Math.max(1, Math.round(Number(daysLeft) || 15));
  const origin = baseOrigin(loginUrl);
  const nameSafe = escapeHtml(String(nombre || '').trim() || (isEn ? 'Professional' : 'Participante'));
  const salarySafe = escapeHtml(safeLinkUrl(salaryGuideUrl, `${origin}/guia-salarial`));

  const subject = isEn
    ? `${days} days left on your ELVIA access — save your key deliverables`
    : `Te quedan ${days} días de acceso — descarga tus entregables clave`;

  const bodyHtml = `
    <p style="margin: 0 0 14px;">
      ${isEn
        ? `Hi <strong>${nameSafe}</strong>, your program access has <strong>${days} days remaining</strong>. We recommend taking a few minutes to download the materials you created so you keep them permanently.`
        : `Hola <strong>${nameSafe}</strong>, te quedan <strong>${days} días</strong> de acceso en tu programa. Te recomendamos descargar tus entregables clave para conservarlos siempre contigo.`}
    </p>
    <div style="background: #FFF7ED; border-left: 4px solid #F97316; border-radius: 0 10px 10px 0; padding: 14px 18px; margin: 16px 0;">
      <p style="margin: 0 0 8px; font-weight: bold; color: #9A3412; font-size: 13px;">
        ${isEn ? 'Recommended closing checklist' : 'Checklist recomendado antes del cierre'}
      </p>
      <ul style="margin: 0; padding-left: 18px; color: #7C2D12; font-size: 13px;">
        <li style="margin-bottom: 6px;">${isEn ? 'Download your Harvard Standard ATS CV and tailored versions.' : 'Descarga tu CV Harvard ATS-Friendly y sus versiones adaptadas.'}</li>
        <li style="margin-bottom: 6px;">${isEn ? 'Save your LinkedIn® Pro report and interview feedback.' : 'Guarda tu diagnóstico de LinkedIn® Pro y notas de entrevista.'}</li>
        <li>${isEn ? `Export your compensation report from <a href="${salarySafe}" style="color: #9A3412; text-decoration: underline;">Salary Guide</a>.` : `Exporta tu informe en <a href="${salarySafe}" style="color: #9A3412; text-decoration: underline;">Guía Salarial</a>.`}</li>
      </ul>
    </div>
  `;

  const text = isEn
    ? `Hi ${nombre},\n\nYou have ${days} days left on your ELVIA access.\nChecklist:\n- Download your Harvard CV PDFs\n- Save your LinkedIn® Pro and interview reports\n- Export your Salary Guide benchmark report (${salaryGuideUrl})\n\nMy Documents: ${loginUrl}\n`
    : `Hola ${nombre},\n\nTe quedan ${days} días de acceso en ELVIA.\nChecklist recomendado:\n- Descarga tus PDFs de CV Harvard\n- Guarda tu diagnóstico de LinkedIn® Pro y entrevistas\n- Exporta tu informe de Guía Salarial (${salaryGuideUrl})\n\nMis Documentos: ${loginUrl}\n`;

  const html = renderShell({
    origin,
    eyebrow: isEn ? `Program wrap-up · ${days} days left` : `Cierre de licencia · ${days} días restantes`,
    title: isEn ? 'Save your career toolkit' : 'Conserva todo lo que construiste',
    companyName,
    accentColor: primaryColor,
    bodyHtml,
    ctaLabel: isEn ? 'Go to My Documents →' : 'Ir a Mis Documentos →',
    ctaUrl: loginUrl,
    footerNote: isEn
      ? 'Need help? Write to <a href="mailto:soporte@elvia.lat" style="color: #007A7D;">soporte@elvia.lat</a>.'
      : '¿Necesitas apoyo? Escríbenos a <a href="mailto:soporte@elvia.lat" style="color: #007A7D;">soporte@elvia.lat</a>.',
    isEn,
  });

  return { subject, text, html };
}

/**
 * 3) Resumen Ejecutivo Semanal para RR. HH. (100% agregado y anónimo, cero PII de candidatos).
 */
function buildHrWeeklyExecutiveDigestEmail({
  hrName = 'Equipo de RR. HH.',
  locale = 'es',
  companyName = 'Organización',
  primaryColor = '#00B4B8',
  weekKey = '',
  metrics = {},
  portalUrl = 'https://elvia.lat/empresa-admin',
} = {}) {
  const isEn = normalizeLocale(locale) === 'en';
  const origin = baseOrigin(portalUrl);
  const nameSafe = escapeHtml(String(hrName || '').trim() || (isEn ? 'HR Team' : 'Equipo de RR. HH.'));
  const seatCount = Number(metrics.seatCount) || 0;
  const activated = Number(metrics.activated) || 0;
  const pending = Number(metrics.pending) || 0;
  const expiring48h = Number(metrics.expiring48h) || 0;
  const expired = Number(metrics.expired) || 0;
  const available = Number(metrics.available) || 0;
  const autoCount = Number(metrics.modules?.autoconocimiento) || 0;
  const cvCount = Number(metrics.modules?.cv) || 0;
  const linkedinCount = Number(metrics.modules?.linkedin) || 0;
  const placementsTotal = Number(metrics.placementsTotal) || 0;
  const openTickets = Number(metrics.openTickets) || 0;

  const subject = isEn
    ? `[ELVIA HR] Weekly Executive Summary — ${companyName} (${weekKey})`
    : `[ELVIA RR. HH.] Resumen Ejecutivo Semanal — ${companyName} (${weekKey})`;

  const kpiCell = (label, value, accent = '#0B1F36') => `
    <td width="33%" style="padding: 12px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; text-align: center;">
      <p style="margin: 0; font-size: 22px; font-weight: bold; color: ${accent};">${value}</p>
      <p style="margin: 4px 0 0; font-size: 11px; color: #64748B; text-transform: uppercase; letter-spacing: 0.04em;">${escapeHtml(label)}</p>
    </td>`;

  const bodyHtml = `
    <p style="margin: 0 0 14px;">
      ${isEn
        ? `Hello <strong>${nameSafe}</strong>, here is the anonymized aggregate snapshot of your outplacement cohort for week <strong>${escapeHtml(weekKey)}</strong>.`
        : `Hola <strong>${nameSafe}</strong>, aquí tienes el corte agregado y 100% anónimo del programa para la semana <strong>${escapeHtml(weekKey)}</strong>.`}
    </p>
    <table role="presentation" cellpadding="0" cellspacing="6" width="100%" style="margin: 10px 0 16px;">
      <tr>
        ${kpiCell(isEn ? 'Contracted seats' : 'Cupos totales', seatCount)}
        ${kpiCell(isEn ? 'Activated' : 'Activadas', activated, '#007A7D')}
        ${kpiCell(isEn ? 'Available' : 'Disponibles', available, '#0B1F36')}
      </tr>
      <tr>
        ${kpiCell(isEn ? 'Pending' : 'Pendientes', pending, '#B45309')}
        ${kpiCell(isEn ? 'Expiring ≤ 48h' : 'Por vencer ≤ 48h', expiring48h, expiring48h > 0 ? '#DC2626' : '#0B1F36')}
        ${kpiCell(isEn ? 'Placements' : 'Recolocaciones', placementsTotal, '#047857')}
      </tr>
    </table>
    <div style="background: #F4F8FB; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px 18px; margin-bottom: 14px;">
      <p style="margin: 0 0 8px; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.05em; color: #0B1F36;">
        ${isEn ? 'Aggregate module adoption' : 'Adopción agregada por módulo'}
      </p>
      <p style="margin: 0; font-size: 13px; color: #475569;">
        ${isEn
          ? `Self-Discovery: <strong>${autoCount}</strong> · Harvard CV: <strong>${cvCount}</strong> · LinkedIn® Pro: <strong>${linkedinCount}</strong>`
          : `Autoconocimiento: <strong>${autoCount}</strong> · CV Harvard: <strong>${cvCount}</strong> · LinkedIn® Pro: <strong>${linkedinCount}</strong>`}
      </p>
      <p style="margin: 6px 0 0; font-size: 12px; color: #64748B;">
        ${isEn
          ? `Expired licenses: ${expired} · Open support tickets: ${openTickets}`
          : `Licencias expiradas: ${expired} · Tickets de soporte abiertos: ${openTickets}`}
      </p>
    </div>
    <p style="margin: 0; font-size: 12px; color: #64748B;">
      ${isEn
        ? 'Privacy guarantee: this summary never includes individual CVs, job applications, interview transcripts, or salary benchmarks.'
        : 'Garantía de confidencialidad: este reporte jamás incluye CVs individuales, postulaciones, entrevistas ni comparaciones salariales.'}
    </p>
  `;

  const text = isEn
    ? `ELVIA HR Weekly Summary — ${companyName} (${weekKey})\nSeats: ${seatCount} | Activated: ${activated} | Pending: ${pending} | Expiring <=48h: ${expiring48h} | Available: ${available}\nAdoption: Self-Discovery ${autoCount}, CV ${cvCount}, LinkedIn® Pro ${linkedinCount}\nPlacements: ${placementsTotal} | Open tickets: ${openTickets}\nPortal: ${portalUrl}\n`
    : `Resumen Ejecutivo Semanal ELVIA RR. HH. — ${companyName} (${weekKey})\nCupos: ${seatCount} | Activadas: ${activated} | Pendientes: ${pending} | Por vencer <=48h: ${expiring48h} | Disponibles: ${available}\nAdopción: Autoconocimiento ${autoCount}, CV ${cvCount}, LinkedIn® Pro ${linkedinCount}\nRecolocaciones: ${placementsTotal} | Tickets abiertos: ${openTickets}\nPortal RR. HH.: ${portalUrl}\n`;

  const html = renderShell({
    origin,
    eyebrow: isEn ? `Executive HR Report · ${weekKey}` : `Reporte Ejecutivo RR. HH. · ${weekKey}`,
    title: isEn ? `Weekly cohort pulse` : `Pulso semanal de tu cohorte`,
    companyName,
    accentColor: primaryColor,
    bodyHtml,
    ctaLabel: isEn ? 'Open HR Portal →' : 'Abrir Portal RR. HH. →',
    ctaUrl: portalUrl,
    footerNote: isEn
      ? 'Automated anonymized report for authorized HR administrators.'
      : 'Reporte automático anonimizado para responsables autorizados de RR. HH.',
    isEn,
  });

  return { subject, text, html };
}

/**
 * 4) Alerta RR. HH. cuando existen invitaciones pendientes próximas a vencer (≤ 48 h).
 */
function buildHrLicenseExpiryAlertEmail({
  hrName = 'Equipo de RR. HH.',
  locale = 'es',
  companyName = 'Organización',
  primaryColor = '#00B4B8',
  expiringCount = 0,
  pendingTotal = 0,
  availableSeats = 0,
  portalUrl = 'https://elvia.lat/empresa-admin',
} = {}) {
  const isEn = normalizeLocale(locale) === 'en';
  const origin = baseOrigin(portalUrl);
  const nameSafe = escapeHtml(String(hrName || '').trim() || (isEn ? 'HR Team' : 'Equipo de RR. HH.'));
  const exp = Math.max(0, Number(expiringCount) || 0);
  const pend = Math.max(0, Number(pendingTotal) || 0);
  const avail = Math.max(0, Number(availableSeats) || 0);

  const subject = isEn
    ? `[Action Needed] ${exp} pending invitation(s) expire within 48h — ${companyName}`
    : `[Acción sugerida] ${exp} licencia(s) pendiente(s) por vencer en ≤ 48 h — ${companyName}`;

  const bodyHtml = `
    <p style="margin: 0 0 14px;">
      ${isEn
        ? `Hello <strong>${nameSafe}</strong>, there are currently <strong>${exp}</strong> pending invitation(s) whose activation window closes within the next <strong>48 hours</strong>.`
        : `Hola <strong>${nameSafe}</strong>, actualmente hay <strong>${exp}</strong> invitación(es) pendiente(s) cuyo plazo de activación vence en las próximas <strong>48 horas</strong>.`}
    </p>
    <div style="background: #FEF2F2; border-left: 4px solid #DC2626; border-radius: 0 10px 10px 0; padding: 14px 18px; margin: 16px 0;">
      <p style="margin: 0; font-size: 13px; color: #7F1D1D;">
        ${isEn
          ? `Expiring in ≤ 48h: <strong>${exp}</strong> · Total pending: <strong>${pend}</strong> · Available seats: <strong>${avail}</strong>`
          : `Por vencer en ≤ 48 h: <strong>${exp}</strong> · Pendientes totales: <strong>${pend}</strong> · Cupos disponibles: <strong>${avail}</strong>`}
      </p>
    </div>
    <p style="margin: 0; font-size: 13px; color: #475569;">
      ${isEn
        ? 'From the HR Portal you can review activation statuses, resend invitations, or reassign expired seats to new participants.'
        : 'Desde el Portal RR. HH. puedes revisar el estado de activación, dar seguimiento oportuno o reasignar cupos vencidos.'}
    </p>
  `;

  const text = isEn
    ? `Action needed — ${companyName}\n${exp} pending invitation(s) expire within 48 hours.\nTotal pending: ${pend} | Available seats: ${avail}\nOpen HR Portal: ${portalUrl}\n`
    : `Acción sugerida — ${companyName}\n${exp} licencia(s) pendiente(s) vencen en las próximas 48 horas.\nPendientes totales: ${pend} | Cupos disponibles: ${avail}\nPortal RR. HH.: ${portalUrl}\n`;

  const html = renderShell({
    origin,
    eyebrow: isEn ? 'Activation alert · HR Portal' : 'Alerta de activación · Portal RR. HH.',
    title: isEn ? `${exp} license(s) expiring soon` : `${exp} licencia(s) por vencer sin activar`,
    companyName,
    accentColor: primaryColor,
    bodyHtml,
    ctaLabel: isEn ? 'Review licenses →' : 'Revisar licencias →',
    ctaUrl: portalUrl,
    footerNote: isEn
      ? 'No private participant activity is shared in this alert.'
      : 'Esta alerta no incluye información privada de uso de los participantes.',
    isEn,
  });

  return { subject, text, html };
}

module.exports = {
  buildInactivity14dEmail,
  buildLicenseEnding15dEmail,
  buildHrWeeklyExecutiveDigestEmail,
  buildHrLicenseExpiryAlertEmail,
};
