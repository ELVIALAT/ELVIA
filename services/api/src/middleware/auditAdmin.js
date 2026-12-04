// Middleware de auditoría para acciones del panel admin
// Se conecta al evento 'finish' de la respuesta para loguear sin bloquear el request
// Solo audita métodos con efecto: POST, PUT, PATCH, DELETE

const { supabaseAdmin } = require('../lib/supabase');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const auditAdmin = (req, res, next) => {
  if (!MUTATING_METHODS.has(req.method)) return next();

  res.on('finish', () => {
    if (!supabaseAdmin) return;

    const entry = {
      admin_id:    req.user?.id    || null,
      method:      req.method,
      path:        req.path,
      status_code: res.statusCode,
    };

    supabaseAdmin
      .from('admin_audit_log')
      .insert(entry)
      .then(({ error }) => {
        if (error) console.error('[auditAdmin] Error al insertar log:', error.message);
      });
  });

  next();
};

module.exports = auditAdmin;
