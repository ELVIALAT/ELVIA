// jobs.routes — solo wiring.
const express = require('express');
const router = express.Router();
const auth = require('../../middleware/auth');
const { dailyCap } = require('../../middleware/dailyCap');
const { limiterMatch } = require('../../middleware/rateLimiter');
const { validate } = require('../../middleware/validate');
const schemas = require('./jobs.schemas');
const ctrl = require('./jobs.controller');

// POST /api/jobs/fetch-url — descarga texto de una vacante (SSRF-safe + rate-limit)
router.post('/fetch-url', auth, limiterMatch, validate(schemas.fetchUrl), ctrl.fetchUrl);

// GET /api/jobs/similar — búsqueda multi-provider (params en query)
router.get('/similar', auth, ctrl.similar);

// POST /api/jobs/compatibility — score CV vs vacante (con cache, rate-limit y dailyCap)
router.post('/compatibility', auth, limiterMatch, dailyCap, validate(schemas.compatibility), ctrl.compatibility);

module.exports = router;
