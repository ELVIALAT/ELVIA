// admin.routes — monta las funcionalidades del panel interno ELVIA (6 roles staff).
//
// ⚠️ ORDEN CRÍTICO (igual que el routes/admin.js original):
//   1. cron — ANTES de auth: el Railway Cron no tiene sesión de usuario, se
//      protege solo con CRON_SECRET. Si se monta después de auth, se rompe.
//   2. auth + requireSuperAdminMFA + auditAdmin + Cache-Control: no-store —
//      gate global para TODO lo demás.
//   3. resto de funcionalidades (cada ruta aplica su permiso granular requireStaffPermission / requireRole).

const express = require('express')
const auth = require('../../middleware/auth')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const auditAdmin = require('../../middleware/auditAdmin')
const { requireSuperAdminMFA } = require('../../middleware/requireMFA')

const router = express.Router()

// 1. Cron (sin auth de usuario).
router.use(require('./admin.cron'))

// 2. Gate global: autenticación + MFA super_admin (si REQUIRE_SUPER_ADMIN_MFA=true) + auditoría + no-store.
router.use(auth, requireSuperAdminMFA, auditAdmin, (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
router.use('/team', requireStaffPermission('team:manage'), require('./admin.team'))
router.use('/marketing', require('./admin.marketing'))
router.use('/mailings', require('./admin.mailings'))
router.use('/monitoring', require('./admin.monitoring'))

// 3. Funcionalidades autenticadas.
router.use(require('./admin.system'))
router.use(require('./admin.users'))
router.use(require('./admin.config'))
router.use(require('./admin.audit'))
router.use(require('./admin.knowledge'))
router.use(require('./admin.codes'))
router.use(require('./admin.revenue'))
router.use(require('./admin.aiCost'))
router.use(require('./admin.franchises'))
router.use(require('./admin.placements'))
router.use(require('./tenants/tenants.routes'))

module.exports = router
