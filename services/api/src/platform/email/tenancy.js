// Emails B2B / tenancy: invitación, bienvenida HR, activación de candidato y post-activación.
const { resend, FROM_EMAIL, escapeHtml } = require('./client');

const sendInvitacionEmail = async (to, nombre, companyName, inviteUrl) => {
  if (!process.env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY no configurada');
  }

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('es-MX', {
    day: '2-digit', month: 'long', year: 'numeric',
  });
  const nombreSafe = escapeHtml(nombre || '');
  const companySafe = escapeHtml(companyName);

  return resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: `Invitación: Únete a ${companySafe} en ELVIA`,
    html: `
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
    `,
  });
};

// ── Bienvenida HR (wizard de Super Admin) ────────────────────────────────────
const NAVY = '#0B1F36'
const CYAN = '#14B8C4'
const EMERALD = '#059669'
const HEX_RE = /^#[0-9a-fA-F]{6}$/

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

const saludoPorHora = (date, timeZone = 'America/Mexico_City') => {
  let h = 12
  try {
    h = Number(new Intl.DateTimeFormat('es-MX', { hour: 'numeric', hour12: false, timeZone }).format(date))
  } catch { /* noop */ }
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
  requireMfa = false, now = new Date(),
} = {}) => {
  const isUni = sector === 'university'
  const nombreSafe = escapeHtml((hrNombre || '').trim())
  const companySafe = escapeHtml(companyName || '')
  const urlSafe = escapeHtml(hrUrl || '')
  const setupSafe = escapeHtml(setupLink || hrUrl || '')
  const toSafe = escapeHtml(to || '')
  const programSafe = programName ? escapeHtml(programName) : ''
  const planSafe = plan ? escapeHtml(String(plan).charAt(0).toUpperCase() + String(plan).slice(1)) : ''
  const brand = HEX_RE.test(primaryColor || '') ? primaryColor : CYAN
  const companyLogo = companyLogoUrl ? safeHttpsUrl(companyLogoUrl) : null
  const saludo = saludoPorHora(now)

  const audiencia = isUni
    ? 'a tus estudiantes y egresados en su inserción y desarrollo profesional'
    : 'a las personas de tu organización en su transición profesional'
  const rolLabel = isUni ? 'gestor/a del programa' : 'administrador/a de RRHH'

  const pasos = [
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

  const subject = `Bienvenido/a a ELVIA, ${companyName || 'tu organización'} · Activa tu portal`

  const html = `
  <div style="background: #F5F8FC; padding: 32px 12px; font-family: Arial, Helvetica, sans-serif; color: #1e293b;">
    <div style="display:none; max-height:0; overflow:hidden;">Gracias por confiar en ELVIA. Activa tu portal de ${companySafe} en 1 minuto.</div>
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
          <p style="margin: 0 0 6px; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: ${CYAN}; font-weight: bold;">Portal de Clientes${programSafe ? ` · ${programSafe}` : ''}</p>
          <h1 style="margin: 0 0 16px; font-size: 24px; line-height: 1.3; color: ${NAVY};">${saludo}${nombreSafe ? `, ${nombreSafe}` : ''}. ¡Bienvenido/a a ELVIA!</h1>
          <p style="margin: 0 0 14px; font-size: 15px; line-height: 1.6; color: #334155;">
            Gracias por confiar en nosotros. Es un gusto que <strong>${companySafe}</strong> se sume a ELVIA para acompañar ${audiencia}, combinando IA disponible 24/7 con mentoría experta humana.
          </p>
          <p style="margin: 0 0 8px; font-size: 15px; line-height: 1.6; color: #334155;">
            Ya creamos tu cuenta como <strong>${rolLabel}</strong>. Solo falta un paso para activarla:
          </p>
        </td>
      </tr>

      <tr>
        <td align="center" style="padding: 20px 32px 28px;">
          <table role="presentation" cellpadding="0" cellspacing="0">
            <tr>
              <td align="center" style="border-radius: 10px; background: ${NAVY};">
                <a href="${setupSafe}" style="display: inline-block; padding: 15px 36px; font-size: 16px; font-weight: bold; color: #ffffff; text-decoration: none; border-radius: 10px;">Activar mi portal y crear contraseña</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <tr>
        <td style="padding: 0 32px 8px;">
          <p style="margin: 0 0 14px; font-size: 13px; font-weight: bold; letter-spacing: .06em; text-transform: uppercase; color: #64748b;">Tus primeros pasos</p>
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">${pasosHtml}
          </table>
        </td>
      </tr>

      <tr>
        <td style="padding: 8px 32px 28px;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background: #F5F8FC; border-radius: 12px; border: 1px solid #e2e8f0;">
            <tr>
              <td style="padding: 18px 20px;">
                <p style="margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8;">Tu portal (una vez activado)</p>
                <p style="margin: 0 0 12px; font-size: 14px;"><a href="${urlSafe}" style="color: ${NAVY}; font-weight: bold; word-break: break-all;">${urlSafe}</a></p>
                <p style="margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8;">Usuario de acceso</p>
                <p style="margin: 0${planSafe ? ' 0 12px' : ''}; font-size: 14px; font-weight: bold; color: #0f172a;">${toSafe}</p>
                ${planSafe ? `<p style="margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8;">Licencia</p>
                <p style="margin: 0; font-size: 14px; font-weight: bold; color: ${EMERALD};">${planSafe}</p>` : ''}
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <tr>
        <td style="padding: 0 32px 32px;">
          <p style="margin: 0 0 6px; font-size: 13px; color: #64748b;">🔒 Privacidad por diseño: los datos de tus participantes están aislados por organización y protegidos con cifrado y controles de acceso.</p>
          <p style="margin: 0; font-size: 13px; color: #64748b;">¿Dudas o necesitas ayuda con el arranque? Escríbenos a <a href="mailto:soporte@elvia.lat" style="color: ${CYAN};">soporte@elvia.lat</a> — con gusto te acompañamos.</p>
        </td>
      </tr>

      <tr>
        <td style="padding: 18px 32px; background: ${NAVY};">
          <p style="margin: 0; font-size: 11px; line-height: 1.6; color: #cbd5e1; text-align: center;">
            © ${now.getFullYear()} ELVIA · Outplacement inteligente y transición laboral<br />
            Si no esperabas este correo, puedes ignorarlo: el enlace expirará automáticamente.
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
const buildMfaCodeEmail = (to, { nombre, companyName, code, expiresMin = 10, now = new Date() } = {}) => {
  const nombreSafe = escapeHtml((nombre || '').trim())
  const companySafe = escapeHtml(companyName || '')
  const codeSafe = escapeHtml(String(code || '').replace(/\D/g, '').slice(0, 6))
  const spaced = codeSafe.split('').join('&nbsp;')

  const subject = `${codeSafe} es tu código de verificación de ELVIA`
  const html = `
  <div style="background: #F5F8FC; padding: 32px 12px; font-family: Arial, Helvetica, sans-serif; color: #1e293b;">
    <div style="display:none; max-height:0; overflow:hidden;">Tu código de verificación de ELVIA vence en ${expiresMin} minutos.</div>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0;">
      <tr><td style="padding: 24px 32px; background: #ffffff; border-bottom: 1px solid #eef2f7;"><img src="${escapeHtml(elviaLogoUrl())}" alt="ELVIA" style="height: 36px; width: auto; display: block;" /></td></tr>
      <tr><td style="height: 4px; background: ${CYAN}; line-height: 4px; font-size: 0;">&nbsp;</td></tr>
      <tr>
        <td style="padding: 32px 32px 8px;">
          <h1 style="margin: 0 0 12px; font-size: 22px; line-height: 1.3; color: ${NAVY};">Verifica que eres tú${nombreSafe ? `, ${nombreSafe}` : ''}</h1>
          <p style="margin: 0; font-size: 15px; line-height: 1.6; color: #334155;">
            Usa este código para entrar al portal${companySafe ? ` de <strong>${companySafe}</strong>` : ''} en ELVIA:
          </p>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding: 20px 32px;">
          <div style="display: inline-block; padding: 16px 28px; background: #F5F8FC; border: 1px solid #cbd5e1; border-radius: 12px; font-family: 'Courier New', monospace; font-size: 34px; font-weight: bold; letter-spacing: 6px; color: ${NAVY};">${spaced}</div>
          <p style="margin: 14px 0 0; font-size: 13px; color: #64748b;">Vence en <strong>${expiresMin} minutos</strong> y solo se puede usar una vez.</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 4px 32px 28px;">
          <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #64748b;">
            🔒 Si no fuiste tú, ignora este correo y no compartas el código con nadie: el equipo de ELVIA nunca te lo pedirá. Escríbenos a <a href="mailto:soporte@elvia.lat" style="color: ${CYAN};">soporte@elvia.lat</a> si crees que alguien intenta entrar a tu cuenta.
          </p>
        </td>
      </tr>
      <tr><td style="padding: 16px 32px; background: ${NAVY};"><p style="margin: 0; font-size: 11px; color: #cbd5e1; text-align: center;">© ${now.getFullYear()} ELVIA · Outplacement inteligente y transición laboral</p></td></tr>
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
const sendCandidatoInviteEmail = async (to, { nombre, apellido, companyName, primaryColor, activarUrl, hrUrl }) => {
  if (!resend) {
    console.warn('[Resend] sendCandidatoInviteEmail — email deshabilitado (sin API key)')
    return
  }
  const nombreSafe   = escapeHtml((nombre || '').trim())
  const companySafe  = escapeHtml(companyName)
  const color        = escapeHtml(primaryColor || '#14B8A6')
  const activarSafe  = escapeHtml(activarUrl)
  const hrSafe       = escapeHtml(hrUrl || '')

  return resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: `Activa tu acceso al programa ${companySafe} en ELVIA`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; line-height: 1.6; color: #1e293b;">

        <div style="text-align: center; padding: 32px 0 16px;">
          <img src="${escapeHtml(elviaLogoUrl())}" alt="ELVIA" style="height: 36px; width: auto;" />
        </div>

        <div style="background: ${color}; height: 4px; border-radius: 2px; margin-bottom: 32px;"></div>

        <h2 style="color: #0f172a; margin: 0 0 8px;">
          Hola${nombreSafe ? ` ${nombreSafe}` : ''}${apellido ? ` ${escapeHtml(apellido)}` : ''} 👋
        </h2>
        <p style="color: #475569; margin: 0 0 24px;">
          <strong>${companySafe}</strong> te ha dado acceso a <strong>ELVIA</strong>,
          tu plataforma personal de acompañamiento en transición profesional.
        </p>

        <p style="color: #475569; margin: 0 0 8px;">
          Para empezar, activa tu cuenta creando una contraseña. El enlace es de un solo uso y válido por <strong>1 hora</strong>.
        </p>

        <div style="text-align: center; margin: 32px 0;">
          <a href="${activarSafe}"
             style="display: inline-block; background: ${color}; color: #ffffff; padding: 14px 40px;
                    border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 16px;">
            Activar mi cuenta
          </a>
        </div>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin: 24px 0;">
          <p style="margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8;">
            ¿Ya activaste tu cuenta? Inicia sesión aquí:
          </p>
          <a href="${hrSafe}" style="color: ${color}; font-weight: bold; word-break: break-all;">${hrSafe}</a>
        </div>

        <p style="font-size: 13px; color: #64748b;">
          Si no esperabas este email o tienes dudas, contáctanos en
          <a href="mailto:soporte@elvia.lat" style="color: ${color};">soporte@elvia.lat</a>.
        </p>

        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0 16px;" />
        <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">
          © ${new Date().getFullYear()} ELVIA · Plataforma de Outplacement y Empleabilidad
        </p>
      </div>
    `,
  })
}

/**
 * Email de bienvenida tras activación exitosa de cuenta B2B.
 * Incluye fecha de activación, fecha de caducidad y CTA a Autoconocimiento.
 */
const sendBienvenidaActivacionEmail = async (to, { nombre, apellido, companyName, primaryColor, loginUrl, activatedAt, licenseExpiresAt }) => {
  if (!resend) {
    console.warn('[Resend] sendBienvenidaActivacionEmail — email deshabilitado (sin API key)')
    return
  }
  const nombreSafe   = escapeHtml((nombre || '').trim())
  const apellidoSafe = escapeHtml((apellido || '').trim())
  const companySafe  = escapeHtml(companyName)
  const color        = escapeHtml(primaryColor || '#14B8A6')
  const loginSafe    = escapeHtml(loginUrl)

  const fmtDate = (d) => new Date(d).toLocaleDateString('es', { day: '2-digit', month: 'long', year: 'numeric' })
  const activacionStr  = fmtDate(activatedAt)
  const caducidadStr   = fmtDate(licenseExpiresAt)

  return resend.emails.send({
    from: FROM_EMAIL,
    to,
    reply_to: 'soporte@elvia.lat',
    subject: `¡Bienvenido/a a ELVIA, ${nombreSafe || 'participante'}! Tu acceso está listo 🎉`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; line-height: 1.6; color: #1e293b;">

        <div style="text-align: center; padding: 32px 0 16px;">
          <img src="${escapeHtml(elviaLogoUrl())}" alt="ELVIA" style="height: 36px; width: auto;" />
        </div>

        <div style="background: ${color}; height: 4px; border-radius: 2px; margin-bottom: 32px;"></div>

        <h2 style="color: #0f172a; margin: 0 0 6px;">
          ¡Bienvenido/a${nombreSafe ? `, ${nombreSafe}${apellidoSafe ? ` ${apellidoSafe}` : ''}` : ''}! 🎉
        </h2>
        <p style="color: #475569; margin: 0 0 24px;">
          Tu cuenta en <strong>${companySafe}</strong> a través de <strong>ELVIA</strong> está activa y lista para usar.
        </p>

        <!-- Datos de licencia -->
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 0 0 28px;">
          <p style="margin: 0 0 12px; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: .05em; color: #64748b;">
            Información de tu acceso
          </p>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; font-size: 14px; color: #64748b; width: 50%;">Fecha de activación</td>
              <td style="padding: 8px 0; font-size: 14px; font-weight: bold; color: #0f172a;">${activacionStr}</td>
            </tr>
            <tr style="border-top: 1px solid #e2e8f0;">
              <td style="padding: 8px 0; font-size: 14px; color: #64748b;">Fecha de caducidad</td>
              <td style="padding: 8px 0; font-size: 14px; font-weight: bold; color: ${color};">${caducidadStr}</td>
            </tr>
          </table>
        </div>

        <!-- Primer paso recomendado -->
        <div style="background: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 0 8px 8px 0; padding: 16px 20px; margin: 0 0 28px;">
          <p style="margin: 0 0 6px; font-weight: bold; color: #92400e;">⭐ Por dónde empezar</p>
          <p style="margin: 0; font-size: 14px; color: #78350f;">
            Para activar <strong>todas las funcionalidades</strong> de la plataforma, incluyendo el Gerente de Búsqueda y el análisis de compatibilidad con vacantes, es indispensable que primero completes la sección de <strong>Autoconocimiento</strong>. Es el primer paso de tu Proyecto Laboral.
          </p>
        </div>

        <div style="text-align: center; margin: 32px 0;">
          <a href="${loginSafe}"
             style="display: inline-block; background: ${color}; color: #ffffff; padding: 14px 40px;
                    border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 16px;">
            Ir a la plataforma
          </a>
        </div>

        <p style="font-size: 13px; color: #64748b; text-align: center;">
          ¿Tienes dudas? Escríbenos a
          <a href="mailto:soporte@elvia.lat" style="color: ${color};">soporte@elvia.lat</a>
        </p>

        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0 16px;" />
        <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">
          © ${new Date().getFullYear()} ELVIA · Plataforma de Outplacement y Empleabilidad
        </p>
      </div>
    `,
  })
}

const buildInternalStaffInviteEmail = ({ nombre, roleLabel, actionUrl, adminUrl } = {}) => {
  const nombreSafe = escapeHtml((nombre || '').trim())
  const roleSafe = escapeHtml(roleLabel || 'Equipo ELVIA')
  const actionSafe = escapeHtml(actionUrl || '')
  const adminSafe = escapeHtml(adminUrl || '')
  const logo = escapeHtml(elviaLogoUrl())

  return {
    subject: 'Tu acceso corporativo al equipo de ELVIA',
    html: `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:#FFFFFF;padding:24px 32px;border-bottom:1px solid #E2E8F0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="middle"><img src="${logo}" alt="ELVIA" height="36" style="display:block;height:36px;width:auto;" /></td>
            <td align="right" valign="middle"><span style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#0891B2;font-weight:700;">Equipo Interno · Acceso</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${CYAN};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:32px;line-height:1.65;font-size:15px;">
          <h2 style="margin:0 0 12px;color:${NAVY};font-size:20px;">Hola${nombreSafe ? `, ${nombreSafe}` : ''}</h2>
          <p style="margin:0 0 16px;">Te damos la bienvenida al equipo interno de <strong>ELVIA</strong> con el perfil <strong>${roleSafe}</strong>.</p>
          <p style="margin:0 0 24px;">Para activar tu cuenta corporativa de forma segura, define tu contraseña personal desde el siguiente botón:</p>
          <div style="text-align:center;margin:28px 0;">
            <a href="${actionSafe}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:14px 32px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;">Configurar mi contraseña</a>
          </div>
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:14px 16px;font-size:13px;color:#475569;">
            Una vez configurada tu contraseña, podrás ingresar siempre desde:<br />
            <a href="${adminSafe}" style="color:#0284C7;font-weight:600;text-decoration:none;">${adminSafe}</a>
          </div>
          <hr style="border:none;border-top:1px solid #E2E8F0;margin:28px 0 16px;" />
          <p style="margin:0;font-size:11px;color:#94A3B8;text-align:center;">© ${new Date().getFullYear()} ELVIA · Plataforma de Transición Laboral y Empleabilidad</p>
        </td></tr>
      </table>
    </body></html>`,
  }
}

const buildManagedLicenseEmail = ({ companyName, companyLogoUrl, primaryColor, nombre, activationDays = 10, reminderDays = null, activateUrl } = {}) => {
  const companyPlain = (companyName || 'Tu organización').replace(/[\r\n]+/g, ' ').trim()
  const companySafe = escapeHtml(companyPlain)
  const nombreSafe = escapeHtml((nombre || '').trim())
  const urlSafe = escapeHtml(activateUrl || '')
  const elviaLogo = escapeHtml(elviaLogoUrl())
  const clientLogo = companyLogoUrl ? safeHttpsUrl(companyLogoUrl) : null
  const brandBar = HEX_RE.test(primaryColor || '') ? primaryColor : CYAN

  const isReminder = reminderDays !== null && reminderDays !== undefined
  const subject = isReminder
    ? `Recordatorio: activa tu licencia de acompañamiento en ELVIA (${companyPlain})`
    : `${companyPlain} y ELVIA · Activa tu programa de transición profesional`

  const urgencyPlain = !isReminder
    ? `Tienes ${Number(activationDays) || 10} días calendario para activar tu licencia.`
    : reminderDays === 0
      ? 'Hoy vence tu invitación.'
      : `Quedan ${Number(reminderDays)} días calendario para activar tu licencia.`

  const urgencyText = !isReminder
    ? `Cuentas con <strong>${Number(activationDays) || 10} días calendario</strong> para activar tu acceso sin costo para ti.`
    : reminderDays === 0
      ? '<strong>Hoy es el último día</strong> para activar tu invitación personalizada.'
      : `Te quedan <strong>${Number(reminderDays)} días calendario</strong> para activar tu acceso.`

  return {
    subject,
    text: `${companyPlain} te invita a ELVIA. ${urgencyPlain}\n\nCompleta tu alta desde este enlace personal:\n${activateUrl}`,
    html: `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:#FFFFFF;padding:24px 32px;border-bottom:1px solid #EEF2F7;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td align="left" valign="middle"><img src="${elviaLogo}" alt="ELVIA" height="36" style="display:block;height:36px;width:auto;" /></td>
            ${clientLogo ? `<td align="right" valign="middle"><img src="${escapeHtml(clientLogo)}" alt="${companySafe}" style="display:block;max-height:36px;max-width:150px;width:auto;height:auto;" /></td>` : ''}
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${brandBar};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:32px;line-height:1.65;font-size:15px;">
          <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#0891B2;font-weight:700;">Programa corporativo · ${companySafe}</p>
          <h2 style="margin:0 0 12px;color:${NAVY};font-size:21px;">Hola${nombreSafe ? `, ${nombreSafe}` : ''}</h2>
          <p style="margin:0 0 14px;"><strong>${companySafe}</strong> puso a tu disposición el programa integral de acompañamiento profesional en <strong>ELVIA</strong> (Autoconocimiento, CV Ejecutivo Harvard, LinkedIn® Pro, Simulador de Entrevistas y Gerente de Búsqueda).</p>
          <p style="margin:0 0 24px;">${urgencyText} Tu espacio es 100% confidencial.</p>
          <div style="text-align:center;margin:28px 0;">
            <a href="${urlSafe}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:14px 34px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;">Activar mi cuenta en ELVIA</a>
          </div>
          <p style="margin:0;font-size:12px;color:#64748B;text-align:center;">¿Dudas con tu acceso? Escríbenos a <a href="mailto:soporte@elvia.lat" style="color:#0284C7;">soporte@elvia.lat</a></p>
          <hr style="border:none;border-top:1px solid #E2E8F0;margin:26px 0 14px;" />
          <p style="margin:0;font-size:11px;color:#94A3B8;text-align:center;">© ${new Date().getFullYear()} ELVIA · Confidencialidad y acompañamiento ejecutivo</p>
        </td></tr>
      </table>
    </body></html>`,
  }
}

const buildSupportTicketEmail = ({ ticketId, companyName, subject: ticketBody, portalUrl } = {}) => {
  const folioSafe = escapeHtml(String(ticketId || '').slice(0, 8))
  const fullIdSafe = escapeHtml(String(ticketId || ''))
  const companySafe = escapeHtml(companyName || 'Cliente B2B')
  const bodySafe = escapeHtml(ticketBody || '')
  const urlSafe = escapeHtml(portalUrl || `${frontendBase()}/admin`)
  const logo = escapeHtml(elviaLogoUrl())

  return {
    subject: `ELVIA Soporte B2B · Folio ${folioSafe} (${companyName || 'Programa'})`,
    text: `Consulta ${ticketId}\nEmpresa: ${companyName || 'Cliente B2B'}\n\n${ticketBody}\n\nAtiende esta solicitud en el panel de ELVIA: ${portalUrl || frontendBase() + '/admin'}`,
    html: `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1E293B;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <tr><td style="background:#FFFFFF;padding:22px 32px;border-bottom:1px solid #E2E8F0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="middle"><img src="${logo}" alt="ELVIA" height="32" style="display:block;height:32px;width:auto;" /></td>
            <td align="right" valign="middle"><span style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#0891B2;font-weight:700;">Soporte B2B · Folio ${folioSafe}</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:${CYAN};line-height:4px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:28px 32px;line-height:1.6;font-size:14px;">
          <p style="margin:0 0 12px;">Se registró una nueva consulta desde el portal de RR. HH. de <strong>${companySafe}</strong>:</p>
          <div style="background:#F8FAFC;border-left:4px solid ${CYAN};padding:14px 16px;border-radius:8px;margin:16px 0;white-space:pre-wrap;color:#0F172A;">${bodySafe}</div>
          <p style="margin:0 0 22px;font-size:12px;color:#64748B;">ID completo: <code>${fullIdSafe}</code></p>
          <div style="text-align:center;margin:24px 0;">
            <a href="${urlSafe}" style="display:inline-block;background:${NAVY};color:#FFFFFF;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">Abrir Soporte B2B en ELVIA</a>
          </div>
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
};
