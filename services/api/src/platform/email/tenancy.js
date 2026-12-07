// Emails B2B / tenancy: invitación, bienvenida HR, activación de candidato y post-activación.
const { resend, FROM_EMAIL, escapeHtml } = require('./client');

const normalizeLocale = (locale) => (String(locale || '').trim().toLowerCase().startsWith('en') ? 'en' : 'es');
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

const sendInvitacionEmail = async (to, nombre, companyName, inviteUrl, { locale = 'es' } = {}) => {
  if (!process.env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY no configurada');
  }

  const loc = normalizeLocale(locale);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString(loc === 'en' ? 'en-US' : 'es-MX', {
    day: '2-digit', month: 'long', year: 'numeric',
  });
  const nombreSafe = escapeHtml(nombre || '');
  const companyPlain = String(companyName || '').replace(/[\r\n]+/g, ' ').trim();
  const companySafe = escapeHtml(companyName);

  const subject = loc === 'en'
    ? `Invitation: Join ${companyPlain} on ELVIA`
    : `Invitación: Únete a ${companyPlain} en ELVIA`;

  const html = loc === 'en'
    ? `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; line-height: 1.6;">
        <h2 style="color: #E8541A;">Hello${nombreSafe ? ` ${nombreSafe}` : ''}! 👋</h2>
        <p>You have been invited to join <strong>${companySafe}</strong> on ELVIA.</p>
        <p>Click the button below to create your account and access the platform:</p>
        <div style="text-align:center; margin: 32px 0;">
          <a href="${escapeHtml(inviteUrl)}" style="background:#E8541A;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:16px;">
            Accept invitation
          </a>
        </div>
        <p style="font-size:13px;color:#6b7280;">This link expires on ${expiresAt}.</p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />
        <p style="font-size:12px;color:#9ca3af;">© ${new Date().getFullYear()} ELVIA · All rights reserved</p>
      </div>
    `
    : `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; line-height: 1.6;">
        <h2 style="color: #E8541A;">¡Hola${nombreSafe ? ` ${nombreSafe}` : ''}! 👋</h2>
        <p>Fuiste invitado/a a unirte a <strong>${companySafe}</strong> en ELVIA.</p>
        <p>Haz clic en el botón para crear tu cuenta y acceder a la plataforma:</p>
        <div style="text-align:center; margin: 32px 0;">
          <a href="${escapeHtml(inviteUrl)}" style="background:#E8541A;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:16px;">
            Aceptar invitación
          </a>
        </div>
        <p style="font-size:13px;color:#6b7280;">Este enlace expira el ${expiresAt}.</p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />
        <p style="font-size:12px;color:#9ca3af;">© ${new Date().getFullYear()} ELVIA · Todos los derechos reservados</p>
      </div>
    `;

  return resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject,
    html,
  });
};

// ── Bienvenida HR (wizard de Super Admin) ────────────────────────────────────
const NAVY = '#0B1F36'
const CYAN = '#14B8C4'
const EMERALD = '#059669'

const frontendBase = () => (process.env.FRONTEND_URL || 'https://www.elvia.lat').replace(/\/+$/, '')
const elviaLogoUrl = () => `${frontendBase()}/LOGOS/ELVIA_logo_fondo_transparente.png`

// Solo aceptamos logos https (evita mixed content / esquemas raros en el cliente de correo).
const safeHttpsUrl = (raw) => {
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

const saludoPorHora = (date, timeZone = 'America/Mexico_City', locale = 'es') => {
  let h = 12
  try {
    h = Number(new Intl.DateTimeFormat('es-MX', { hour: 'numeric', hour12: false, timeZone }).format(date))
  } catch { /* noop */ }
  if (locale === 'en') {
    if (h >= 5 && h < 12) return 'Good morning'
    if (h >= 12 && h < 19) return 'Good afternoon'
    return 'Good evening'
  }
  if (h >= 5 && h < 12) return 'Buenos días'
  if (h >= 12 && h < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

/**
 * Construye asunto + HTML del email de bienvenida para el administrador HR de un nuevo tenant.
 * Pura y testeable: no envía nada. Todo dato dinámico se escapa.
 */
const buildHRWelcomeEmail = (to, {
  hrNombre, companyName, hrUrl, setupLink,
  sector = 'corporate', plan, programName, companyLogoUrl, primaryColor,
  requireMfa = false, locale = 'es', now = new Date(),
} = {}) => {
  const loc = normalizeLocale(locale)
  const isEn = loc === 'en'
  const isUni = sector === 'university'
  const nombreSafe = escapeHtml((hrNombre || '').trim())
  const companyPlain = String(companyName || '').replace(/[\r\n]+/g, ' ').trim()
  const companySafe = escapeHtml(companyName || '')
  const urlSafe = escapeHtml(hrUrl || '')
  const setupSafe = escapeHtml(setupLink || hrUrl || '')
  const toSafe = escapeHtml(to || '')
  const programSafe = programName ? escapeHtml(programName) : ''
  const planSafe = plan ? escapeHtml(String(plan).charAt(0).toUpperCase() + String(plan).slice(1)) : ''
  const brand = HEX_RE.test(primaryColor || '') ? primaryColor : CYAN
  const companyLogo = companyLogoUrl ? safeHttpsUrl(companyLogoUrl) : null
  const saludo = saludoPorHora(now, 'America/Mexico_City', loc)

  const audiencia = isEn
    ? (isUni
      ? 'your students and alumni in their career launch and professional development'
      : 'the people in your organization throughout their career transition')
    : (isUni
      ? 'a tus estudiantes y egresados en su inserción y desarrollo profesional'
      : 'a las personas de tu organización en su transición profesional')
  const rolLabel = isEn
    ? (isUni ? 'program manager' : 'HR administrator')
    : (isUni ? 'gestor/a del programa' : 'administrador/a de RRHH')

  const pasos = isEn
    ? [
        { t: 'Create your password', d: 'Use the button above. This link is personal, single-use, and expires in 1 hour.' },
        requireMfa
          ? { t: 'Enable two-factor authentication', d: 'For security, your portal requires MFA. Have Google Authenticator, Microsoft Authenticator, or a similar app ready.' }
          : null,
        { t: isUni ? 'Invite your students and alumni' : 'Invite your participants', d: 'From your portal you can onboard participants, track their progress, and view aggregated metrics.' },
      ].filter(Boolean)
    : [
        { t: 'Crea tu contraseña', d: 'Usa el botón de arriba. El enlace es personal, de un solo uso y expira en 1 hora.' },
        requireMfa
          ? { t: 'Activa tu verificación en dos pasos', d: 'Por seguridad, tu portal requiere MFA. Ten a mano Google Authenticator, Microsoft Authenticator o similar.' }
          : null,
        { t: isUni ? 'Invita a tus estudiantes y egresados' : 'Invita a tus participantes', d: 'Desde tu portal podrás cargar participantes, dar seguimiento a su avance y ver métricas agregadas.' },
      ].filter(Boolean)

  const pasosHtml = pasos.map((p, i) => `
              <tr>
                <td valign="top" style="padding: 0 14px 16px 0; width: 28px;">
                  <div style="width: 28px; height: 28px; border-radius: 14px; background: ${NAVY}; color: #ffffff; font-size: 13px; font-weight: bold; line-height: 28px; text-align: center;">${i + 1}</div>
                </td>
                <td valign="top" style="padding: 0 0 16px;">
                  <p style="margin: 0 0 2px; font-size: 15px; font-weight: bold; color: ${NAVY};">${p.t}</p>
                  <p style="margin: 0; font-size: 13px; color: #475569;">${p.d}</p>
                </td>
              </tr>`).join('')

  const companyLogoHtml = companyLogo
    ? `<td align="right" valign="middle"><img src="${escapeHtml(companyLogo)}" alt="${companySafe}" style="max-height: 36px; max-width: 140px; width: auto; height: auto; display: block;" /></td>`
    : ''

  const subject = isEn
    ? `Welcome to ELVIA, ${companyPlain || 'your organization'} · Activate your portal`
    : `Bienvenido/a a ELVIA, ${companyName || 'tu organización'} · Activa tu portal`

  const copy = isEn
    ? {
        preheader: `Thank you for trusting ELVIA. Activate your ${companySafe} portal in 1 minute.`,
        eyebrow: `Client Portal${programSafe ? ` · ${programSafe}` : ''}`,
        heading: `${saludo}${nombreSafe ? `, ${nombreSafe}` : ''}. Welcome to ELVIA!`,
        intro1: `Thank you for trusting us. We are delighted that <strong>${companySafe}</strong> is joining ELVIA to support ${audiencia}, combining 24/7 AI with expert human mentorship.`,
        intro2: `We have created your account as <strong>${rolLabel}</strong>. Only one step remains to activate it:`,
        cta: 'Activate my portal and create password',
        stepsTitle: 'Your first steps',
        portalLabel: 'Your portal (once activated)',
        userLabel: 'Sign-in email',
        licenseLabel: 'License',
        privacy: '🔒 Privacy by design: your participants\' data is isolated by organization and protected with encryption and strict access controls.',
        support: `Questions or need help getting started? Write to us at <a href="mailto:soporte@elvia.lat" style="color: ${CYAN};">soporte@elvia.lat</a> — we will be glad to assist you.`,
        footer1: `© ${now.getFullYear()} ELVIA · Intelligent outplacement and career transition`,
        footer2: 'If you were not expecting this email, you can ignore it: the link will expire automatically.',
      }
    : {
        preheader: `Gracias por confiar en ELVIA. Activa tu portal de ${companySafe} en 1 minuto.`,
        eyebrow: `Portal de Clientes${programSafe ? ` · ${programSafe}` : ''}`,
        heading: `${saludo}${nombreSafe ? `, ${nombreSafe}` : ''}. ¡Bienvenido/a a ELVIA!`,
        intro1: `Gracias por confiar en nosotros. Es un gusto que <strong>${companySafe}</strong> se sume a ELVIA para acompañar ${audiencia}, combinando IA disponible 24/7 con mentoría experta humana.`,
        intro2: `Ya creamos tu cuenta como <strong>${rolLabel}</strong>. Solo falta un paso para activarla:`,
        cta: 'Activar mi portal y crear contraseña',
        stepsTitle: 'Tus primeros pasos',
        portalLabel: 'Tu portal (una vez activado)',
        userLabel: 'Usuario de acceso',
        licenseLabel: 'Licencia',
        privacy: '🔒 Privacidad por diseño: los datos de tus participantes están aislados por organización y protegidos con cifrado y controles de acceso.',
        support: `¿Dudas o necesitas ayuda con el arranque? Escríbenos a <a href="mailto:soporte@elvia.lat" style="color: ${CYAN};">soporte@elvia.lat</a> — con gusto te acompañamos.`,
        footer1: `© ${now.getFullYear()} ELVIA · Outplacement inteligente y transición laboral`,
        footer2: 'Si no esperabas este correo, puedes ignorarlo: el enlace expirará automáticamente.',
      }

  const html = `
  <div style="background: #F5F8FC; padding: 32px 12px; font-family: Arial, Helvetica, sans-serif; color: #1e293b;">
    <div style="display:none; max-height:0; overflow:hidden;">${copy.preheader}</div>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0;">
      <tr>
        <td style="padding: 24px 32px; background: #ffffff; border-bottom: 1px solid #eef2f7;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td align="left" valign="middle"><img src="${escapeHtml(elviaLogoUrl())}" alt="ELVIA" style="height: 40px; width: auto; display: block;" /></td>
              ${companyLogoHtml}
            </tr>
          </table>
        </td>
      </tr>
      <tr><td style="height: 4px; background: ${brand}; line-height: 4px; font-size: 0;">&nbsp;</td></tr>

      <tr>
        <td style="padding: 36px 32px 8px;">
          <p style="margin: 0 0 6px; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: ${CYAN}; font-weight: bold;">${copy.eyebrow}</p>
          <h1 style="margin: 0 0 16px; font-size: 24px; line-height: 1.3; color: ${NAVY};">${copy.heading}</h1>
          <p style="margin: 0 0 14px; font-size: 15px; line-height: 1.6; color: #334155;">
            ${copy.intro1}
          </p>
          <p style="margin: 0 0 8px; font-size: 15px; line-height: 1.6; color: #334155;">
            ${copy.intro2}
          </p>
        </td>
      </tr>

      <tr>
        <td align="center" style="padding: 20px 32px 28px;">
          <table role="presentation" cellpadding="0" cellspacing="0">
            <tr>
              <td align="center" style="border-radius: 10px; background: ${NAVY};">
                <a href="${setupSafe}" style="display: inline-block; padding: 15px 36px; font-size: 16px; font-weight: bold; color: #ffffff; text-decoration: none; border-radius: 10px;">${copy.cta}</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <tr>
        <td style="padding: 0 32px 8px;">
          <p style="margin: 0 0 14px; font-size: 13px; font-weight: bold; letter-spacing: .06em; text-transform: uppercase; color: #64748b;">${copy.stepsTitle}</p>
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">${pasosHtml}
          </table>
        </td>
      </tr>

      <tr>
        <td style="padding: 8px 32px 28px;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background: #F5F8FC; border-radius: 12px; border: 1px solid #e2e8f0;">
            <tr>
              <td style="padding: 18px 20px;">
                <p style="margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8;">${copy.portalLabel}</p>
                <p style="margin: 0 0 12px; font-size: 14px;"><a href="${urlSafe}" style="color: ${NAVY}; font-weight: bold; word-break: break-all;">${urlSafe}</a></p>
                <p style="margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8;">${copy.userLabel}</p>
                <p style="margin: 0${planSafe ? ' 0 12px' : ''}; font-size: 14px; font-weight: bold; color: #0f172a;">${toSafe}</p>
                ${planSafe ? `<p style="margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8;">${copy.licenseLabel}</p>
                <p style="margin: 0; font-size: 14px; font-weight: bold; color: ${EMERALD};">${planSafe}</p>` : ''}
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <tr>
        <td style="padding: 0 32px 32px;">
          <p style="margin: 0 0 6px; font-size: 13px; color: #64748b;">${copy.privacy}</p>
          <p style="margin: 0; font-size: 13px; color: #64748b;">${copy.support}</p>
        </td>
      </tr>

      <tr>
        <td style="padding: 18px 32px; background: ${NAVY};">
          <p style="margin: 0; font-size: 11px; line-height: 1.6; color: #cbd5e1; text-align: center;">
            ${copy.footer1}<br />
            ${copy.footer2}
          </p>
        </td>
      </tr>
    </table>
  </div>`

  return { subject, html }
}

const sendHRWelcomeEmail = async (to, opts = {}) => {
  if (!resend) {
    console.warn('[Resend] sendHRWelcomeEmail — email deshabilitado (sin API key)')
    return
  }
  const { subject, html } = buildHRWelcomeEmail(to, opts)
  return resend.emails.send({ from: FROM_EMAIL, to, reply_to: 'soporte@elvia.lat', subject, html })
}

// ── Código de verificación en dos pasos (alternativa a app autenticadora) ───
const buildMfaCodeEmail = (to, { nombre, companyName, code, expiresMin = 10, locale = 'es', now = new Date() } = {}) => {
  const isEn = normalizeLocale(locale) === 'en'
  const nombreSafe = escapeHtml((nombre || '').trim())
  const companySafe = escapeHtml(companyName || '')
  const codeSafe = escapeHtml(String(code || '').replace(/\D/g, '').slice(0, 6))
  const spaced = codeSafe.split('').join('&nbsp;')

  const subject = isEn
    ? `${codeSafe} is your ELVIA verification code`
    : `${codeSafe} es tu código de verificación de ELVIA`
  const copy = isEn
    ? {
        preheader: `Your ELVIA verification code expires in ${expiresMin} minutes.`,
        heading: `Verify it's you${nombreSafe ? `, ${nombreSafe}` : ''}`,
        body: `Use this code to sign in to the${companySafe ? ` <strong>${companySafe}</strong>` : ''} portal on ELVIA:`,
        expires: `Expires in <strong>${expiresMin} minutes</strong> and can only be used once.`,
        warning: `🔒 If this wasn't you, ignore this email and never share the code with anyone — the ELVIA team will never ask for it. Write to us at <a href="mailto:soporte@elvia.lat" style="color: ${CYAN};">soporte@elvia.lat</a> if you think someone is trying to access your account.`,
        footer: `© ${now.getFullYear()} ELVIA · Intelligent outplacement and career transition`,
      }
    : {
        preheader: `Tu código de verificación de ELVIA vence en ${expiresMin} minutos.`,
        heading: `Verifica que eres tú${nombreSafe ? `, ${nombreSafe}` : ''}`,
        body: `Usa este código para entrar al portal${companySafe ? ` de <strong>${companySafe}</strong>` : ''} en ELVIA:`,
        expires: `Vence en <strong>${expiresMin} minutos</strong> y solo se puede usar una vez.`,
        warning: `🔒 Si no fuiste tú, ignora este correo y no compartas el código con nadie: el equipo de ELVIA nunca te lo pedirá. Escríbenos a <a href="mailto:soporte@elvia.lat" style="color: ${CYAN};">soporte@elvia.lat</a> si crees que alguien intenta entrar a tu cuenta.`,
        footer: `© ${now.getFullYear()} ELVIA · Outplacement inteligente y transición laboral`,
      }

  const html = `
  <div style="background: #F5F8FC; padding: 32px 12px; font-family: Arial, Helvetica, sans-serif; color: #1e293b;">
    <div style="display:none; max-height:0; overflow:hidden;">${copy.preheader}</div>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0;">
      <tr><td style="padding: 24px 32px; background: #ffffff; border-bottom: 1px solid #eef2f7;"><img src="${escapeHtml(elviaLogoUrl())}" alt="ELVIA" style="height: 36px; width: auto; display: block;" /></td></tr>
      <tr><td style="height: 4px; background: ${CYAN}; line-height: 4px; font-size: 0;">&nbsp;</td></tr>
      <tr>
        <td style="padding: 32px 32px 8px;">
          <h1 style="margin: 0 0 12px; font-size: 22px; line-height: 1.3; color: ${NAVY};">${copy.heading}</h1>
          <p style="margin: 0; font-size: 15px; line-height: 1.6; color: #334155;">
            ${copy.body}
          </p>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding: 20px 32px;">
          <div style="display: inline-block; padding: 16px 28px; background: #F5F8FC; border: 1px solid #cbd5e1; border-radius: 12px; font-family: 'Courier New', monospace; font-size: 34px; font-weight: bold; letter-spacing: 6px; color: ${NAVY};">${spaced}</div>
          <p style="margin: 14px 0 0; font-size: 13px; color: #64748b;">${copy.expires}</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 4px 32px 28px;">
          <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #64748b;">
            ${copy.warning}
          </p>
        </td>
      </tr>
      <tr><td style="padding: 16px 32px; background: ${NAVY};"><p style="margin: 0; font-size: 11px; color: #cbd5e1; text-align: center;">${copy.footer}</p></td></tr>
    </table>
  </div>`
  return { subject, html }
}

const sendMfaCodeEmail = async (to, opts = {}) => {
  if (!resend) {
    console.warn('[Resend] sendMfaCodeEmail — email deshabilitado (sin API key)')
    throw new Error('email_disabled')
  }
  const { subject, html } = buildMfaCodeEmail(to, opts)
  return resend.emails.send({ from: FROM_EMAIL, to, reply_to: 'soporte@elvia.lat', subject, html })
}

/**
 * Email de activación para candidatos B2B invitados por HR Admin.
 * Incluye colores del tenant para branding consistente.
 */
const sendCandidatoInviteEmail = async (to, { nombre, apellido, companyName, primaryColor, activarUrl, hrUrl, locale = 'es' }) => {
  if (!resend) {
    console.warn('[Resend] sendCandidatoInviteEmail — email deshabilitado (sin API key)')
    return
  }
  const isEn         = normalizeLocale(locale) === 'en'
  const nombreSafe   = escapeHtml((nombre || '').trim())
  const apellidoSafe = escapeHtml((apellido || '').trim())
  const companyPlain = String(companyName || '').replace(/[\r\n]+/g, ' ').trim()
  const companySafe  = escapeHtml(companyName)
  const color        = HEX_RE.test(primaryColor || '') ? primaryColor : '#14B8A6'
  const activarSafe  = escapeHtml(activarUrl)
  const hrSafe       = escapeHtml(hrUrl || '')

  const copy = isEn
    ? {
        subject: `Activate your access to the ${companyPlain} program on ELVIA`,
        greeting: `Hello${nombreSafe ? ` ${nombreSafe}` : ''}${apellidoSafe ? ` ${apellidoSafe}` : ''} 👋`,
        intro: `<strong>${companySafe}</strong> has granted you access to <strong>ELVIA</strong>, your personal career transition support platform.`,
        step: 'To get started, activate your account by creating a password. The link is single-use and valid for <strong>1 hour</strong>.',
        cta: 'Activate my account',
        already: 'Already activated your account? Sign in here:',
        help: `If you were not expecting this email or have questions, contact us at <a href="mailto:soporte@elvia.lat" style="color: ${color};">soporte@elvia.lat</a>.`,
        footer: `© ${new Date().getFullYear()} ELVIA · Outplacement and Employability Platform`,
      }
    : {
        subject: `Activa tu acceso al programa ${companyPlain} en ELVIA`,
        greeting: `Hola${nombreSafe ? ` ${nombreSafe}` : ''}${apellidoSafe ? ` ${apellidoSafe}` : ''} 👋`,
        intro: `<strong>${companySafe}</strong> te ha dado acceso a <strong>ELVIA</strong>, tu plataforma personal de acompañamiento en transición profesional.`,
        step: 'Para empezar, activa tu cuenta creando una contraseña. El enlace es de un solo uso y válido por <strong>1 hora</strong>.',
        cta: 'Activar mi cuenta',
        already: '¿Ya activaste tu cuenta? Inicia sesión aquí:',
        help: `Si no esperabas este email o tienes dudas, contáctanos en <a href="mailto:soporte@elvia.lat" style="color: ${color};">soporte@elvia.lat</a>.`,
        footer: `© ${new Date().getFullYear()} ELVIA · Plataforma de Outplacement y Empleabilidad`,
      }

  return resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: copy.subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; line-height: 1.6; color: #1e293b;">

        <div style="text-align: center; padding: 32px 0 16px;">
          <img src="${escapeHtml(elviaLogoUrl())}" alt="ELVIA" style="height: 36px; width: auto;" />
        </div>

        <div style="background: ${color}; height: 4px; border-radius: 2px; margin-bottom: 32px;"></div>

        <h2 style="color: #0f172a; margin: 0 0 8px;">
          ${copy.greeting}
        </h2>
        <p style="color: #475569; margin: 0 0 24px;">
          ${copy.intro}
        </p>

        <p style="color: #475569; margin: 0 0 8px;">
          ${copy.step}
        </p>

        <div style="text-align: center; margin: 32px 0;">
          <a href="${activarSafe}"
             style="display: inline-block; background: ${color}; color: #ffffff; padding: 14px 40px;
                    border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 16px;">
            ${copy.cta}
          </a>
        </div>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin: 24px 0;">
          <p style="margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8;">
            ${copy.already}
          </p>
          <a href="${hrSafe}" style="color: ${color}; font-weight: bold; word-break: break-all;">${hrSafe}</a>
        </div>

        <p style="font-size: 13px; color: #64748b;">
          ${copy.help}
        </p>

        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0 16px;" />
        <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">
          ${copy.footer}
        </p>
      </div>
    `,
  })
}

/**
 * Email de bienvenida tras activación exitosa de cuenta B2B.
 * Incluye fecha de activación, fecha de caducidad y CTA a Autoconocimiento.
 */
const sendBienvenidaActivacionEmail = async (to, { nombre, apellido, companyName, primaryColor, loginUrl, activatedAt, licenseExpiresAt, locale = 'es' }) => {
  if (!resend) {
    console.warn('[Resend] sendBienvenidaActivacionEmail — email deshabilitado (sin API key)')
    return
  }
  const isEn         = normalizeLocale(locale) === 'en'
  const nombrePlain  = String(nombre || '').replace(/[\r\n]+/g, ' ').trim()
  const nombreSafe   = escapeHtml((nombre || '').trim())
  const apellidoSafe = escapeHtml((apellido || '').trim())
  const companySafe  = escapeHtml(companyName)
  const color        = HEX_RE.test(primaryColor || '') ? primaryColor : '#14B8A6'
  const loginSafe    = escapeHtml(loginUrl)

  const fmtDate = (d) => new Date(d).toLocaleDateString(isEn ? 'en-US' : 'es', { day: '2-digit', month: 'long', year: 'numeric' })
  const activacionStr  = fmtDate(activatedAt)
  const caducidadStr   = fmtDate(licenseExpiresAt)

  const copy = isEn
    ? {
        subject: `Welcome to ELVIA, ${nombrePlain || 'participant'}! Your access is ready 🎉`,
        greeting: `Welcome${nombreSafe ? `, ${nombreSafe}${apellidoSafe ? ` ${apellidoSafe}` : ''}` : ''}! 🎉`,
        intro: `Your account with <strong>${companySafe}</strong> through <strong>ELVIA</strong> is active and ready to use.`,
        infoTitle: 'Your access details',
        activatedLabel: 'Activation date',
        expiresLabel: 'Expiration date',
        startTitle: '⭐ Where to start',
        startBody: 'To unlock <strong>all platform features</strong>, including the Job Search Manager and job compatibility analysis, be sure to complete the <strong>Self-Discovery</strong> section first. It is the first step of your Career Project.',
        cta: 'Go to platform',
        help: `Have questions? Write to us at <a href="mailto:soporte@elvia.lat" style="color: ${color};">soporte@elvia.lat</a>`,
        footer: `© ${new Date().getFullYear()} ELVIA · Outplacement and Employability Platform`,
      }
    : {
        subject: `¡Bienvenido/a a ELVIA, ${nombrePlain || 'participante'}! Tu acceso está listo 🎉`,
        greeting: `¡Bienvenido/a${nombreSafe ? `, ${nombreSafe}${apellidoSafe ? ` ${apellidoSafe}` : ''}` : ''}! 🎉`,
        intro: `Tu cuenta en <strong>${companySafe}</strong> a través de <strong>ELVIA</strong> está activa y lista para usar.`,
        infoTitle: 'Información de tu acceso',
        activatedLabel: 'Fecha de activación',
        expiresLabel: 'Fecha de caducidad',
        startTitle: '⭐ Por dónde empezar',
        startBody: 'Para activar <strong>todas las funcionalidades</strong> de la plataforma, incluyendo el Gerente de Búsqueda y el análisis de compatibilidad con vacantes, es indispensable que primero completes la sección de <strong>Autoconocimiento</strong>. Es el primer paso de tu Proyecto Laboral.',
        cta: 'Ir a la plataforma',
        help: `¿Tienes dudas? Escríbenos a <a href="mailto:soporte@elvia.lat" style="color: ${color};">soporte@elvia.lat</a>`,
        footer: `© ${new Date().getFullYear()} ELVIA · Plataforma de Outplacement y Empleabilidad`,
      }

  return resend.emails.send({
    from: FROM_EMAIL,
    to,
    reply_to: 'soporte@elvia.lat',
    subject: copy.subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; line-height: 1.6; color: #1e293b;">

        <div style="text-align: center; padding: 32px 0 16px;">
          <img src="${escapeHtml(elviaLogoUrl())}" alt="ELVIA" style="height: 36px; width: auto;" />
        </div>

        <div style="background: ${color}; height: 4px; border-radius: 2px; margin-bottom: 32px;"></div>

        <h2 style="color: #0f172a; margin: 0 0 6px;">
          ${copy.greeting}
        </h2>
        <p style="color: #475569; margin: 0 0 24px;">
          ${copy.intro}
        </p>

        <!-- Datos de licencia -->
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 0 0 28px;">
          <p style="margin: 0 0 12px; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: .05em; color: #64748b;">
            ${copy.infoTitle}
          </p>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; font-size: 14px; color: #64748b; width: 50%;">${copy.activatedLabel}</td>
              <td style="padding: 8px 0; font-size: 14px; font-weight: bold; color: #0f172a;">${activacionStr}</td>
            </tr>
            <tr style="border-top: 1px solid #e2e8f0;">
              <td style="padding: 8px 0; font-size: 14px; color: #64748b;">${copy.expiresLabel}</td>
              <td style="padding: 8px 0; font-size: 14px; font-weight: bold; color: ${color};">${caducidadStr}</td>
            </tr>
          </table>
        </div>

        <!-- Primer paso recomendado -->
        <div style="background: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 0 8px 8px 0; padding: 16px 20px; margin: 0 0 28px;">
          <p style="margin: 0 0 6px; font-weight: bold; color: #92400e;">${copy.startTitle}</p>
          <p style="margin: 0; font-size: 14px; color: #78350f;">
            ${copy.startBody}
          </p>
        </div>

        <div style="text-align: center; margin: 32px 0;">
          <a href="${loginSafe}"
             style="display: inline-block; background: ${color}; color: #ffffff; padding: 14px 40px;
                    border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 16px;">
            ${copy.cta}
          </a>
        </div>

        <p style="font-size: 13px; color: #64748b; text-align: center;">
          ${copy.help}
        </p>

        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0 16px;" />
        <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">
          ${copy.footer}
        </p>
      </div>
    `,
  })
}

const buildInternalStaffInviteEmail = ({ nombre, roleLabel, actionUrl, adminUrl, locale = 'es' } = {}) => {
  const loc = normalizeLocale(locale)
  const isEn = loc === 'en'
  const nombreSafe = escapeHtml((nombre || '').trim())
  const roleSafe = escapeHtml(roleLabel || (isEn ? 'ELVIA Team' : 'Equipo ELVIA'))
  const actionSafe = escapeHtml(actionUrl || '')
  const adminSafe = escapeHtml(adminUrl || '')
  const logo = escapeHtml(elviaLogoUrl())

  const copy = isEn
    ? {
        subject: 'Your corporate access to the ELVIA team',
        badge: 'Internal Team · Access',
        heading: `Hello${nombreSafe ? `, ${nombreSafe}` : ''}`,
        intro: `Welcome to the internal <strong>ELVIA</strong> team with the <strong>${roleSafe}</strong> profile.`,
        instruction: 'To activate your corporate account securely, set your personal password using the button below:',
        cta: 'Set my password',
        hint: 'Once your password is set, you can always sign in at:',
        footer: `© ${new Date().getFullYear()} ELVIA · Career Transition and Employability Platform`,
      }
    : {
        subject: 'Tu acceso corporativo al equipo de ELVIA',
        badge: 'Equipo Interno · Acceso',
        heading: `Hola${nombreSafe ? `, ${nombreSafe}` : ''}`,
        intro: `Te damos la bienvenida al equipo interno de <strong>ELVIA</strong> con el perfil <strong>${roleSafe}</strong>.`,
        instruction: 'Para activar tu cuenta corporativa de forma segura, define tu contraseña personal desde el siguiente botón:',
        cta: 'Configurar mi contraseña',
        hint: 'Una vez configurada tu contraseña, podrás ingresar siempre desde:',
        footer: `© ${new Date().getFullYear()} ELVIA · Plataforma de Transición Laboral y Empleabilidad`,
      }

  return {
    subject: copy.subject,
    html: `<!DOCTYPE html><html lang="${loc}"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:#FFFFFF;padding:24px 32px;border-bottom:1px solid #E2E8F0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="middle"><img src="${logo}" alt="ELVIA" height="36" style="display:block;height:36px;width:auto;" /></td>
            <td align="right" valign="middle"><span style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#0891B2;font-weight:700;">${copy.badge}</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${CYAN};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:32px;line-height:1.65;font-size:15px;">
          <h2 style="margin:0 0 12px;color:${NAVY};font-size:20px;">${copy.heading}</h2>
          <p style="margin:0 0 16px;">${copy.intro}</p>
          <p style="margin:0 0 24px;">${copy.instruction}</p>
          <div style="text-align:center;margin:28px 0;">
            <a href="${actionSafe}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:14px 32px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;">${copy.cta}</a>
          </div>
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:14px 16px;font-size:13px;color:#475569;">
            ${copy.hint}<br />
            <a href="${adminSafe}" style="color:#0284C7;font-weight:600;text-decoration:none;">${adminSafe}</a>
          </div>
          <hr style="border:none;border-top:1px solid #E2E8F0;margin:28px 0 16px;" />
          <p style="margin:0;font-size:11px;color:#94A3B8;text-align:center;">${copy.footer}</p>
        </td></tr>
      </table>
    </body></html>`,
  }
}

const buildManagedLicenseEmail = ({ companyName, companyLogoUrl, primaryColor, nombre, activationDays = 10, reminderDays = null, activateUrl, locale = 'es' } = {}) => {
  const loc = normalizeLocale(locale)
  const isEn = loc === 'en'
  const companyPlain = (companyName || (isEn ? 'Your organization' : 'Tu organización')).replace(/[\r\n]+/g, ' ').trim()
  const companySafe = escapeHtml(companyPlain)
  const nombreSafe = escapeHtml((nombre || '').trim())
  const urlSafe = escapeHtml(activateUrl || '')
  const elviaLogo = escapeHtml(elviaLogoUrl())
  const clientLogo = companyLogoUrl ? safeHttpsUrl(companyLogoUrl) : null
  const brandBar = HEX_RE.test(primaryColor || '') ? primaryColor : CYAN

  const isReminder = reminderDays !== null && reminderDays !== undefined
  const subject = isEn
    ? (isReminder
      ? `Reminder: activate your ELVIA career support license (${companyPlain})`
      : `${companyPlain} & ELVIA · Activate your career transition program`)
    : (isReminder
      ? `Recordatorio: activa tu licencia de acompañamiento en ELVIA (${companyPlain})`
      : `${companyPlain} y ELVIA · Activa tu programa de transición profesional`)

  const urgencyPlain = isEn
    ? (!isReminder
      ? `You have ${Number(activationDays) || 10} calendar days to activate your license.`
      : reminderDays === 0
        ? 'Your invitation expires today.'
        : `${Number(reminderDays)} calendar days remaining to activate your license.`)
    : (!isReminder
      ? `Tienes ${Number(activationDays) || 10} días calendario para activar tu licencia.`
      : reminderDays === 0
        ? 'Hoy vence tu invitación.'
        : `Quedan ${Number(reminderDays)} días calendario para activar tu licencia.`)

  const urgencyText = isEn
    ? (!isReminder
      ? `You have <strong>${Number(activationDays) || 10} calendar days</strong> to activate your access at no cost to you.`
      : reminderDays === 0
        ? '<strong>Today is the last day</strong> to activate your personalized invitation.'
        : `You have <strong>${Number(reminderDays)} calendar days</strong> remaining to activate your access.`)
    : (!isReminder
      ? `Cuentas con <strong>${Number(activationDays) || 10} días calendario</strong> para activar tu acceso sin costo para ti.`
      : reminderDays === 0
        ? '<strong>Hoy es el último día</strong> para activar tu invitación personalizada.'
        : `Te quedan <strong>${Number(reminderDays)} días calendario</strong> para activar tu acceso.`)

  const text = isEn
    ? `${companyPlain} invites you to ELVIA. ${urgencyPlain}\n\nComplete your registration using this personal link:\n${activateUrl}`
    : `${companyPlain} te invita a ELVIA. ${urgencyPlain}\n\nCompleta tu alta desde este enlace personal:\n${activateUrl}`

  const copy = isEn
    ? {
        eyebrow: `Corporate program · ${companySafe}`,
        heading: `Hello${nombreSafe ? `, ${nombreSafe}` : ''}`,
        intro: `<strong>${companySafe}</strong> has made the comprehensive career support program on <strong>ELVIA</strong> available to you (Self-Discovery, Harvard Executive CV, LinkedIn® Pro, Interview Simulator, and Job Search Manager).`,
        confidential: 'Your workspace is 100% confidential.',
        cta: 'Activate my ELVIA account',
        help: 'Questions about your access? Write to us at <a href="mailto:soporte@elvia.lat" style="color:#0284C7;">soporte@elvia.lat</a>',
        footer: `© ${new Date().getFullYear()} ELVIA · Confidentiality and executive career support`,
      }
    : {
        eyebrow: `Programa corporativo · ${companySafe}`,
        heading: `Hola${nombreSafe ? `, ${nombreSafe}` : ''}`,
        intro: `<strong>${companySafe}</strong> puso a tu disposición el programa integral de acompañamiento profesional en <strong>ELVIA</strong> (Autoconocimiento, CV Ejecutivo Harvard, LinkedIn® Pro, Simulador de Entrevistas y Gerente de Búsqueda).`,
        confidential: 'Tu espacio es 100% confidencial.',
        cta: 'Activar mi cuenta en ELVIA',
        help: '¿Dudas con tu acceso? Escríbenos a <a href="mailto:soporte@elvia.lat" style="color:#0284C7;">soporte@elvia.lat</a>',
        footer: `© ${new Date().getFullYear()} ELVIA · Confidencialidad y acompañamiento ejecutivo`,
      }

  return {
    subject,
    text,
    html: `<!DOCTYPE html><html lang="${loc}"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:#FFFFFF;padding:24px 32px;border-bottom:1px solid #EEF2F7;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td align="left" valign="middle"><img src="${elviaLogo}" alt="ELVIA" height="36" style="display:block;height:36px;width:auto;" /></td>
            ${clientLogo ? `<td align="right" valign="middle"><img src="${escapeHtml(clientLogo)}" alt="${companySafe}" style="display:block;max-height:36px;max-width:150px;width:auto;height:auto;" /></td>` : ''}
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${brandBar};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:32px;line-height:1.65;font-size:15px;">
          <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#0891B2;font-weight:700;">${copy.eyebrow}</p>
          <h2 style="margin:0 0 12px;color:${NAVY};font-size:21px;">${copy.heading}</h2>
          <p style="margin:0 0 14px;">${copy.intro}</p>
          <p style="margin:0 0 24px;">${urgencyText} ${copy.confidential}</p>
          <div style="text-align:center;margin:28px 0;">
            <a href="${urlSafe}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:14px 34px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;">${copy.cta}</a>
          </div>
          <p style="margin:0;font-size:12px;color:#64748B;text-align:center;">${copy.help}</p>
          <hr style="border:none;border-top:1px solid #E2E8F0;margin:26px 0 14px;" />
          <p style="margin:0;font-size:11px;color:#94A3B8;text-align:center;">${copy.footer}</p>
        </td></tr>
      </table>
    </body></html>`,
  }
}

const buildSupportTicketEmail = ({ ticketId, companyName, subject: ticketBody, portalUrl, locale = 'es' } = {}) => {
  const loc = normalizeLocale(locale)
  const isEn = loc === 'en'
  const folioSafe = escapeHtml(String(ticketId || '').slice(0, 8))
  const fullIdSafe = escapeHtml(String(ticketId || ''))
  const companyPlain = String(companyName || '').replace(/[\r\n]+/g, ' ').trim()
  const companySafe = escapeHtml(companyName || (isEn ? 'B2B Client' : 'Cliente B2B'))
  const bodySafe = escapeHtml(ticketBody || '')
  const urlSafe = escapeHtml(portalUrl || `${frontendBase()}/admin`)
  const logo = escapeHtml(elviaLogoUrl())

  const copy = isEn
    ? {
        subject: `ELVIA B2B Support · Ticket ${folioSafe} (${companyPlain || 'Program'})`,
        text: `Inquiry ${ticketId}\nCompany: ${companyName || 'B2B Client'}\n\n${ticketBody}\n\nHandle this request in the ELVIA panel: ${portalUrl || frontendBase() + '/admin'}`,
        badge: `B2B Support · Ticket ${folioSafe}`,
        intro: `A new inquiry was submitted from the HR portal of <strong>${companySafe}</strong>:`,
        fullId: 'Full ID:',
        cta: 'Open B2B Support in ELVIA',
      }
    : {
        subject: `ELVIA Soporte B2B · Folio ${folioSafe} (${companyName || 'Programa'})`,
        text: `Consulta ${ticketId}\nEmpresa: ${companyName || 'Cliente B2B'}\n\n${ticketBody}\n\nAtiende esta solicitud en el panel de ELVIA: ${portalUrl || frontendBase() + '/admin'}`,
        badge: `Soporte B2B · Folio ${folioSafe}`,
        intro: `Se registró una nueva consulta desde el portal de RR. HH. de <strong>${companySafe}</strong>:`,
        fullId: 'ID completo:',
        cta: 'Abrir Soporte B2B en ELVIA',
      }

  return {
    subject: copy.subject,
    text: copy.text,
    html: `<!DOCTYPE html><html lang="${loc}"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:#FFFFFF;padding:22px 32px;border-bottom:1px solid #E2E8F0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="middle"><img src="${logo}" alt="ELVIA" height="32" style="display:block;height:32px;width:auto;" /></td>
            <td align="right" valign="middle"><span style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#0891B2;font-weight:700;">${copy.badge}</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${CYAN};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:28px 32px;line-height:1.6;font-size:14px;">
          <p style="margin:0 0 12px;">${copy.intro}</p>
          <div style="background:#F8FAFC;border-left:4px solid ${CYAN};padding:14px 16px;border-radius:8px;margin:16px 0;white-space:pre-wrap;color:#0F172A;">${bodySafe}</div>
          <p style="margin:0 0 22px;font-size:12px;color:#64748B;">${copy.fullId} <code>${fullIdSafe}</code></p>
          <div style="text-align:center;margin:24px 0;">
            <a href="${urlSafe}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">${copy.cta}</a>
          </div>
        </td></tr>
      </table>
    </body></html>`,
  }
}

const buildHrReferralRewardEmail = ({
  contactName,
  referrerCompanyName,
  referredCompanyName,
  bonusSeats,
  rewardPreference = 'seats',
  commissionPct = null,
  locale = 'es',
} = {}) => {
  const loc = normalizeLocale(locale)
  const isEn = loc === 'en'
  const isCommission = rewardPreference === 'commission_pct'
  const seats = Math.max(0, Number(bonusSeats) || 0)
  const pct = Number(commissionPct) || 5
  const contactSafe = escapeHtml(String(contactName || '').trim())
  const referrerPlain = String(
    referrerCompanyName || (isEn ? 'ELVIA Ambassador Program' : 'Programa de Embajadores ELVIA')
  )
    .replace(/[\r\n]+/g, ' ')
    .trim()
  const referredPlain = String(referredCompanyName || (isEn ? 'your referred organization' : 'tu organización referida'))
    .replace(/[\r\n]+/g, ' ')
    .trim()
  const referrerSafe = escapeHtml(referrerPlain)
  const referredSafe = escapeHtml(referredPlain)
  const logo = escapeHtml(elviaLogoUrl())
  const portalUrl = escapeHtml(`${frontendBase()}/acceso-empresas`)

  const copy = isEn
    ? {
        subject: isCommission
          ? `ELVIA Ambassadors · ${pct}% commission approved for ${referredPlain}`
          : `ELVIA HR Champions · +${Math.max(1, seats)} complimentary seats credited to ${referrerPlain}`,
        text: isCommission
          ? `Hello${contactName ? `, ${String(contactName).trim()}` : ''}!\n\nThank you for referring ${referredPlain} to ELVIA. Your ${pct}% project commission reward has been approved.`
          : `Hello${contactName ? `, ${String(contactName).trim()}` : ''}!\n\nThank you for referring ${referredPlain} to ELVIA. We have credited +${Math.max(1, seats)} complimentary seats to ${referrerPlain}'s career transition program.\n\nAccess your corporate portal: ${frontendBase()}/acceso-empresas`,
        badge: isCommission ? 'ELVIA Ambassadors · Commission' : 'HR Champions · B2B Referral',
        heading: `Thank you for your trust${contactSafe ? `, ${contactSafe}` : ''}!`,
        intro: isCommission
          ? `Thanks to your referral of <strong>${referredSafe}</strong>, your <strong>${pct}%</strong> project commission reward with <strong>ELVIA</strong> has been approved.`
          : `Thanks to your referral of <strong>${referredSafe}</strong>, we have credited complimentary seats directly to <strong>${referrerSafe}</strong>'s active program on <strong>ELVIA</strong>.`,
        creditBadge: isCommission
          ? `${pct}% project commission approved`
          : `+${Math.max(1, seats)} complimentary seats credited`,
        detail: isCommission
          ? 'Our finance & partnerships team will process your commission payout according to your active agreement.'
          : 'These seats are already available in your contract total so your organization can support more people in their career transition at no extra cost.',
        cta: 'Go to Corporate Portal',
        footer: `© ${new Date().getFullYear()} ELVIA · Executive Career Transition and Outplacement`,
      }
    : {
        subject: isCommission
          ? `Embajadores ELVIA · Comisión del ${pct}% acreditada por ${referredPlain}`
          : `ELVIA HR Champions · +${Math.max(1, seats)} cupos de cortesía acreditados para ${referrerPlain}`,
        text: isCommission
          ? `¡Hola${contactName ? `, ${String(contactName).trim()}` : ''}!\n\nGracias por referir a ${referredPlain} en ELVIA. Hemos aprobado tu recompensa del ${pct}% del proyecto.`
          : `¡Hola${contactName ? `, ${String(contactName).trim()}` : ''}!\n\nGracias por recomendar a ${referredPlain} en ELVIA. Hemos acreditado +${Math.max(1, seats)} cupos de cortesía al programa de transición laboral de ${referrerPlain}.\n\nIngresa a tu portal corporativo: ${frontendBase()}/acceso-empresas`,
        badge: isCommission ? 'Embajadores ELVIA · Comisión' : 'HR Champions · Referidos B2B',
        heading: `¡Gracias por tu confianza${contactSafe ? `, ${contactSafe}` : ''}!`,
        intro: isCommission
          ? `Gracias por referir a <strong>${referredSafe}</strong>, aprobamos tu recompensa del <strong>${pct}%</strong> del proyecto en <strong>ELVIA</strong>.`
          : `Gracias por recomendar a <strong>${referredSafe}</strong>, hemos acreditado nuevos beneficios directamente al programa de <strong>${referrerSafe}</strong> en <strong>ELVIA</strong>.`,
        creditBadge: isCommission
          ? `Comisión aprobada: ${pct}% del programa`
          : `+${Math.max(1, seats)} cupos de cortesía`,
        detail: isCommission
          ? 'Nuestro equipo de alianzas y finanzas coordinará la liquidación correspondiente conforme a tu convenio.'
          : 'Estos cupos ya se sumaron al total disponible de tu contrato para que puedas acompañar a más colaboradores en su transición laboral sin costo adicional.',
        cta: 'Ir al Portal de Empresas',
        footer: `© ${new Date().getFullYear()} ELVIA · Acompañamiento Ejecutivo y Transición Laboral`,
      }

  return {
    subject: copy.subject,
    text: copy.text,
    html: `<!DOCTYPE html><html lang="${loc}"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:${NAVY};padding:22px 32px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="middle"><img src="${logo}" alt="ELVIA" height="34" style="display:block;height:34px;width:auto;" /></td>
            <td align="right" valign="middle"><span style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${CYAN};font-weight:700;">${copy.badge}</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${EMERALD};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:32px;line-height:1.65;font-size:15px;">
          <h2 style="margin:0 0 12px;color:${NAVY};font-size:21px;">${copy.heading}</h2>
          <p style="margin:0 0 20px;color:#334155;">${copy.intro}</p>
          <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;padding:18px 20px;text-align:center;margin:20px 0;">
            <span style="font-size:20px;font-weight:800;color:${EMERALD};">${copy.creditBadge}</span>
          </div>
          <p style="margin:0 0 24px;font-size:14px;color:#475569;">${copy.detail}</p>
          <div style="text-align:center;margin:26px 0;">
            <a href="${portalUrl}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:14px 32px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">${copy.cta}</a>
          </div>
          <hr style="border:none;border-top:1px solid #E2E8F0;margin:26px 0 14px;" />
          <p style="margin:0;font-size:11px;color:#94A3B8;text-align:center;">${copy.footer}</p>
        </td></tr>
      </table>
    </body></html>`,
  }
}

const buildSupportReplyEmail = ({
  ticketId,
  companyName,
  requesterName,
  subject: ticketSubject,
  replyBody,
  status = 'working',
  portalUrl,
  locale = 'es',
} = {}) => {
  const loc = normalizeLocale(locale)
  const isEn = loc === 'en'
  const folioPlain = String(ticketId || '').replace(/[\r\n]+/g, '').slice(0, 8)
  const folioSafe = escapeHtml(folioPlain)
  const companyPlain = String(companyName || (isEn ? 'Corporate Program' : 'Programa Corporativo'))
    .replace(/[\r\n]+/g, ' ')
    .trim()
  const companySafe = escapeHtml(companyPlain)
  const requesterSafe = escapeHtml(String(requesterName || '').trim())
  const subjectSafe = escapeHtml(String(ticketSubject || '').trim())
  const replySafe = escapeHtml(String(replyBody || '').trim())
  const urlPlain = portalUrl || `${frontendBase()}/acceso-empresas`
  const urlSafe = escapeHtml(urlPlain)
  const logo = escapeHtml(elviaLogoUrl())
  const isResolved = status === 'resolved'

  const copy = isEn
    ? {
        subject: `ELVIA Support · Update on ticket ${folioPlain} (${companyPlain})`,
        text: `Hello${requesterName ? ` ${String(requesterName).trim()}` : ''},\n\nOur ELVIA support team has replied to your inquiry #${folioPlain} (${String(ticketSubject || '').trim()}):\n\n${String(replyBody || '').trim()}\n\nStatus: ${isResolved ? 'Resolved' : 'In progress'}\nView in your HR portal: ${urlPlain}`,
        badge: isResolved ? `Ticket ${folioSafe} · Resolved` : `Ticket ${folioSafe} · New Reply`,
        greeting: `Hello${requesterSafe ? `, ${requesterSafe}` : ''}`,
        intro: `The <strong>ELVIA</strong> support team shared an update regarding the inquiry from <strong>${companySafe}</strong>:`,
        originalLabel: 'Original inquiry:',
        statusNote: isResolved
          ? 'We have marked this inquiry as <strong>Resolved</strong>. If you need any additional help, simply reply from the Support section in your HR portal and the ticket will reopen automatically.'
          : 'Your inquiry remains <strong>In progress</strong>. You can view the full conversation and send additional details directly from your HR portal.',
        cta: 'Open HR Portal',
        footer: `© ${new Date().getFullYear()} ELVIA · Executive Career Transition and Outplacement`,
      }
    : {
        subject: `Soporte ELVIA · Respuesta al folio ${folioPlain} (${companyPlain})`,
        text: `Hola${requesterName ? ` ${String(requesterName).trim()}` : ''},\n\nNuestro equipo de soporte ELVIA respondió a tu consulta #${folioPlain} (${String(ticketSubject || '').trim()}):\n\n${String(replyBody || '').trim()}\n\nEstado: ${isResolved ? 'Resuelta' : 'En atención'}\nConsulta el hilo en tu portal RR. HH.: ${urlPlain}`,
        badge: isResolved ? `Folio ${folioSafe} · Resuelta` : `Folio ${folioSafe} · Nueva respuesta`,
        greeting: `Hola${requesterSafe ? `, ${requesterSafe}` : ''}`,
        intro: `El equipo de soporte de <strong>ELVIA</strong> compartió una respuesta sobre la solicitud del programa de <strong>${companySafe}</strong>:`,
        originalLabel: 'Consulta original:',
        statusNote: isResolved
          ? 'Hemos marcado esta consulta como <strong>Resuelta</strong>. Si necesitas apoyo adicional sobre este tema, puedes responder desde la sección Soporte de tu portal de RR. HH. y el folio se reabrirá automáticamente.'
          : 'Tu solicitud continúa <strong>En atención</strong>. Puedes revisar el historial y agregar comentarios desde tu portal corporativo de RR. HH.',
        cta: 'Ir al Portal de RR. HH.',
        footer: `© ${new Date().getFullYear()} ELVIA · Acompañamiento Ejecutivo y Transición Laboral`,
      }

  return {
    subject: copy.subject,
    text: copy.text,
    html: `<!DOCTYPE html><html lang="${loc}"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:${NAVY};padding:22px 32px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="middle"><img src="${logo}" alt="ELVIA" height="32" style="display:block;height:32px;width:auto;" /></td>
            <td align="right" valign="middle"><span style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${isResolved ? EMERALD : CYAN};font-weight:700;">${copy.badge}</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${isResolved ? EMERALD : CYAN};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:28px 32px;line-height:1.65;font-size:14px;">
          <p style="margin:0 0 10px;font-weight:700;font-size:16px;color:${NAVY};">${copy.greeting}</p>
          <p style="margin:0 0 16px;color:#334155;">${copy.intro}</p>
          <div style="background:#F8FAFC;border-left:4px solid ${isResolved ? EMERALD : CYAN};padding:16px 18px;border-radius:8px;margin:16px 0;white-space:pre-wrap;color:#0F172A;font-size:14px;">${replySafe}</div>
          ${subjectSafe ? `<p style="margin:0 0 16px;font-size:12px;color:#64748B;"><strong>${copy.originalLabel}</strong> ${subjectSafe}</p>` : ''}
          <p style="margin:0 0 24px;font-size:13px;color:#475569;">${copy.statusNote}</p>
          <div style="text-align:center;margin:24px 0;">
            <a href="${urlSafe}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">${copy.cta}</a>
          </div>
          <hr style="border:none;border-top:1px solid #E2E8F0;margin:24px 0 14px;" />
          <p style="margin:0;font-size:11px;color:#94A3B8;text-align:center;">${copy.footer}</p>
        </td></tr>
      </table>
    </body></html>`,
  }
}

const buildMarketingCampaignEmail = ({
  contactName,
  companyName,
  subject,
  preheader,
  bodyMarkdown,
  ctaLabel,
  ctaUrl,
  unsubscribeUrl,
  locale = 'es',
} = {}) => {
  const loc = normalizeLocale(locale)
  const isEn = loc === 'en'
  const contactPlain = String(contactName || '').trim()
  const companyPlain = String(companyName || '').trim()
  const cleanSubject = String(subject || (isEn ? 'ELVIA Executive Insights' : 'Novedades Ejecutivas de ELVIA'))
    .replace(/\{\{\s*nombre\s*\}\}/gi, contactPlain || (isEn ? 'there' : ''))
    .replace(/\{\{\s*empresa\s*\}\}/gi, companyPlain || (isEn ? 'your organization' : 'tu organización'))
    .replace(/[\r\n]+/g, ' ')
    .trim()
  const preheaderSafe = escapeHtml(String(preheader || '').trim())
  const rawBody = String(bodyMarkdown || '')
    .replace(/\{\{\s*nombre\s*\}\}/gi, contactPlain || (isEn ? 'there' : ''))
    .replace(/\{\{\s*empresa\s*\}\}/gi, companyPlain || (isEn ? 'your organization' : 'tu organización'))
    .trim()
  const paragraphsHtml = rawBody
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;color:#334155;line-height:1.68;font-size:15px;white-space:pre-line;">${escapeHtml(p.trim())}</p>`)
    .join('')

  let safeCtaUrl = null
  if (ctaUrl) {
    try {
      const parsed = new URL(String(ctaUrl).trim())
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        safeCtaUrl = escapeHtml(parsed.toString())
      }
    } catch {
      safeCtaUrl = null
    }
  }
  const ctaLabelSafe = escapeHtml(String(ctaLabel || (isEn ? 'Learn more' : 'Conocer más')).trim())
  const unsubSafe = escapeHtml(String(unsubscribeUrl || `${frontendBase()}`).trim())
  const logo = escapeHtml(elviaLogoUrl())

  const copy = isEn
    ? {
        badge: 'ELVIA · Executive Talent & Transition',
        optOutNote: 'You are receiving this B2B executive communication because your corporate contact was registered with ELVIA.',
        optOutCta: 'Unsubscribe in 1 click',
        footer: `© ${new Date().getFullYear()} ELVIA · Executive Career Transition and Outplacement`,
      }
    : {
        badge: 'ELVIA · Talento y Transición Laboral',
        optOutNote: 'Recibes esta comunicación ejecutiva B2B porque tu contacto corporativo fue registrado con ELVIA.',
        optOutCta: 'Darme de baja en 1 clic',
        footer: `© ${new Date().getFullYear()} ELVIA · Acompañamiento Ejecutivo y Transición Laboral`,
      }

  const text = `${rawBody}${ctaUrl ? `\n\n${ctaLabel || copy.badge}: ${ctaUrl}` : ''}\n\n---\n${copy.optOutCta}: ${unsubscribeUrl || frontendBase()}`

  return {
    subject: cleanSubject,
    text,
    html: `<!DOCTYPE html><html lang="${loc}"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      ${preheaderSafe ? `<div style="display:none;max-height:0;overflow:hidden;">${preheaderSafe}</div>` : ''}
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:${NAVY};padding:22px 32px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="middle"><img src="${logo}" alt="ELVIA" height="32" style="display:block;height:32px;width:auto;" /></td>
            <td align="right" valign="middle"><span style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${CYAN};font-weight:700;">${copy.badge}</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${CYAN};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:30px 32px;">
          ${paragraphsHtml}
          ${safeCtaUrl ? `<div style="text-align:center;margin:26px 0;"><a href="${safeCtaUrl}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:13px 30px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">${ctaLabelSafe}</a></div>` : ''}
          <hr style="border:none;border-top:1px solid #E2E8F0;margin:26px 0 14px;" />
          <p style="margin:0 0 8px;font-size:11px;color:#64748B;text-align:center;">${copy.optOutNote} <a href="${unsubSafe}" style="color:#0891B2;text-decoration:underline;">${copy.optOutCta}</a>.</p>
          <p style="margin:0;font-size:11px;color:#94A3B8;text-align:center;">${copy.footer}</p>
        </td></tr>
      </table>
    </body></html>`,
  }
}

const buildPlacementHrEmail = ({
  participantName,
  shareNameWithHr = true,
  companyName,
  companyLogoUrl,
  primaryColor,
  locale = 'es',
} = {}) => {
  const loc = normalizeLocale(locale)
  const isEn = loc === 'en'
  const companyPlain = String(companyName || (isEn ? 'your company' : 'tu compañía')).replace(/[\r\n]+/g, ' ').trim()
  const companySafe = escapeHtml(companyPlain)
  const cleanName = String(participantName || '').replace(/[\r\n]+/g, ' ').trim()
  const displayWho = shareNameWithHr && cleanName
    ? cleanName
    : (isEn ? 'A participant from your cohort' : 'Un participante de tu cohorte')
  const whoSafe = escapeHtml(displayWho)
  const elviaLogo = escapeHtml(elviaLogoUrl())
  const clientLogo = companyLogoUrl ? safeHttpsUrl(companyLogoUrl) : null
  const brandBar = HEX_RE.test(primaryColor || '') ? primaryColor : CYAN

  const subject = isEn
    ? `Good news (${companyPlain}): a new career placement milestone`
    : `Buena noticia (${companyPlain}): nuevo hito de recolocación laboral`

  const copy = isEn
    ? {
        badge: `Career Placement · ${companySafe}`,
        heading: `${whoSafe} just landed a new professional opportunity.`,
        body: `Thank you for partnering with <strong>ELVIA</strong> to accompany their career transition. Your organization's structured support made a tangible difference in this step forward.`,
        privacyNote: 'In accordance with ELVIA strict confidentiality standards, details about their new company, role, start date, and compensation remain completely private.',
        portalCta: 'Open Corporate HR Portal',
        footer: `© ${new Date().getFullYear()} ELVIA · Executive Career Transition & Employer Brand`,
      }
    : {
        badge: `Recolocación Laboral · ${companySafe}`,
        heading: `${whoSafe} ya consiguió su siguiente paso profesional.`,
        body: `Gracias por acompañarlo con <strong>ELVIA</strong> hacia esta nueva etapa. El respaldo estructurado de tu compañía marcó una diferencia real en su proceso de transición.`,
        privacyNote: 'Por estricta confidencialidad de ELVIA, los detalles de su nueva empresa, cargo, fecha de ingreso y compensación se mantienen completamente privados.',
        portalCta: 'Ver Portal Corporativo de RR. HH.',
        footer: `© ${new Date().getFullYear()} ELVIA · Transición Laboral y Marca Empleadora`,
      }

  const hrPortalUrl = escapeHtml(`${frontendBase()}/acceso-empresas`)
  const text = isEn
    ? `${displayWho} just landed a new professional opportunity.\n\nThank you for accompanying their transition with ELVIA.\n\n${copy.privacyNote}`
    : `${displayWho} ya consiguió su siguiente paso profesional.\n\nGracias por acompañarlo con ELVIA.\n\n${copy.privacyNote}`

  return {
    subject,
    text,
    html: `<!DOCTYPE html><html lang="${loc}"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:#FFFFFF;padding:22px 32px;border-bottom:1px solid #EEF2F7;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td align="left" valign="middle"><img src="${elviaLogo}" alt="ELVIA" height="34" style="display:block;height:34px;width:auto;" /></td>
            ${clientLogo ? `<td align="right" valign="middle"><img src="${escapeHtml(clientLogo)}" alt="${companySafe}" style="display:block;max-height:34px;max-width:150px;width:auto;height:auto;" /></td>` : ''}
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${brandBar};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:32px;line-height:1.65;font-size:15px;">
          <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#0F766E;font-weight:700;">${copy.badge}</p>
          <h2 style="margin:0 0 14px;color:${NAVY};font-size:21px;line-height:1.3;">${copy.heading}</h2>
          <p style="margin:0 0 18px;color:#334155;">${copy.body}</p>
          <div style="background:#F8FAFC;border-left:4px solid ${CYAN};padding:14px 16px;border-radius:8px;margin:18px 0 24px;font-size:13px;color:#475569;">
            ${copy.privacyNote}
          </div>
          <div style="text-align:center;margin:24px 0;">
            <a href="${hrPortalUrl}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">${copy.portalCta}</a>
          </div>
          <hr style="border:none;border-top:1px solid #E2E8F0;margin:26px 0 14px;" />
          <p style="margin:0;font-size:11px;color:#94A3B8;text-align:center;">${copy.footer}</p>
        </td></tr>
      </table>
    </body></html>`,
  }
}

const buildPlacementInternalEmail = ({
  participantName,
  participantEmail,
  companyName,
  outcomeType = 'employment',
  newCompany,
  newRole,
  city,
  startDate,
  daysInProgram,
  interestedIn90Days = false,
  promoCode,
  eventKind = 'placed',
  locale = 'es',
} = {}) => {
  const loc = normalizeLocale(locale)
  const isEn = loc === 'en'
  const cleanName = String(participantName || (isEn ? 'Participant' : 'Participante')).replace(/[\r\n]+/g, ' ').trim()
  const cleanOrigin = String(companyName || (isEn ? 'Independent' : 'Programa Directo')).replace(/[\r\n]+/g, ' ').trim()
  const cleanNewCompany = String(newCompany || '').replace(/[\r\n]+/g, ' ').trim()
  const cleanNewRole = String(newRole || '').replace(/[\r\n]+/g, ' ').trim()
  const is90DaysTrigger = eventKind === '90days_interest'

  const outcomeLabels = isEn
    ? { employment: 'New Role', consulting: 'Consulting', entrepreneurship: 'Entrepreneurship' }
    : { employment: 'Nuevo empleo', consulting: 'Consultoría', entrepreneurship: 'Emprendimiento' }
  const outcomeSafe = escapeHtml(outcomeLabels[outcomeType] || outcomeLabels.employment)
  const daysSafe = Number.isFinite(Number(daysInProgram)) ? `${Number(daysInProgram)} ${isEn ? 'days' : 'días'}` : (isEn ? 'N/A' : 'N/D')

  const subject = isEn
    ? (is90DaysTrigger
      ? `ELVIA 90Days Lead: ${cleanName} (${cleanOrigin})`
      : `New placement logged: ${cleanName} (${cleanOrigin})`)
    : (is90DaysTrigger
      ? `Interés en ELVIA 90Days: ${cleanName} (${cleanOrigin})`
      : `Nueva colocación registrada: ${cleanName} (${cleanOrigin})`)

  const adminUrl = escapeHtml(`${frontendBase()}/admin`)
  const logo = escapeHtml(elviaLogoUrl())

  const text = `${subject}\nParticipante: ${cleanName} (${participantEmail || '-'})\nCompañía origen: ${cleanOrigin}\nRuta: ${outcomeLabels[outcomeType] || outcomeType}\nNueva empresa: ${cleanNewCompany}\nNuevo rol: ${cleanNewRole}\nCiudad: ${city || '-'}\nIngreso: ${startDate || '-'}\nTiempo en programa: ${daysSafe}\nInterés 90Days: ${interestedIn90Days ? `Sí (${promoCode || 'Pendiente'})` : 'Pendiente'}\nAdmin: ${frontendBase()}/admin`

  return {
    subject,
    text,
    html: `<!DOCTYPE html><html lang="${loc}"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:#FFFFFF;padding:20px 30px;border-bottom:1px solid #E2E8F0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="middle"><img src="${logo}" alt="ELVIA" height="32" style="display:block;height:32px;width:auto;" /></td>
            <td align="right" valign="middle"><span style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#0891B2;font-weight:700;">Customer Success · Recolocados</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${CYAN};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:28px 30px;line-height:1.6;font-size:14px;">
          <h2 style="margin:0 0 12px;color:${NAVY};font-size:19px;">${escapeHtml(subject)}</h2>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="6" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;font-size:13px;color:#0F172A;">
            <tr><td style="font-weight:700;width:165px;">Participante:</td><td>${escapeHtml(cleanName)} (${escapeHtml(participantEmail || '-')})</td></tr>
            <tr><td style="font-weight:700;">Compañía patrocinadora:</td><td>${escapeHtml(cleanOrigin)}</td></tr>
            <tr><td style="font-weight:700;">Ruta profesional:</td><td>${outcomeSafe}</td></tr>
            <tr><td style="font-weight:700;">Nueva organización:</td><td>${escapeHtml(cleanNewCompany)}</td></tr>
            <tr><td style="font-weight:700;">Nuevo rol:</td><td>${escapeHtml(cleanNewRole)}</td></tr>
            <tr><td style="font-weight:700;">Ciudad / Ingreso:</td><td>${escapeHtml(city || '-')} · ${escapeHtml(startDate || '-')}</td></tr>
            <tr><td style="font-weight:700;">Tiempo en ELVIA:</td><td>${escapeHtml(daysSafe)}</td></tr>
            <tr><td style="font-weight:700;">Interés en 90Days:</td><td>${interestedIn90Days ? `Sí (${escapeHtml(promoCode || 'Alumni')})` : 'Por confirmar'}</td></tr>
          </table>
          <div style="text-align:center;margin:24px 0 8px;">
            <a href="${adminUrl}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:12px 26px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">Abrir Recolocados en ELVIA</a>
          </div>
        </td></tr>
      </table>
    </body></html>`,
  }
}

const buildPlacementDiplomaEmail = ({
  participantName,
  companyName,
  completedDate,
  diplomaUrl,
  surveyUrl,
  locale = 'es',
} = {}) => {
  const loc = normalizeLocale(locale)
  const isEn = loc === 'en'
  const cleanName = String(participantName || (isEn ? 'Graduate' : 'Graduado/a')).replace(/[\r\n]+/g, ' ').trim()
  const nameSafe = escapeHtml(cleanName)
  const originSafe = companyName ? escapeHtml(String(companyName).replace(/[\r\n]+/g, ' ').trim()) : ''
  const dateSafe = escapeHtml(completedDate || new Date().toISOString().slice(0, 10))
  const safeDiplomaUrl = escapeHtml(diplomaUrl || `${frontendBase()}/mi-nuevo-empleo`)
  const safeSurveyUrl = escapeHtml(surveyUrl || `${frontendBase()}/mi-nuevo-empleo#encuesta`)
  const logo = escapeHtml(elviaLogoUrl())

  const copy = isEn
    ? {
        subject: `Congratulations, ${cleanName}! Your ELVIA Certificate of Completion`,
        eyebrow: 'CONNECT YOUR PRESENT WITH THE FUTURE YOU WANT',
        heading: `Congratulations on your next chapter, ${nameSafe}`,
        intro: 'Thank you for trusting <strong>ELVIA</strong> to guide your career transition with structure, clarity, and purpose.',
        certEyebrow: 'CERTIFICATE OF COMPLETION',
        certTitle: 'Executive Career Strategy & Transition Program — ELVIA',
        certAwardedTo: 'Awarded to',
        certDateLabel: 'Completion date:',
        certOriginLabel: originSafe ? `Sponsored with support from ${originSafe}` : 'ELVIA Executive Alumni',
        ctaDiploma: 'Download my PDF Certificate',
        surveyPrompt: 'Could you share a 1-minute final satisfaction rating of your experience? Your feedback helps us keep elevating the program.',
        ctaSurvey: 'Answer brief survey',
        footer: `© ${new Date().getFullYear()} ELVIA · Executive Career Transition & Onboarding`,
      }
    : {
        subject: `¡Felicidades, ${cleanName}! Tu Certificado de Culminación ELVIA`,
        eyebrow: 'CONECTA TU PRESENTE CON EL FUTURO QUE QUIERES',
        heading: `¡Felicidades por este gran logro, ${nameSafe}!`,
        intro: 'Gracias por confiar en <strong>ELVIA</strong> para construir tu siguiente paso profesional con método, claridad y propósito.',
        certEyebrow: 'CERTIFICADO DE CULMINACIÓN',
        certTitle: 'Programa Ejecutivo de Estrategia y Transición de Carrera — ELVIA',
        certAwardedTo: 'Otorgado a',
        certDateLabel: 'Fecha de culminación:',
        certOriginLabel: originSafe ? `Con el respaldo de ${originSafe}` : 'Red Alumni Ejecutiva ELVIA',
        ctaDiploma: 'Descargar mi Diploma en PDF',
        surveyPrompt: '¿Nos regalas 1 minuto para responder la encuesta final de satisfacción sobre tu experiencia? Tu opinión nos ayuda a seguir mejorando.',
        ctaSurvey: 'Responder encuesta breve',
        footer: `© ${new Date().getFullYear()} ELVIA · Estrategia y Transición de Carrera`,
      }

  const text = `${copy.heading}\n\n${copy.certTitle}\n${copy.certAwardedTo}: ${cleanName}\n${copy.certDateLabel} ${completedDate || ''}\n\n${copy.ctaDiploma}: ${diplomaUrl || frontendBase() + '/mi-nuevo-empleo'}\n${copy.ctaSurvey}: ${surveyUrl || frontendBase() + '/mi-nuevo-empleo'}`

  return {
    subject: copy.subject,
    text,
    html: `<!DOCTYPE html><html lang="${loc}"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:${NAVY};padding:22px 32px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="middle"><img src="${logo}" alt="ELVIA" height="32" style="display:block;height:32px;width:auto;" /></td>
            <td align="right" valign="middle"><span style="font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:${CYAN};font-weight:700;">${copy.eyebrow}</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${CYAN};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:32px;line-height:1.65;font-size:15px;">
          <h2 style="margin:0 0 10px;color:${NAVY};font-size:22px;line-height:1.3;">${copy.heading}</h2>
          <p style="margin:0 0 22px;color:#334155;">${copy.intro}</p>

          <div style="border:2px solid ${NAVY};border-radius:14px;padding:24px 22px;background:#FAF9F6;text-align:center;margin:0 0 24px;">
            <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#0F766E;font-weight:700;">${copy.certEyebrow}</p>
            <p style="margin:0 0 14px;font-size:15px;font-weight:700;color:${NAVY};">${copy.certTitle}</p>
            <p style="margin:0 0 4px;font-size:12px;color:#64748B;text-transform:uppercase;letter-spacing:0.08em;">${copy.certAwardedTo}</p>
            <p style="margin:0 0 12px;font-size:24px;font-weight:700;color:${NAVY};">${nameSafe}</p>
            <p style="margin:0;font-size:12px;color:#475569;">${copy.certOriginLabel} · ${copy.certDateLabel} ${dateSafe}</p>
          </div>

          <div style="text-align:center;margin:0 0 22px;">
            <a href="${safeDiplomaUrl}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:13px 30px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">${copy.ctaDiploma}</a>
          </div>

          <div style="background:#F4F8FB;border:1px solid #CBD5E1;border-radius:10px;padding:16px;text-align:center;">
            <p style="margin:0 0 10px;font-size:13px;color:#334155;">${copy.surveyPrompt}</p>
            <a href="${safeSurveyUrl}" style="color:#0F766E;font-weight:700;font-size:13px;text-decoration:underline;">${copy.ctaSurvey}</a>
          </div>

          <hr style="border:none;border-top:1px solid #E2E8F0;margin:26px 0 14px;" />
          <p style="margin:0;font-size:11px;color:#94A3B8;text-align:center;">${copy.footer}</p>
        </td></tr>
      </table>
    </body></html>`,
  }
}

module.exports = {
  sendInvitacionEmail,
  sendHRWelcomeEmail,
  buildHRWelcomeEmail,
  buildMfaCodeEmail,
  sendMfaCodeEmail,
  sendCandidatoInviteEmail,
  sendBienvenidaActivacionEmail,
  buildInternalStaffInviteEmail,
  buildManagedLicenseEmail,
  buildSupportTicketEmail,
  buildSupportReplyEmail,
  buildHrReferralRewardEmail,
  buildMarketingCampaignEmail,
  buildPlacementHrEmail,
  buildPlacementInternalEmail,
  buildPlacementDiplomaEmail,
};
