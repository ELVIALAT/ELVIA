// requireMFA — verifica que la sesión JWT tenga aal=aal2 (MFA verificado).
// Solo aplica si la empresa tiene require_mfa = true.
// Uso: debe ejecutarse DESPUÉS de auth y requireRole.
//
// Para activar en una ruta:
//   router.get('/dashboard', auth, requireRole('company_admin'), requireMFA, handler)
//
// Para activar MFA en un tenant:
//   UPDATE companies SET require_mfa = true WHERE slug = 'cliente-slug';

function verifyAal2(req, res, next) {
  try {
    // Decodificar el payload del JWT (sin re-verificar firma — auth.js ya lo hizo)
    const payload = JSON.parse(
      Buffer.from(req.token.split('.')[1], 'base64url').toString()
    )
    if (payload.aal !== 'aal2') {
      return res.status(403).json({
        error: 'Este programa requiere verificación de doble factor (MFA).',
        code: 'MFA_REQUIRED',
      })
    }
  } catch {
    // Fail-closed: si no se puede decodificar el payload de un tenant/admin que exige MFA,
    // bloqueamos por seguridad. Mejor un falso positivo que un bypass silencioso.
    return res.status(403).json({
      error: 'No se pudo verificar el factor MFA. Intenta iniciar sesión de nuevo.',
      code: 'MFA_VERIFICATION_FAILED',
    })
  }

  return next()
}

function hasAal2(token) {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).aal === 'aal2'
  } catch {
    return false
  }
}

const requireMFA = async (req, res, next) => {
  // req.companyRequiresMFA es seteado por requireRole cuando el perfil tiene company_id
  // y la empresa tiene require_mfa = true. Si no está presente, no bloqueamos.
  if (!req.companyRequiresMFA) return next()

  // 1) TOTP verificado (aal2) — camino principal.
  if (hasAal2(req.token)) return next()

  // 2) Alternativa: código por correo verificado en ESTA sesión (solo tenants, nunca super_admin).
  //    Fail-closed: cualquier error → se cae al rechazo estándar de abajo.
  try {
    const { createMfaEmailService } = require('../modules/mfa/mfaEmail.service')
    const repo = require('../modules/mfa/mfaEmail.repository')
    const svc = createMfaEmailService({ repo, sendEmail: async () => {} })
    if (await svc.isSessionVerified({ userId: req.user?.id, token: req.token })) return next()
  } catch {
    // ignorar: se responde 403 MFA_REQUIRED
  }

  return verifyAal2(req, res, next)
}

// Exige MFA (aal2) para rutas del panel super_admin cuando REQUIRE_SUPER_ADMIN_MFA=true.
// Permite enrolar TOTP primero en staging y activar el bloqueo estricto en producción
// con una sola variable de entorno sin dejar fuera al administrador.
const requireSuperAdminMFA = (req, res, next) => {
  if (process.env.REQUIRE_SUPER_ADMIN_MFA !== 'true') return next()
  return verifyAal2(req, res, next)
}

requireMFA.requireSuperAdminMFA = requireSuperAdminMFA
requireMFA.verifyAal2 = verifyAal2
module.exports = requireMFA
