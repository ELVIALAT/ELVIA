// assessments.routes — endpoints de evaluaciones estratégicas (Ikigai 2.0 MaxDiff).
// Orden seguro en ruta IA: auth → limiterCompetency → validate → dailyCap → controller.
const express = require('express');
const router = express.Router();
const auth = require('../../middleware/auth');
const { dailyCap } = require('../../middleware/dailyCap');
const { limiterCompetency } = require('../../middleware/rateLimiter');
const { validate } = require('../../middleware/validate');
const schemas = require('./ikigai.schemas');
const ctrl = require('./ikigai.controller');

router.get('/ikigai/questions', auth, ctrl.getQuestions);
router.get('/ikigai/latest', auth, ctrl.getLatest);
router.post('/ikigai/submit', auth, limiterCompetency, validate(schemas.submitIkigaiSchema), dailyCap, ctrl.submit);

module.exports = router;
