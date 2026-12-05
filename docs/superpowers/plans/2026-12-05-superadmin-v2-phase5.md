# Plan de Implementación — Super Admin v2 Fase 5 (`ELVIA Marketing & GTM Studio`)

**Spec**: `docs/superpowers/specs/2026-12-05-superadmin-v2-phase5-design.md`
**Rama**: `superadmin-v2-phase5`

---

## Tareas Ordenadas

### Tarea 1: Migración PostgreSQL en Staging (`20261205080000_superadmin_v2_phase5_gtm_studio.sql`)
- Crear `marketing_content_items`, `marketing_social_posts`, `marketing_b2b_leads`, `marketing_email_campaigns` y `marketing_gtm_playbooks` con `RLS`, `REVOKE ALL FROM PUBLIC, anon, authenticated`, `GRANT ... TO service_role`, constraints `CHECK`, índices parciales/FK y semilla inicial de 3 Playbooks GTM B2B.
- Aplicar en Supabase Staging (`evkxbvrbncbtpyvirzee`) vía `supabase_mcp` y verificar tablas, RLS e índices.

### Tarea 2: Backend GTM Studio, IA Creativa + Firecrawl, Webhooks y Rutas Públicas (`services/api/`)
- Añadir `MARKETING_CONTENT_FACTORY` y `MARKETING_CREATIVE_DIRECTOR` en `services/api/src/platform/ai/policy.js` (`claudeModel: 'sonnet'`, `piiLock: true`, `neutralSpanish: true`).
- Añadir plantilla corporativa `buildMarketingCampaignEmail` en `services/api/src/platform/email/tenancy.js` (con enlace obligatorio de baja `unsubscribeUrl`, escape HTML total y sanitización CRLF).
- Ampliar `services/api/src/routes/public.js` con:
  - `GET /api/public/content`: catálogo público de artículos e infografías con `status = 'published'`.
  - `GET /api/public/marketing/unsubscribe/:token` y `POST /api/public/marketing/unsubscribe/:token`: baja inmediata en 1 clic (`unsubscribed_at = now()`).
  - `GET /api/public/webhooks/leads` y `POST /api/public/webhooks/leads`: verificación Meta/WhatsApp e ingesta autenticada idempotente de leads B2B (`MARKETING_WEBHOOK_VERIFY_TOKEN` / `MARKETING_WEBHOOK_SECRET`, `timingSafeEqual`, rate limit).
- Ampliar `services/api/src/modules/admin/admin.marketing.js` (manteniendo `/seo` y `/campaigns-summary` 100 % retrocompatibles):
  - `GET /overview`: métricas consolidadas de funnel de leads, piezas publicadas, posts programados, campañas enviadas y estado de variables (`senderDomainConfigured`, `firecrawlConfigured`, `webhookConfigured`).
  - `GET/POST/PATCH /content` + `POST /content/ai-generate`: fábrica de artículos bilingües e infografías estructuradas con búsqueda verificada opcional vía Firecrawl y citas reales.
  - `GET/POST/PATCH /social` + `POST /creative-director`: calendario social y generación creativa IA (posts, carruseles, guiones).
  - `GET/POST/PATCH /leads` + `GET /kam-assignees`: pipeline CRM B2B con aislamiento estricto por `assigned_kam_id` para `kam`/`customer_success`.
  - `GET/POST /email-campaigns` + `POST /email-campaigns/:id/send`: envío controlado por Resend (`MARKETING_FROM_EMAIL || FROM_EMAIL`) con lock optimista `status = 'draft'`, filtro `unsubscribed_at IS NULL` y cabecera `List-Unsubscribe`.
  - `GET/POST/PATCH /playbooks`: gestión y consulta de Playbooks GTM.
- Crear suite Jest `services/api/tests/modules/adminPhase5MarketingStudio.test.js`.

### Tarea 3: Frontend `ELVIA Marketing & GTM Studio` + Conexión Viva a `Biblioteca` e `Infografias` (`apps/web/`)
- Crear renderer seguro reutilizable `apps/web/src/components/marketing/InfographicCardView.jsx` (renderiza `infographic_spec` en React/SVG y permite exportar a PDF con `generarPdf`).
- Conectar `apps/web/src/pages/Biblioteca.jsx` y `apps/web/src/pages/Infografias.jsx` a `GET /api/public/content` para mostrar artículos e infografías publicados desde el estudio (respetando el idioma activo `es`/`en` y conservando el catálogo estático base).
- Rediseñar `apps/web/src/components/admin/tabs/MarketingTab.jsx` en una suite accionable con 5 sub-vistas (adaptadas automáticamente según `marketing:manage` vs `marketing:view_assigned`):
  1. **Funnel & Campañas**: KPIs ejecutivos, embudo de conversión, estado de integraciones y adopción por cliente.
  2. **Fábrica Editorial (Biblioteca e Infografías)**: generador IA con citas verificadas, editor bilingüe, vista previa de infografía + descarga PDF y botón Publicar/Archivar en 1 clic.
  3. **Calendario Social & Director Creativo IA**: generador de copys/carruseles/guiones y tablero de programación por canal/estado.
  4. **CRM de Leads B2B**: alta de prospectos, filtro por etapa, cambio rápido de etapa/notas y asignación a KAM.
  5. **Email B2B, Playbooks GTM & SEO**: redactor y envío real de campañas comerciales con vista de destinatarios elegibles, biblioteca interactiva de Playbooks GTM (copiar guion en 1 clic) y configuración SEO.
- Crear suite Vitest `apps/web/src/components/admin/tabs/Phase5MarketingStudio.test.jsx`.

### Tarea 4: Verificación Integral, Documentación Viva, PR #54 y Auditoría `@claude`
- Actualizar `docs/superpowers/HANDOFF_ACTUAL.md`, `docs/superpowers/ESTADO_REFACTOR.md`, `CLAUDE.md` y `AGENTS.md`.
- Correr suites completas (`npm run check`, `npm test`, `npx vitest run`, `npm run build`, `git diff --check`).
- Abrir PR #54 (`--base main`, stack `#50 → #51 → #52 → #53 → #54`) y ejecutar auditoría `@claude`.
