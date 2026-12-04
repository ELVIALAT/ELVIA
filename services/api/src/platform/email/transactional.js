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
 * @param {string|object} subject — Asunto del email (o opciones { subject, locale })
 * @param {object} [opts] — Opciones adicionales ({ locale })
 */
const sendCVEmail = async (to, attachment, filename, subject, opts = {}) => {
  if (!process.env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY no configurada');
  }

  let resolvedSubject = subject;
  let resolvedLocale = opts?.locale;
  if (subject && typeof subject === 'object') {
    resolvedLocale = subject.locale;
    resolvedSubject = subject.subject;
  }

  const built = buildCVEmail({ subject: resolvedSubject, locale: resolvedLocale });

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

module.exports = { sendCVEmail, sendOTPEmail, buildCVEmail, buildOTPEmail };
