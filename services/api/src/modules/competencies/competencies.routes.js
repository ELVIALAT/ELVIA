// competencies.routes — wiring de endpoints de Competencias 2.0.
// Orden seguro en ruta IA: auth → limiterCompetency → validate → dailyCap → controller.
const express = require('express');
const router = express.Router();
const auth = require('../../middleware/auth');
const { dailyCap } = require('../../middleware/dailyCap');
const { limiterCompetency } = require('../../middleware/rateLimiter');
const { validate } = require('../../middleware/validate');
const schemas = require('./competencies.schemas');
const ctrl = require('./competencies.controller');

router.get('/instrument', auth, ctrl.getInstrument);
router.get('/latest', auth, ctrl.getLatest);
router.post('/submit', auth, limiterCompetency, validate(schemas.submit), dailyCap, ctrl.submit);

module.exports = router;
