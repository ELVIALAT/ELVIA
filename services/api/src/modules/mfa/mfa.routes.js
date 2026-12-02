// /api/mfa/email/* — segundo factor por correo para HR de tenants con require_mfa.
// Cadena: auth + requireRole('company_admin') (+ el tenant DEBE exigir MFA).
const express = require('express')
const rateLimit = require('express-rate-limit')

const auth = require('../../middleware/auth')
const requireRole = require('../../middleware/requireAdmin')
const repo = require('./mfaEmail.repository')
const { createMfaEmailService, MfaEmailError, isEnabled } = require('./mfaEmail.service')
const { sendMfaCodeEmail } = require('../../platform/email')

const service = createMfaEmailService({ repo, sendEmail: sendMfaCodeEmail })
const router = express.Router()

const limiter = (max) => rateLimit({
  windowMs: 10 * 60 * 1000,
  max,
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req) => req.user?.id || req.ip,
  handler: (req, res) => res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.', code: 'RATE_LIMITED' }),
})

const guard = [auth, requireRole('company_admin')]

function requireTenantWithMfa(req, res, next) {
  if (!req.companyRequiresMFA) {
    return res.status(400).json({ error: 'Este programa no requiere verificación en dos pasos.', code: 'MFA_NOT_REQUIRED' })
  }
  return next()
}

function handleError(res, err) {
  if (err instanceof MfaEmailError) return res.status(err.status).json({ error: err.message, code: err.code })
  console.error('[MFA/email] error:', err?.code || err?.name || 'unknown') // sin PII ni mensaje crudo
  return res.status(500).json({ error: 'No pudimos completar la verificación. Intenta de nuevo.', code: 'MFA_EMAIL_ERROR' })
}

// ¿Está habilitada la opción y ya verificada esta sesión? (el frontend decide qué pantalla mostrar)
router.get('/email/status', ...guard, async (req, res) => {
  try {
    const enabled = isEnabled() && Boolean(req.companyRequiresMFA)
    const verified = enabled ? await service.isSessionVerified({ userId: req.user.id, token: req.token }) : false
    return res.json({ enabled, verified })
  } catch (err) { return handleError(res, err) }
})

router.post('/email/send', ...guard, requireTenantWithMfa, limiter(8), async (req, res) => {
  try {
    const companyName = await repo.companyName(req.companyId)
    const out = await service.sendChallenge({ user: req.user, token: req.token, companyName })
    return res.json(out)
  } catch (err) { return handleError(res, err) }
})

router.post('/email/verify', ...guard, requireTenantWithMfa, limiter(20), async (req, res) => {
  try {
    const out = await service.verifyChallenge({ user: req.user, token: req.token, code: req.body?.code })
    return res.json(out)
  } catch (err) { return handleError(res, err) }
})

module.exports = router
