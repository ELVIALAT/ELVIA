// Emails transaccionales: CV adjunto y OTP de operaciones sensibles.
const { resend, FROM_EMAIL, escapeHtml } = require('./client');

const normalizeLocale = (locale) => (String(locale || '').trim().toLowerCase().startsWith('en') ? 'en' : 'es');

const buildCVEmail = ({ subject, locale = 'es' } = {}) => {
  const isEn = normalizeLocale(locale) === 'en';
  const finalSubject = subject || (isEn ? 'Your Optimized Resume' : 'Tu CV Optimizado');
  const html = isEn
    ? `<p>Please find your optimized resume attached.</p><p>Best of luck with your job search!</p>`
    : `<p>Adjunto encontrarás tu CV optimizado.</p><p>¡Mucho éxito en tu búsqueda laboral!</p>`;
  return { subject: finalSubject, html };
};

/**
 * Envía email con CV como adjunto
 * @param {string} to — Email del destinatario
 * @param {Buffer} attachment — Buffer del archivo (PDF o Word)
 * @param {string} filename — Nombre del archivo
 * @param {object} [opts] — Opciones ({ subject, locale })
 */
const sendCVEmail = async (to, attachment, filename, opts = {}) => {
  if (!process.env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY no configurada');
  }

  const built = buildCVEmail(opts);

  return resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: built.subject,
    html: built.html,
    attachments: [
      {
        filename,
        content: attachment,
      },
    ],
  });
};

const buildOTPEmail = ({ otp, targetUserEmail, locale = 'es' } = {}) => {
  const isEn = normalizeLocale(locale) === 'en';
  const otpSafe = escapeHtml(otp);
  const targetSafe = escapeHtml(targetUserEmail);
  const year = new Date().getFullYear();

  if (isEn) {
    return {
      subject: '🔐 OTP code to confirm user deletion',
      html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1e3a8a;">Sensitive Operation Confirmation</h2>

        <p>A request was made to delete the user account: <strong>${targetSafe}</strong></p>

        <p style="color: #666; font-size: 14px;">For security reasons, confirmation with an OTP code is required.</p>

        <div style="background: #f0f9ff; border-left: 4px solid #3b82f6; padding: 16px; margin: 20px 0;">
          <p style="margin: 0; font-size: 12px; color: #666; text-transform: uppercase;">Your OTP code is:</p>
          <p style="margin: 10px 0; font-size: 32px; font-weight: bold; color: #1e3a8a; letter-spacing: 2px;">${otpSafe}</p>
          <p style="margin: 0; font-size: 12px; color: #999;">Valid for 10 minutes</p>
        </div>

        <p style="color: #dc2626; font-size: 12px; margin: 20px 0;">
          ⚠️ <strong>IMPORTANT:</strong> Never share this code. If you did not request this operation, ignore this email.
        </p>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="font-size: 12px; color: #999;">
          © ${year} ELVIA — Management System
        </p>
      </div>
    `,
    };
  }

  return {
    subject: '🔐 Código OTP para confirmar borrado de usuario',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1e3a8a;">Confirmación de Operación Sensible</h2>

        <p>Se solicita borrar la cuenta de usuario: <strong>${targetSafe}</strong></p>

        <p style="color: #666; font-size: 14px;">Por razones de seguridad, requiere confirmación con código OTP.</p>

        <div style="background: #f0f9ff; border-left: 4px solid #3b82f6; padding: 16px; margin: 20px 0;">
          <p style="margin: 0; font-size: 12px; color: #666; text-transform: uppercase;">Tu código OTP es:</p>
          <p style="margin: 10px 0; font-size: 32px; font-weight: bold; color: #1e3a8a; letter-spacing: 2px;">${otpSafe}</p>
          <p style="margin: 0; font-size: 12px; color: #999;">Válido por 10 minutos</p>
        </div>

        <p style="color: #dc2626; font-size: 12px; margin: 20px 0;">
          ⚠️ <strong>IMPORTANTE:</strong> Nunca compartas este código. Si no solicitaste esta operación, ignora este email.
        </p>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="font-size: 12px; color: #999;">
          © ${year} ELVIA — Sistema de Gestión
        </p>
      </div>
    `,
  };
};

/**
 * Envía código OTP para operaciones sensibles (ej: borrado de usuario)
 * @param {string} to — Email del admin
 * @param {string} otp — Código OTP de 6 dígitos
 * @param {string} targetUserEmail — Email del usuario que será borrado (para referencia)
 * @param {object} [opts] — Opciones ({ locale })
 */
const sendOTPEmail = async (to, otp, targetUserEmail, { locale = 'es' } = {}) => {
  if (!process.env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY no configurada');
  }

  const built = buildOTPEmail({ otp, targetUserEmail, locale });

  return resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: built.subject,
    html: built.html,
  });
};

/**
 * Construye el correo corporativo bilingüe de alerta de consumo mensual de IA (70% / 90% / 100%).
 * Pura y determinista: escapa todo valor dinámico y limpia saltos de línea en `subject`.
 */
const buildAiBudgetAlertEmail = ({
  scopeLabel,
  mtdSpendUsd = 0,
  monthlyBudgetUsd = 0,
  utilizationPct = 0,
  threshold = 70,
  periodMonth = '',
  locale = 'es',
} = {}) => {
  const isEn = normalizeLocale(locale) === 'en';
  const cleanLine = (v) => String(v ?? '').replace(/[\r\n]+/g, ' ').trim();

  const scopePlain = cleanLine(scopeLabel) || (isEn ? 'ELVIA Global Platform' : 'Plataforma Global ELVIA');
  const periodPlain = cleanLine(periodMonth) || new Date().toISOString().slice(0, 7);
  const scopeSafe = escapeHtml(scopePlain);
  const periodSafe = escapeHtml(periodPlain);

  const mtdFmt = Number(mtdSpendUsd || 0).toFixed(2);
  const budgetFmt = Number(monthlyBudgetUsd || 0).toFixed(2);
  const pctFmt = Number(utilizationPct || 0).toFixed(1);
  const thresholdNum = Number(threshold || 70);

  const badgeColor = thresholdNum >= 100 ? '#DC2626' : thresholdNum >= 90 ? '#D97706' : '#0284C7';
  const controlUrl = `${(process.env.FRONTEND_URL || 'https://www.elvia.lat').replace(/\/+$/, '')}/admin`;
  const controlUrlSafe = escapeHtml(controlUrl);
  const year = new Date().getFullYear();

  if (isEn) {
    const rawSubject = `[ELVIA FinOps] AI budget alert (${thresholdNum}%) · ${scopePlain} (${periodPlain})`;
    const subject = cleanLine(rawSubject);
    const text = [
      `ELVIA — AI Cost Budget Alert (${thresholdNum}%)`,
      `Scope: ${scopePlain}`,
      `Period: ${periodPlain}`,
      `MTD Spend: $${mtdFmt} USD / $${budgetFmt} USD (${pctFmt}%)`,
      `Review usage and adjust your monthly thresholds in the ELVIA Control Center: ${controlUrl}`,
    ].join('\n');

    const html = `
      <div style="background: #F5F8FC; padding: 28px 12px; font-family: Arial, Helvetica, sans-serif; color: #1E293B;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background: #FFFFFF; border-radius: 14px; overflow: hidden; border: 1px solid #E2E8F0;">
          <tr>
            <td style="padding: 22px 28px; background: #0B1F36; color: #FFFFFF;">
              <p style="margin: 0 0 4px; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #38BDF8; font-weight: bold;">ELVIA · FinOps &amp; AI Governance</p>
              <h1 style="margin: 0; font-size: 20px; line-height: 1.3; color: #FFFFFF;">Monthly AI Budget Alert · ${escapeHtml(thresholdNum)}%</h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 28px;">
              <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6; color: #334155;">
                The monthly AI spend for <strong>${scopeSafe}</strong> during period <strong>${periodSafe}</strong> has reached the <strong>${escapeHtml(thresholdNum)}%</strong> alert threshold.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background: #F8FAFC; border-left: 4px solid ${badgeColor}; border-radius: 8px; margin: 18px 0;">
                <tr>
                  <td style="padding: 16px 20px;">
                    <p style="margin: 0 0 6px; font-size: 12px; text-transform: uppercase; color: #64748B;">Month-to-date AI spend</p>
                    <p style="margin: 0 0 6px; font-size: 24px; font-weight: bold; color: #0B1F36;">$${escapeHtml(mtdFmt)} USD <span style="font-size: 14px; font-weight: normal; color: #64748B;">of $${escapeHtml(budgetFmt)} USD</span></p>
                    <p style="margin: 0; font-size: 13px; font-weight: bold; color: ${badgeColor};">Utilization: ${escapeHtml(pctFmt)}%</p>
                  </td>
                </tr>
              </table>
              <p style="margin: 0 0 22px; font-size: 14px; line-height: 1.6; color: #475569;">
                Review the breakdown by tenant, model, TTS voice, and task from your ELVIA Control Center to adjust budgets if needed.
              </p>
              <div style="text-align: center; margin: 24px 0 8px;">
                <a href="${controlUrlSafe}" style="display: inline-block; background: #0B1F36; color: #FFFFFF; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px;">Open ELVIA Control Center</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding: 16px 28px; background: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #94A3B8;">© ${year} ELVIA · Automated FinOps Notification</p>
            </td>
          </tr>
        </table>
      </div>
    `;

    return { subject, text, html };
  }

  const rawSubject = `[ELVIA FinOps] Alerta de presupuesto IA (${thresholdNum}%) · ${scopePlain} (${periodPlain})`;
  const subject = cleanLine(rawSubject);
  const text = [
    `ELVIA — Alerta de Presupuesto Mensual de IA (${thresholdNum}%)`,
    `Alcance: ${scopePlain}`,
    `Periodo: ${periodPlain}`,
    `Consumo acumulado (MTD): $${mtdFmt} USD / $${budgetFmt} USD (${pctFmt}%)`,
    `Revisa el desglose y ajusta tus umbrales desde el Centro de Control de ELVIA: ${controlUrl}`,
  ].join('\n');

  const html = `
    <div style="background: #F5F8FC; padding: 28px 12px; font-family: Arial, Helvetica, sans-serif; color: #1E293B;">
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background: #FFFFFF; border-radius: 14px; overflow: hidden; border: 1px solid #E2E8F0;">
        <tr>
          <td style="padding: 22px 28px; background: #0B1F36; color: #FFFFFF;">
            <p style="margin: 0 0 4px; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #38BDF8; font-weight: bold;">ELVIA · FinOps y Gobernanza IA</p>
            <h1 style="margin: 0; font-size: 20px; line-height: 1.3; color: #FFFFFF;">Alerta de Presupuesto Mensual IA · ${escapeHtml(thresholdNum)}%</h1>
          </td>
        </tr>
        <tr>
          <td style="padding: 28px;">
            <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6; color: #334155;">
              El consumo mensual acumulado de IA para <strong>${scopeSafe}</strong> en el periodo <strong>${periodSafe}</strong> alcanzó el umbral de alerta del <strong>${escapeHtml(thresholdNum)}%</strong>.
            </p>
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background: #F8FAFC; border-left: 4px solid ${badgeColor}; border-radius: 8px; margin: 18px 0;">
              <tr>
                <td style="padding: 16px 20px;">
                  <p style="margin: 0 0 6px; font-size: 12px; text-transform: uppercase; color: #64748B;">Consumo acumulado del mes (MTD)</p>
                  <p style="margin: 0 0 6px; font-size: 24px; font-weight: bold; color: #0B1F36;">$${escapeHtml(mtdFmt)} USD <span style="font-size: 14px; font-weight: normal; color: #64748B;">de $${escapeHtml(budgetFmt)} USD</span></p>
                  <p style="margin: 0; font-size: 13px; font-weight: bold; color: ${badgeColor};">Utilización: ${escapeHtml(pctFmt)}%</p>
                </td>
              </tr>
            </table>
            <p style="margin: 0 0 22px; font-size: 14px; line-height: 1.6; color: #475569;">
              Revisa el desglose por cliente, modelo, voz TTS y tarea en tu Centro de Control de ELVIA para tomar acción oportuna o ajustar tus presupuestos.
            </p>
            <div style="text-align: center; margin: 24px 0 8px;">
              <a href="${controlUrlSafe}" style="display: inline-block; background: #0B1F36; color: #FFFFFF; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px;">Abrir Centro de Control ELVIA</a>
            </div>
          </td>
        </tr>
        <tr>
          <td style="padding: 16px 28px; background: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center;">
            <p style="margin: 0; font-size: 12px; color: #94A3B8;">© ${year} ELVIA · Notificación automática de FinOps</p>
          </td>
        </tr>
      </table>
    </div>
  `;

  return { subject, text, html };
};

module.exports = { sendCVEmail, sendOTPEmail, buildCVEmail, buildOTPEmail, buildAiBudgetAlertEmail };
