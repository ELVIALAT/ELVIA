// Configuración principal de Express
const express = require('express');
const cors = require('cors');

// --- Manejo de errores fatales del proceso ---
process.on('uncaughtException', (err) => {
  console.error('[CRITICAL] Uncaught Exception:', err);
  // En producción, podrías querer cerrar el servidor de forma elegante aquí
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[CRITICAL] Unhandled Rejection at:', promise, 'reason:', reason);
});
const helmet = require('helmet');

const { limiterGeneral } = require('./middleware/rateLimiter');
const aiContext = require('./middleware/aiContext');
const cvRoutes = require('./modules/cv/cv.routes');
const jobsRoutes = require('./modules/jobs/jobs.routes');
const emailRoutes = require('./routes/email');
const { chatRouter, manualChatRouter } = require('./modules/mentor/mentor.routes')
const interviewRoutes = require('./modules/interview/interview.routes')
const linkedinRoutes  = require('./modules/linkedin/linkedin.routes')
const codesRoutes     = require('./routes/codes')
const adminRoutes     = require('./modules/admin/admin.routes')
const waitlistRoutes  = require('./routes/waitlist')
const eventRoutes     = require('./routes/events')
const companyRoutes   = require('./modules/tenancy/tenancy.routes')
const mfaRoutes       = require('./modules/mfa/mfa.routes')
const notificationsRoutes = require('./modules/notifications/notifications.routes')
const entrepreneurshipRoutes = require('./modules/entrepreneurship/entrepreneurship.routes')
const competenciesRoutes = require('./modules/competencies/competencies.routes')
const assessmentsRoutes = require('./modules/assessments/assessments.routes')
const { salaryGuideRouter, adminSalaryGuideRouter } = require('./modules/salary-guide/salaryGuide.routes')
const publicRoutes = require('./routes/public')

// Carga el manual ELVIA al boot — falla rápido si falta el archivo
require('./lib/loadManual').loadManual();

const app = express();

// --- Configuración para Proxies (Railway/Render) ---
// Necesario para que express-rate-limit identifique IPs correctamente tras el balanceador
app.set('trust proxy', 1);


// --- CORS Configuración Segura ---
const EXTRA_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const PRODUCTION_ORIGINS = [
  'https://elvia.lat',
  'https://www.elvia.lat',
  'https://elvialat.netlify.app',
  ...EXTRA_ORIGINS,
];

// En desarrollo, permitir cualquier puerto localhost (Vite elige el puerto dinámicamente)
const IS_DEV = process.env.NODE_ENV !== 'production';
const LOCALHOST_REGEX = /^http:\/\/localhost:\d+$/;
// Solo deploy previews y branch deploys de NUESTROS sitios en Netlify (nunca *.netlify.app genérico)
const NETLIFY_PREVIEW_REGEX = /^https:\/\/(deploy-preview-\d+--|[a-z0-9-]+--)elvialat\.netlify\.app$/;

app.use(cors({
  origin: function (origin, callback) {
    // Permitir requests sin origin (Postman, curl, server-to-server)
    if (!origin) return callback(null, true);

    // Producción: solo orígenes explícitos
    if (PRODUCTION_ORIGINS.includes(origin)) return callback(null, true);

    // Netlify previews y branch deploys
    if (NETLIFY_PREVIEW_REGEX.test(origin)) return callback(null, true);

    // Desarrollo: cualquier localhost
    if (IS_DEV && LOCALHOST_REGEX.test(origin)) return callback(null, true);

    console.warn(`[CORS Blocked] Origin: ${origin}`);
    const corsErr = new Error('No permitido por CORS');
    corsErr.status = 403;
    callback(corsErr);
  },
  credentials: true,
  exposedHeaders: ['Content-Disposition', 'X-Export-Truncated'],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
}));

// Lista unificada para el error handler (necesita saber si el origin es válido)
const isAllowedOrigin = (origin) =>
  !origin ||
  PRODUCTION_ORIGINS.includes(origin) ||
  NETLIFY_PREVIEW_REGEX.test(origin) ||
  (IS_DEV && LOCALHOST_REGEX.test(origin));

// --- Ruta de salud (health check) ---
// Se coloca aquí para que responda incluso si fallan otros middlewares pesados
app.get('/', (req, res) => {
  res.json({ status: 'ok' });
});

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'"],
      styleSrc:   ["'self'", "'unsafe-inline'"],
      imgSrc:     ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://*.supabase.co", "https://api.anthropic.com"],
      fontSrc:    ["'self'", "https://fonts.gstatic.com"],
      objectSrc:  ["'none'"],
      frameSrc:   ["'none'"],
    },
  },
}));

// Límite dedicado para 1 fotograma JPEG efímero del coach de entorno (manteniendo 50kb global).
app.use('/api/interview/analizar-entorno', express.json({ limit: '250kb' }));
// Límite dedicado para importación CSV/JSON de bandas salariales en /admin.
app.use('/api/admin/salary-guides', express.json({ limit: '2mb' }));
app.use(express.json({ limit: '50kb' }));
app.use(express.urlencoded({ extended: true, limit: '50kb' }));
app.use(limiterGeneral);

// Abre el contexto de IA (AsyncLocalStorage) por request, antes de las rutas:
// auth (por-ruta) escribe el userId y dailyCap el tenant; complete() los lee para el ledger de costo.
app.use(aiContext);

// --- Rutas de la API ---
app.use('/api/cv', cvRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/email', emailRoutes);
app.use('/api/chat/manual', manualChatRouter)
app.use('/api/chat',        chatRouter)
app.use('/api/interview', interviewRoutes)
app.use('/api/linkedin',  linkedinRoutes)
app.use('/api/codes',     codesRoutes)
app.use('/api/admin',     adminRoutes)
app.use('/api/company',   companyRoutes)
app.use('/api/contracts', require('./modules/tenancy/contracts.routes'))
app.use('/api/contracts', require('./modules/tenancy/managedLicenses.routes'))
app.use('/api/program', require('./modules/tenancy/followup.routes'))
app.use('/api/mfa',       mfaRoutes)
app.use('/api/waitlist',  waitlistRoutes)
app.use('/api/events',    eventRoutes)
app.use('/api/entrepreneurship', entrepreneurshipRoutes)
app.use('/api/competencies', competenciesRoutes)
app.use('/api/assessments', assessmentsRoutes)
app.use('/api/salary-guides', salaryGuideRouter)
app.use('/api/admin/salary-guides', adminSalaryGuideRouter)
app.use('/api/public',    publicRoutes)

// --- Manejo global de errores ---
app.use((err, req, res, next) => {
  const status = err.status || 500;
  // Reportar a Sentry y logging crítico únicamente errores 5xx reales (no 4xx/CORS esperados)
  if (status >= 500) {
    if (process.env.SENTRY_DSN) {
      const Sentry = require('@sentry/node');
      Sentry.captureException(err);
    }
    console.error(err.stack);
  }

  // Asegurar que los errores mantengan headers CORS para que el browser los reciba
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }

  if (status >= 500) {
    try {
      const { supabaseAdmin } = require('./lib/supabase');
      const { recordErrorEvent } = require('./modules/monitoring/errorEvents.service');
      recordErrorEvent(supabaseAdmin, {
        source: 'server',
        severity: 'critical',
        userId: req.user?.id || null,
        companyId: req.companyId || null,
        route: req.path || req.originalUrl || '/',
        httpStatus: status,
        errorCode: err.code || err.name || 'SERVER_5XX',
        message: err.message || 'Error interno del servidor',
        notifyTelegram: true,
      }).catch(() => {});
    } catch {
      // Nunca interferir con la respuesta de error
    }
  }
  res.status(status).json({
    error: status < 500 ? (err.message || 'Solicitud inválida') : 'Error interno del servidor',
  });
});

module.exports = app;
