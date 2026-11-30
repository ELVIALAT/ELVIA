// entrepreneurship.routes — wiring de endpoints del módulo Emprendimiento.
// Orden seguro en rutas IA: auth → limiterOptimize → validate → dailyCap → controller.
const express = require('express');
const router = express.Router();
const auth = require('../../middleware/auth');
const { dailyCap } = require('../../middleware/dailyCap');
const { limiterOptimize, limiterFetchUrl } = require('../../middleware/rateLimiter');
const { validate } = require('../../middleware/validate');
const schemas = require('./entrepreneurship.schemas');
const ctrl = require('./entrepreneurship.controller');

router.get('/plans', auth, ctrl.overview);
router.post('/consulting-plan', auth, limiterOptimize, validate(schemas.consultingPlan), dailyCap, ctrl.consultingPlan);
router.post('/fractional-offer', auth, limiterOptimize, validate(schemas.fractionalOffer), dailyCap, ctrl.fractionalOffer);
router.get('/fractional-platforms', auth, ctrl.fractionalPlatforms);
router.get('/remote-jobs', auth, limiterFetchUrl, ctrl.remoteJobs);
router.get('/franchises', auth, ctrl.franchises);

module.exports = router;
