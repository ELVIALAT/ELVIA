const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { Resend } = require('resend');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/requireAdmin');
const requireTenantContext = require('../middleware/requireTenantContext');
const requireMFA = require('../middleware/requireMFA');
const { supabaseAdmin } = require('../lib/supabase');

let resend = null;
const _resendKey = process.env.RESEND_API_KEY;
if (!_resendKey) {
  console.error('[Resend/email] RESEND_API_KEY no configurada — emails deshabilitados');
} else {
  try {
    resend = new Resend(_resendKey);
  } catch (err) {
    console.error('[Resend/email] Error al inicializar cliente:', err.message);
  }
}

// ── Rate limiter para endpoints públicos de email (usa ipKeyGenerator nativo v8 para IPv6) ──
const emailRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutos
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: 'Demasiadas solicitudes. Intenta más tarde.' }),
});

// Rate limiter por usuario autenticado para invitaciones B2B (evita abuso/spam)
const inviteRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user?.id ? `invite:${req.user.id}` : 'invite:anon'),
  handler: (_req, res) => res.status(429).json({ error: 'Demasiadas invitaciones enviadas. Intenta más tarde.' }),
});

const safeUrlForLog = (rawUrl) => {
  try { return new URL(rawUrl).origin; } catch { return '[invalid-url]'; }
};

// ── Validación estricta de origen para URLs de reset / invitación (anti-phishing) ──
const PROD_ALLOWED_ORIGINS = new Set([
  'https://www.elvia.lat',
  'https://elvia.lat',
  'https://elvialat.netlify.app',
  'https://gestioncv.netlify.app',
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
].map((u) => { try { return new URL(u).origin; } catch { return null; } }).filter(Boolean));

const IS_DEV = process.env.NODE_ENV !== 'production';
const LOCALHOST_ORIGIN_RE = /^http:\/\/localhost:\d+$/;

function isAllowedEmailUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && !(IS_DEV && parsed.protocol === 'http:')) return false;
    if (PROD_ALLOWED_ORIGINS.has(parsed.origin)) return true;
    if (IS_DEV && LOCALHOST_ORIGIN_RE.test(parsed.origin)) return true;
    return false;
  } catch {
    return false;
  }
}

const escapeHtml = (str) => String(str || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

// NOTA: POST /api/email/send migrado al módulo notifications
// (POST /api/notifications/send-cv). Ver src/modules/notifications/.

const FRONTEND_URL = (process.env.FRONTEND_URL || 'https://www.elvia.lat').replace(/\/+$/, '');
const LOGO_URL = `${FRONTEND_URL}/LOGOS/ELVIA_logo_fondo_transparente.png`;

// ── Template: email de bienvenida ─────────────────────────────────────────────
const htmlBienvenida = (email) => `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

        <!-- Header -->
        <tr>
          <td style="background:#ffffff;padding:28px 40px 24px;text-align:center;border-bottom:4px solid #14B8C4;">
            <img src="${LOGO_URL}" alt="ELVIA" height="44" style="height:44px;width:auto;display:block;margin:0 auto 10px;" />
            <p style="margin:0;color:#0891B2;font-size:11px;font-weight:700;letter-spacing:3px;text-transform:uppercase;">Tu carrera, optimizada</p>
          </td>
        </tr>

        <!-- Cuerpo -->
        <tr>
          <td style="padding:40px 40px 32px;">
            <h1 style="margin:0 0 8px;font-size:26px;font-weight:800;color:#111827;line-height:1.2;">¡Bienvenido/a a ELVIA!</h1>
            <p style="margin:0 0 24px;font-size:14px;color:#6b7280;">Tu cuenta ha sido creada con éxito.</p>

            <p style="margin:0 0 20px;font-size:15px;color:#374151;line-height:1.7;">
              Hola, nos alegra mucho tenerte en la plataforma. Con <strong style="color:#0B1F36;">ELVIA</strong> vas a tener acceso a herramientas de IA y metodología estratégica para destacar en el mercado laboral de LATAM y USA.
            </p>

            <!-- Beneficios -->
            <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
              <tr><td style="background:#f8fafc;border-radius:14px;padding:20px 24px;">
                <p style="margin:0 0 14px;font-size:12px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Lo que puedes hacer hoy:</p>
                ${[
                  ['📄', 'CV Ejecutivo Harvard', 'Construye y optimiza tu CV ATS-friendly en segundos'],
                  ['💼', 'LinkedIn® Pro', 'Audita y potencia tu perfil profesional con IA'],
                  ['🎯', 'CV vs Vacante', 'Mide tu % de compatibilidad con cualquier oferta'],
                  ['🎤', 'Simulador de Entrevista', 'Practica con preguntas personalizadas para tu cargo'],
                ].map(([icon, titulo, desc]) => `
                  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:10px;">
                    <tr>
                      <td width="36" style="vertical-align:top;">
                        <div style="width:32px;height:32px;background:#e8f5ee;border-radius:8px;text-align:center;line-height:32px;font-size:16px;">${icon}</div>
                      </td>
                      <td style="padding-left:12px;vertical-align:top;">
                        <p style="margin:0;font-size:13px;font-weight:700;color:#111827;">${titulo}</p>
                        <p style="margin:2px 0 0;font-size:12px;color:#6b7280;">${desc}</p>
                      </td>
                    </tr>
                  </table>
                `).join('')}
              </td></tr>
            </table>

            <!-- CTA -->
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
              <tr><td style="text-align:center;">
                <a href="${FRONTEND_URL}/proyecto-laboral"
                   style="display:inline-block;background:#E8541A;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;padding:14px 36px;border-radius:12px;letter-spacing:0.3px;">
                  Comenzar ahora →
                </a>
                <p style="margin:10px 0 0;font-size:12px;color:#9ca3af;">Completa tu Gerente de Proyecto Laboral para desbloquear todas las herramientas.</p>
              </td></tr>
            </table>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:24px 40px;text-align:center;">
            <p style="margin:0 0 6px;font-size:12px;color:#9ca3af;">
              Este correo fue enviado a <strong style="color:#6b7280;">${email}</strong>
            </p>
            <p style="margin:0;font-size:11px;color:#d1d5db;">
              © ${new Date().getFullYear()} ELVIA · Todos los derechos reservados ·
              <a href="${FRONTEND_URL}/privacidad" style="color:#9ca3af;text-decoration:underline;">Política de Privacidad</a>
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`

// ── Template: email de recuperación de contraseña ────────────────────────────
const htmlRecuperacion = (email, resetUrl) => `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

        <!-- Header -->
        <tr>
          <td style="background:#ffffff;padding:40px 40px 32px;text-align:center;border-bottom:1px solid #f1f5f9;">
            <img src="${LOGO_URL}" alt="ELVIA" height="48" style="height:48px;width:auto;display:block;margin:0 auto 8px;" />
            <p style="margin:0;color:#94a3b8;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">Seguridad de cuenta</p>
          </td>
        </tr>

        <!-- Cuerpo -->
        <tr>
          <td style="padding:40px 40px 32px;">
            <!-- Ícono de candado -->
            <div style="text-align:center;margin-bottom:24px;">
              <div style="display:inline-block;width:64px;height:64px;background:#f1f5f9;border-radius:50%;line-height:64px;font-size:30px;">🔐</div>
            </div>

            <h1 style="margin:0 0 8px;font-size:24px;font-weight:800;color:#111827;text-align:center;line-height:1.2;">Solicitud de cambio de contraseña</h1>
            <p style="margin:0 0 28px;font-size:14px;color:#6b7280;text-align:center;">Recibimos una solicitud para restablecer la contraseña de tu cuenta.</p>

            <!-- Aviso -->
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
              <tr><td style="background:#eff6ff;border-left:4px solid #3b82f6;border-radius:0 10px 10px 0;padding:14px 18px;">
                <p style="margin:0;font-size:13px;color:#1e40af;line-height:1.6;">
                  Si <strong>tú</strong> realizaste esta solicitud, haz clic en el botón de abajo para crear tu nueva contraseña.
                  El enlace es válido por <strong>60 minutos</strong>.
                </p>
              </td></tr>
            </table>

            <!-- CTA -->
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
              <tr><td style="text-align:center;">
                <a href="${resetUrl}"
                   style="display:inline-block;background:#0A3D2A;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;padding:14px 36px;border-radius:12px;letter-spacing:0.3px;">
                  Restablecer contraseña
                </a>
              </td></tr>
            </table>

            <!-- Seguridad -->
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">
              <tr><td style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:16px 20px;">
                <p style="margin:0;font-size:13px;color:#991b1b;line-height:1.6;">
                  <strong>⚠️ No reconozco esta solicitud</strong><br>
                  Si no solicitaste cambiar tu contraseña, ignora este email. Tu cuenta está segura.
                  Si crees que alguien intenta acceder a tu cuenta, contáctanos a
                  <a href="mailto:privacidad@elvia.lat" style="color:#991b1b;font-weight:700;">privacidad@elvia.lat</a>.
                </p>
              </td></tr>
            </table>

            <!-- Enlace de respaldo -->
            <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;line-height:1.7;">
              ¿El botón no funciona? Copia y pega este enlace en tu navegador:<br>
              <span style="color:#6b7280;word-break:break-all;">${resetUrl}</span>
            </p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:24px 40px;text-align:center;">
            <p style="margin:0 0 6px;font-size:12px;color:#9ca3af;">
              Solicitud generada para <strong style="color:#6b7280;">${email}</strong>
            </p>
            <p style="margin:0;font-size:11px;color:#d1d5db;">
              © ${new Date().getFullYear()} ELVIA · Todos los derechos reservados ·
              <a href="${FRONTEND_URL}/privacidad" style="color:#9ca3af;text-decoration:underline;">Política de Privacidad</a>
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`

// ── POST /api/email/bienvenida — rate-limited, sin auth (se llama post-registro) ──
router.post('/bienvenida', emailRateLimit, async (req, res) => {
  const { email } = req.body || {}
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Email inválido' })
  }
  if (!resend) {
    return res.status(503).json({ error: 'Servicio de email no disponible' })
  }

  try {
    await resend.emails.send({
      from: 'ELVIA <soporte@elvia.lat>',
      to: [email],
      subject: '¡Bienvenido/a a ELVIA! 🎉 Tu cuenta está lista',
      html: htmlBienvenida(escapeHtml(email)),
    })
    res.json({ ok: true })
  } catch (err) {
    console.error('[email/bienvenida]', err.message)
    res.status(500).json({ error: 'No se pudo enviar el email de bienvenida' })
  }
})

// ── POST /api/email/recuperacion — rate-limited, valida origen exacto (anti-phishing) ──
router.post('/recuperacion', emailRateLimit, async (req, res) => {
  const { email, resetUrl } = req.body || {}
  if (!email || !resetUrl) return res.status(400).json({ error: 'Faltan datos' })

  // Validar origen exacto con URL parser (evita bypass tipo https://elvia.lat.evil.com)
  if (!isAllowedEmailUrl(resetUrl)) {
    console.warn('[email/recuperacion] resetUrl bloqueada:', safeUrlForLog(resetUrl))
    return res.status(400).json({ error: 'URL de restablecimiento inválida' })
  }
  if (!resend || !supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio de recuperación no disponible' })
  }

  try {
    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email: email,
      options: { redirectTo: resetUrl }
    });

    if (linkErr || !linkData?.properties?.action_link) {
      console.error('[email/recuperacion] Error generating link:', linkErr?.message);

      // Anti-enumeración de cuentas: devolver 200 genérico si el correo no existe.
      const msg = linkErr?.message?.toLowerCase() || '';
      if (msg.includes('user not found') || msg.includes('not found') || linkErr?.status === 422) {
        return res.json({
          ok: true,
          message: 'Si existe una cuenta vinculada a este correo, recibirás un enlace de restablecimiento.',
        });
      }

      return res.status(500).json({ error: 'No se pudo generar el enlace de seguridad' });
    }

    const actionLink = linkData.properties.action_link;

    const { error: resendErr } = await resend.emails.send({
      from: 'ELVIA <soporte@elvia.lat>',
      to: [email],
      subject: 'Restablece tu contraseña de ELVIA',
      html: htmlRecuperacion(escapeHtml(email), actionLink),
    })

    if (resendErr) {
      console.error('[email/recuperacion] Resend API error:', resendErr);
      return res.status(500).json({ error: 'No se pudo enviar el email de recuperación' });
    }

    res.json({ ok: true })

  } catch (err) {
    console.error('[email/recuperacion] Catch error:', err.message)
    res.status(500).json({ error: 'No se pudo enviar el email de recuperación' })
  }
})


// Compatibilidad con clientes anteriores del portal de RR. HH.
router.post('/invitacion', auth, requireRole('company_admin'), requireTenantContext, requireMFA,
  inviteRateLimit, require('../modules/tenancy/requireKam'))

// ── POST /api/email/contacto-comercial — formulario "Quiero más información" ──
// Público, rate-limited (3/10min por IP)
function sanitizeReferralCode(raw) {
  if (typeof raw !== 'string') return ''
  const upper = raw.trim().toUpperCase()
  return /^[A-Z0-9_-]{3,32}$/.test(upper) ? upper : ''
}

router.post('/contacto-comercial', emailRateLimit, async (req, res) => {
  const { nombre, empresa, email, telefono, mensaje, referral_code } = req.body || {}

  if (!nombre || !empresa || !email) {
    return res.status(400).json({ error: 'Faltan datos: nombre, empresa y email son requeridos' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Email inválido' })
  }

  const cleanReferralCode = sanitizeReferralCode(referral_code)

  if (!resend) {
    console.warn('[email/contacto-comercial] Resend no configurado')
    return res.status(503).json({ error: 'Servicio de email no disponible' })
  }

  try {
    // Atribución best-effort en CRM B2B + incremento de leads referidos (sin bloquear envío de correo)
    if (supabaseAdmin && typeof supabaseAdmin.from === 'function') {
      try {
        if (cleanReferralCode && typeof supabaseAdmin.rpc === 'function') {
          await supabaseAdmin.rpc('increment_referral_lead_count', { p_code: cleanReferralCode })
        }
        const cleanCompany = String(empresa).trim().slice(0, 160)
        const cleanContact = String(nombre).trim().slice(0, 140)
        if (cleanCompany.length >= 2 && cleanContact.length >= 2) {
          await supabaseAdmin.from('marketing_b2b_leads').insert({
            company_name: cleanCompany,
            contact_name: cleanContact,
            contact_email: String(email).trim().slice(0, 254),
            contact_phone: telefono ? String(telefono).trim().slice(0, 40) : null,
            source: cleanReferralCode ? 'referral' : 'web_form',
            referral_code: cleanReferralCode || null,
            notes: mensaje ? String(mensaje).trim().slice(0, 3900) : null,
          })
        }
      } catch (dbErr) {
        console.warn('[email/contacto-comercial] Atribución best-effort omitida:', dbErr?.message || 'error')
      }
    }

    const nombreSafe   = escapeHtml(nombre)
    const empresaSafe  = escapeHtml(empresa)
    const emailSafe    = escapeHtml(email)
    const telefonoSafe = escapeHtml(telefono || 'No proporcionado')
    const referralSafe = cleanReferralCode ? escapeHtml(cleanReferralCode) : ''
    const mensajeSafe  = escapeHtml(mensaje || 'Sin mensaje').replace(/\n/g, '<br/>')
    const fecha        = new Date().toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' })

    await resend.emails.send({
      from: 'ELVIA Web <noreply@elvia.lat>',
      to: ['comercial@elvia.lat'],
      reply_to: email,
      subject: `🎯 Nueva solicitud comercial: ${empresaSafe}${referralSafe ? ` [Ref: ${referralSafe}]` : ''}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; line-height: 1.6; color: #1e293b;">
          <h2 style="color:#E8541A;margin-bottom:8px;">Nueva solicitud desde elvia.lat</h2>
          <p style="color:#64748b;font-size:13px;margin-top:0;">${fecha}</p>

          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:20px 24px;margin:20px 0;">
            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <tr><td style="padding:6px 0;color:#64748b;width:30%;">Nombre</td><td style="padding:6px 0;font-weight:bold;">${nombreSafe}</td></tr>
              <tr style="border-top:1px solid #e2e8f0;"><td style="padding:6px 0;color:#64748b;">Empresa</td><td style="padding:6px 0;font-weight:bold;">${empresaSafe}</td></tr>
              <tr style="border-top:1px solid #e2e8f0;"><td style="padding:6px 0;color:#64748b;">Email</td><td style="padding:6px 0;"><a href="mailto:${emailSafe}" style="color:#E8541A;">${emailSafe}</a></td></tr>
              <tr style="border-top:1px solid #e2e8f0;"><td style="padding:6px 0;color:#64748b;">Teléfono</td><td style="padding:6px 0;">${telefonoSafe}</td></tr>
              ${referralSafe ? `<tr style="border-top:1px solid #e2e8f0;"><td style="padding:6px 0;color:#0f766e;font-weight:bold;">Código de referido</td><td style="padding:6px 0;font-weight:bold;color:#0f766e;font-family:monospace;">${referralSafe}</td></tr>` : ''}
            </table>
          </div>

          <div style="background:#fffbeb;border-left:4px solid #f59e0b;border-radius:0 8px 8px 0;padding:16px 20px;">
            <p style="margin:0 0 6px;font-weight:bold;color:#92400e;font-size:13px;">Mensaje:</p>
            <p style="margin:0;font-size:14px;color:#78350f;">${mensajeSafe}</p>
          </div>

          <p style="font-size:12px;color:#94a3b8;margin-top:24px;">
            Responde directamente a este email para contactar a ${nombreSafe}.
          </p>
        </div>
      `,
    })

    res.json({ ok: true, message: 'Solicitud enviada', referralAttributed: Boolean(cleanReferralCode) })
  } catch (err) {
    console.error('[email/contacto-comercial]', err.message)
    res.status(500).json({ error: 'No se pudo enviar la solicitud' })
  }
})

module.exports = router;
