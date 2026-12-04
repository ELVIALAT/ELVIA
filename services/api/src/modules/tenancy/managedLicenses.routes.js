const express = require('express')
const rateLimit = require('express-rate-limit')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const role = require('../../middleware/requireAdmin')
const { requireSuperAdminMFA } = require('../../middleware/requireMFA')
const auditAdmin = require('../../middleware/auditAdmin')
const { validate } = require('../../middleware/validate')
const { getClient } = require('./tenancy.client')
const licenses = require('./managedLicenses.service')
const { params, assignment, person, prepareSchema, activateSchema } = require('./managedLicenses.schemas')

const router = express.Router()
const admin = [auth, role('super_admin'), requireSuperAdminMFA, auditAdmin]
const path='/admin/:companyId/licenses'
function handle(fn) {
  return async (req,res) => {
    const db=getClient()
    if (!db) return res.status(503).json({error:'Servicio de licencias no disponible.'})
    try { res.set('Cache-Control','no-store').json(await fn(db,req)) }
    catch (err) { res.status(err.publicMessage ? err.status : 500).json({error:err.publicMessage || 'No se pudo completar la operación.'}) }
  }
}
router.get(path,...admin,validate(params,'params'),validate(z.object({offset:z.coerce.number().int().nonnegative().max(10000000).default(0)}),'query'),
  handle((db,req)=>licenses.list(db,req.params.companyId,req.query.offset)))
router.post(path,...admin,validate(params,'params'),validate(z.object({rows:z.array(person).min(1).max(25)}).strict()),
  handle((db,req)=>licenses.invite(db,req.params.companyId,req.user.id,req.body.rows)))
router.post(path+'/:licenseId/release',...admin,validate(assignment,'params'),
  handle((db,req)=>licenses.release(db,req.params.companyId,req.params.licenseId,req.user.id)))
router.post(path+'/:licenseId/reassign',...admin,validate(assignment,'params'),validate(person),
  handle((db,req)=>licenses.invite(db,req.params.companyId,req.user.id,[req.body],req.params.licenseId)))
router.post('/invitations/prepare',rateLimit({windowMs:600000,max:30}),validate(prepareSchema),
  handle((db,req)=>licenses.prepare(db,req.body.token,req.body.password)))
router.post('/invitations/activate',auth,validate(activateSchema),
  handle((db,req)=>licenses.activate(db,req.body.token,req.user.id,req.body.preferredLocale)))
module.exports=router
