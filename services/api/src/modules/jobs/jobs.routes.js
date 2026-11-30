// jobs.routes — solo wiring.
const express = require('express');
const router = express.Router();
const auth = require('../../middleware/auth');
const { limiterFetchUrl, limiterCompatibility } = require('../../middleware/rateLimiter');
const { validate } = require('../../middleware/validate');
const schemas = require('./jobs.schemas');
const ctrl = require('./jobs.controller');

// POST /api/jobs/fetch-url — descarga texto de una vacante (SSRF-safe + rate-limit dedicado)
router.post('/fetch-url', auth, limiterFetchUrl, validate(schemas.fetchUrl), ctrl.fetchUrl);

// GET /api/jobs/similar — búsqueda multi-provider (params en query)
router.get('/similar', auth, ctrl.similar);

// POST /api/jobs/compatibility — score CV vs vacante (validate antes del service; dailyCap solo en cache miss)
router.post('/compatibility', auth, limiterCompatibility, validate(schemas.compatibility), ctrl.compatibility);

module.exports = router;
