# Plan de Implementación — Super Admin v2 Fase 4 (Soporte Inteligente L1 + Helpdesk L2)

**Spec**: `docs/superpowers/specs/2026-12-05-superadmin-v2-phase4-design.md`
**Rama**: `superadmin-v2-phase4`

---

## Tareas Ordenadas

### Tarea 1: Migración PostgreSQL en Staging (`20261205070000_superadmin_v2_phase4_smart_support_l1_l2.sql`)
- Extender `public.company_support_tickets` con `category`, `priority`, `description`, `requester_user_id`, `requester_email`, `requester_name`, `assigned_to`, `sla_due_at`, `last_reply_at`, `ai_triage_attempted` e índices parciales/FK.
- Crear `public.company_support_messages` con `RLS`, `REVOKE ALL`, `GRANT ... TO service_role`, constraint `CHECK` de notas internas y trigger `SECURITY DEFINER` de coherencia multi-tenant `(ticket_id -> company_id)`.
- Aplicar en Staging (`evkxbvrbncbtpyvirzee`) vía `supabase_mcp` y verificar columnas, índices, triggers y RLS en `information_schema` / `pg_catalog`.

### Tarea 2: Capa IA, Plantilla Resend y Endpoints Helpdesk L1/L2 (`services/api/`)
- Añadir `SUPPORT_L1_TRIAGE` y `SUPPORT_L2_COPILOT` en `services/api/src/platform/ai/policy.js` (`claudeModel: 'haiku'`, `piiLock: true`, `neutralSpanish: true`).
- Añadir `buildSupportReplyEmail` bilingüe (`es`/`en`) en `services/api/src/platform/email/tenancy.js` con escape HTML y sanitización CRLF en `subject`.
- Actualizar `services/api/src/middleware/auditAdmin.js` para clasificar rutas de tickets bajo `category: 'support'`.
- Ampliar `services/api/src/modules/tenancy/followup.routes.js` (manteniendo compatibilidad 100% con `programFollowup.test.js`):
  - Helper puro de SLA (`computeSlaDueAt`, `decorateTicketSla`).
  - `POST /hr/support/triage`: Deflector L1 con IA y contexto real de indicadores del tenant (`report(db, req)`), regla estricta anti-`"Super Admin"` y recomendación de prioridad.
  - `POST /hr/tickets`: soporte opcional de `category`, `priority`, `description`, `ai_triage_attempted`, metadatos del solicitante desde `req.user` y cálculo de `sla_due_at`.
  - `GET /hr/tickets/:id/messages` y `POST /hr/tickets/:id/messages`: aislamiento estricto con `tenantQuery` y `.eq('is_internal', false)`.
  - `GET /admin/support-agents`: catálogo de analistas elegibles (`super_admin`, `support`, `customer_success`, `kam`).
  - `GET /admin/tickets`: filtros avanzados (`status`, `priority`, `category`, `assignedTo`, `slaState`, `companyId`, `offset`), SLA enriquecido, enmascaramiento de `requester_email` según rol y filtro obligatorio por `kam_id` para `kam`.
  - `PATCH /admin/tickets/:id`: actualización de `status`, `priority` (recalculando `sla_due_at` si sigue abierto) y `assigned_to`, con auditoría `support.ticket_updated`.
  - `GET /admin/tickets/:id/messages` y `POST /admin/tickets/:id/messages`: hilo completo para staff autorizado, envío de correo Resend al cliente en respuestas externas (`support:manage`), notas internas (`support:manage` o `kam`/`customer_success` en cuentas asignadas) y auditoría SOC 2 sin PII.
  - `POST /admin/tickets/:id/copilot`: borrador asistido por IA L2 (`support:manage` + `dailyCap`).
- Crear suite Jest `services/api/tests/modules/adminPhase4SmartSupport.test.js`.

### Tarea 3: Frontend Portal RR. HH. (Triage L1) + Helpdesk Super Admin (L2) + i18n (`apps/web/`)
- Actualizar `apps/web/src/i18n/locales/es/hrPortal.json` y `en/hrPortal.json` con paridad exacta de claves y placeholders.
- Mejorar `SupportBox` y `Tickets` en `apps/web/src/features/contracts/ProgramTools.jsx`:
  - Selector obligatorio de categoría, descripción opcional, consulta instantánea L1 con IA (con botones `"¡Resuelto, gracias!"` / `"Escalar al equipo ELVIA"`), badges de categoría y prioridad, y visor desplegable de respuestas recibidas con formulario de seguimiento.
- Modernizar `apps/web/src/components/admin/tabs/B2BSupportTab.jsx`:
  - Tarjetas KPI de bandeja (Abiertas, En atención, SLA en riesgo / vencido, Sin asignar).
  - Filtros combinables por estado, prioridad, categoría y analista asignado.
  - Panel/gaveta de atención L2 con reloj SLA, asignación de analista, selector de prioridad, línea de tiempo diferenciando respuestas enviadas al cliente vs notas internas privadas (color ámbar), botón `"Sugerir respuesta con IA"` (Copiloto L2) y acción rápida `"Enviar y resolver"`.
- Crear suite Vitest `apps/web/src/components/admin/tabs/Phase4Support.test.jsx`.

### Tarea 4: Verificación Integral, Documentación Viva, PR #53 y Auditoría `@claude`
- Actualizar `docs/superpowers/HANDOFF_ACTUAL.md`, `docs/superpowers/ESTADO_REFACTOR.md`, `CLAUDE.md` y `AGENTS.md`.
- Ejecutar suites completas (`npm run check`, `npm test`, `npx vitest run`, `npm run build`, `git diff --check`).
- Abrir PR #53 hacia `main` (documentando stack `#50 → #51 → #52 → #53`) y solicitar auditoría `@claude`.
