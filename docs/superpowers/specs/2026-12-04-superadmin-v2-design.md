# ELVIA — Rediseño Integral del Centro de Control (Super Admin 2.0)

> **Fecha:** 2026-12-04
> **Estado:** Diseño validado — Fase 1 lista para planificación e implementación
> **Alcance:** Visión Maestra (5 Fases / 14 Módulos) + Especificación Técnica Detallada de Fase 1

---

## 1. Contexto y Diagnóstico de la Situación Actual

El panel administrativo actual (`apps/web/src/pages/Admin.jsx` y `apps/web/src/components/admin/layout/AdminSidebar.jsx`) evolucionó a partir de un prototipo híbrido B2C/B2B y presenta seis limitaciones estructurales que impiden escalar ELVIA como plataforma SaaS B2B de clase mundial:

1. **Navegación plana de 15 pestañas mezcladas (`TABS_B2C`)**: combina módulos corporativos vigentes con vistas B2C pausadas (`Suscripciones`, `Lista de Espera`), vistas huérfanas (`Cohort Telefónica`, `Conocimiento`) y referencias obsoletas (`ELVIA` con símbolo `®` no registrado en `Admin.jsx` y enlace a Microsoft Clarity en `MarketingTab.jsx`).
2. **Carga inicial no escalable en el navegador**: `Admin.jsx` ejecuta `db.from('profiles').select('*')` sin paginación junto con consultas B2C (`waitlist`, `landing_stats`, `landing_events`) al montar el panel, lo cual choca contra el tope de 1,000 filas de PostgREST y degrada el tiempo de apertura.
3. **Silos de acceso para el equipo interno**: `Admin.jsx` redirige a `marketing` y `kam`/`support` fuera del layout principal hacia pantallas aisladas (`MarketingWorkspace.jsx` y `KamAccounts.jsx`), mientras que en backend `requireAdmin.js` bloquea todo rol distinto de `super_admin` en las rutas administrativas generales y `admin.team.js` solo permite invitar `kam` y `marketing`.
4. **Módulo de Configuración obsoleto (`SystemTab.jsx`)**: combina un health-check superficial con dos scripts SQL manuales de emergencia (`ALTER TABLE profiles...` y `CREATE TABLE promo_codes`) que contradicen el flujo actual de migraciones versionadas en `supabase/migrations/`.
5. **Auditoría dividida e incompleta**: `auditAdmin.js` escribe mutaciones HTTP crudas en `admin_audit_log` (incluyendo correo e IP sin hashear en el esquema heredado), mientras que `AuditTab.jsx` consulta únicamente `tenant_audit_log` (6 eventos B2B), dejando sin visibilidad ni garantías de inmutabilidad las acciones críticas de plataforma.
6. **Ausencia de modelo financiero y de gestión operativa**: `company_contracts` carece de variables monetarias para medir Revenue/P&L, `B2BSupportTab.jsx` no ofrece filtrado de primer nivel ni hilo de atención con SLA, y `AiCostTab.jsx` aún no desglosa por modelo/TTS ni emite alertas de presupuesto.

---

## 2. Hoja de Ruta Maestra (Descomposición en 5 Sub-Proyectos)

Para entregar valor continuo en producción mediante PRs acotados y seguros, el rediseño completo de los 14 puntos requeridos se estructura en **5 fases incrementales**:

| Fase | Sub-proyecto | Entregables principales |
|---|---|---|
| **Fase 1** *(Este spec)* | **Fundación del Control Center, Limpieza B2C, RBAC Interno, Plataforma/2FA y Audit Log SOC 2** | Menú agrupado en 5 dominios (manteniendo `Franquicias` visible), archivo limpio de `Suscripciones` y `Lista de Espera` en `legacy-b2c/`, reubicación de `Cohortes` → `Empresas` y `Conocimiento IA` → `Plataforma`, eliminación de carga masiva en `Admin.jsx`, RBAC unificado para **6 roles internos**, asistente TOTP 2FA propio y **Audit Log unificado `append-only`**. |
| **Fase 2** | **Pulso Ejecutivo Global, Empresas 2.0, Usuarios/Reportes y Referidos HR** | Nuevo `Dashboard` global y por rol con alertas accionables; `Empresas 2.0` con Customer Health Score, fechas de renovación y checklist de onboarding; motor paginado server-side de `Usuarios` con filtros multicriterio y constructor de reportes CSV/Excel auditados; evolución de `Códigos` al programa **HR Champions** (cupos de cortesía por referido B2B). |
| **Fase 3** | **FinOps: Módulo de Revenue (Contratos, OPEX, P&L) y Costo IA 2.0 con Alertas** | Extensión financiera de contratos (valor, moneda, conversión USD, estado de cobro, fechas), registro de gastos operativos (manuales y recurrentes), estado de resultados en tiempo real (MRR/ARR, Cuentas por Cobrar, Margen Bruto por Empresa cruzado con costo IA, EBITDA) y monitoreo LLM + Google Chirp 3 HD con presupuestos y alertas automáticas (70% / 90% / 100%). |
| **Fase 4** | **Soporte Inteligente End-to-End (Triage L1 con IA en Portal HR + Helpdesk L2)** | Selector obligatorio de motivo en Portal HR con deflexión instantánea mediante **Agente Soporte L1 IA** para dudas operativas; creación estructurada de tickets para fallas técnicas, errores de datos o contratos; bandeja Helpdesk L2 en Super Admin con prioridad, SLA, asignación de analista, hilo de respuesta por email vía Resend, notas internas y copiloto IA. |
| **Fase 5** | **`ELVIA Marketing & GTM Studio` conectado a Super Admin** | Suite dedicada con Dashboard de funnel B2B, Fábrica de Biblioteca e Infografías editoriales HTML/SVG/PDF alimentadas por investigación verificada con citas (Firecrawl / fuentes fidedignas), Calendario de Redes Sociales, CRM ligero de Leads (webhook Meta / WhatsApp Cloud API), Email Marketing comercial en subdominio dedicado, Playbooks GTM y **Agente Director Creativo B2B**. |

---

## 3. Especificación Técnica Detallada — Fase 1

### 3.1 Nueva Arquitectura de Navegación y Limpieza de Deuda (`apps/web`)

1. **Agrupación en 5 Bloques Ejecutivos (`AdminSidebar.jsx`)**:
   Cada usuario autenticado en `/admin` visualiza el mismo layout ejecutivo, mostrando únicamente los bloques que contengan al menos un módulo permitido para su rol:
   - **Pulso Ejecutivo**:
     - `overview` — **Dashboard**
   - **Clientes y Talento**:
     - `b2b` — **Empresas** (incorpora sub-pestaña interna **Cohortes**, migrando y renombrando `CohortTab.jsx` sin referencias a clientes específicos).
     - `franquicias` — **Franquicias** (se mantiene visible para evolución posterior).
     - `users` — **Usuarios**
     - `soporte-b2b` — **Soporte**
   - **Crecimiento y Marca**:
     - `marketing` — **Marketing Hub** (se retira el enlace obsoleto a Microsoft Clarity y las plantillas estáticas con `setTimeout`, dejando gestión SEO real y vista de campañas por cliente lista para conectar con Fase 5).
     - `codigos` — **Códigos**
   - **FinOps y Rentabilidad**:
     - `revenue` — **Revenue y P&L** (vista fundacional conectada a permisos `revenue:view` lista para el motor completo de Fase 3).
     - `ai-cost` — **Costo IA**
   - **Gobernanza y Plataforma**:
     - `team` — **Equipo ELVIA**
     - `audit` — **Audit Log**
     - `sistema` — **Plataforma** (incorpora sub-pestaña **Conocimiento IA** migrada desde `KnowledgeTab.jsx`).

2. **Archivo Limpio de Módulos B2C**:
   - Se trasladan `SubscriptionsTab.jsx` y `WaitlistTab.jsx` a `apps/web/src/legacy-b2c/` junto con un `README.md` que documenta las tablas (`subscriptions`, `waitlist_leads`, `landing_stats`, `landing_events`) y pasos para reactivarlos cuando inicie la línea B2C.
   - En `Admin.jsx` se eliminan las peticiones de arranque a `/api/waitlist`, `landing_stats`, `landing_events` y `profiles.select('*')`. Cada pestaña carga únicamente sus propios datos bajo demanda con `cache: 'no-store'`.
   - Se corrigen todas las apariciones residuales de `ELVIA` con símbolo `®` en `Admin.jsx` y componentes administrativos.
   - La ruta `/admin/kam` en `apps/web/src/routes/registry.jsx` redirige limpiamente a `/admin` preservando sesión y compatibilidad con marcadores existentes.

---

### 3.2 Sistema RBAC Unificado para los 6 Perfiles Internos

1. **Roles Canónicos en `public.administrators`**:
   - `super_admin`: Dirección / Control total.
   - `kam`: Key Account Manager (gestión comercial y operativa de su cartera asignada).
   - `customer_success`: Adopción, seguimiento de cohortes, satisfacción y salud transversal de clientes.
   - `support`: Analista de Soporte Nivel 2, diagnóstico de usuarios, salud técnica y base de conocimiento IA.
   - `marketing`: Adquisición, campañas, SEO, contenido y códigos promocionales.
   - `finance`: Finanzas / RevOps (contratos en lectura comercial, Revenue/P&L y monitoreo de Costo IA).

2. **Matriz de Capacidades Compartida (`STAFF_PERMISSIONS`)**:
   Definida de forma idéntica en `services/api/src/modules/identity/staffPermissions.js` y `apps/web/src/features/staff/permissions.js`:

   | Capacidad | `super_admin` | `kam` | `customer_success` | `support` | `marketing` | `finance` |
   |---|:---:|:---:|:---:|:---:|:---:|:---:|
   | `dashboard:view` | Sí | Sí | Sí | Sí | Sí | Sí |
   | `companies:view_all` | Sí | No *(solo cartera)* | Sí | Sí *(lectura técnica)* | No | Sí *(lectura contratos)* |
   | `companies:view_assigned` | Sí | Sí | Sí | Sí | No | Sí |
   | `companies:manage_assigned` | Sí | Sí | Sí *(seguimiento)* | No | No | No |
   | `companies:manage_all` | Sí | No | No | No | No | No |
   | `cohorts:view` | Sí | Sí *(cartera)* | Sí *(todas)* | No | No | No |
   | `franchises:manage` | Sí | No | No | No | No | No |
   | `users:view` | Sí | No | Sí | Sí | No | No |
   | `users:manage` | Sí | No | No | Sí *(diagnóstico/reset)* | No | No |
   | `support:view` | Sí | Sí *(cartera)* | Sí *(todas)* | Sí | No | No |
   | `support:manage` | Sí | No | No | Sí | No | No |
   | `marketing:view_assigned` | Sí | Sí *(campañas de su cartera)* | Sí *(campañas de sus clientes)* | No | Sí | No |
   | `marketing:manage` | Sí | No | No | No | Sí | No |
   | `codes:view` | Sí | Sí | No | No | Sí | Sí |
   | `codes:manage` | Sí | Sí *(referidos HR)* | No | No | Sí | No |
   | `revenue:view` | Sí | No | No | No | No | Sí |
   | `revenue:manage` | Sí | No | No | No | No | Sí |
   | `ai_cost:view` | Sí | No | No | No | No | Sí |
   | `ai_cost:manage` | Sí | No | No | No | No | No |
   | `team:manage` | Sí | No | No | No | No | No |
   | `audit:view` | Sí | No | No | No | No | No |
   | `platform:health_view` | Sí | No | No | Sí | No | No |
   | `platform:knowledge_manage` | Sí | No | Sí | Sí | No | No |
   | `platform:config_manage` | Sí | No | No | No | No | No |

3. **Enforcement en Backend (`requireStaffPermission`)**:
   - `resolveAdminContext` en `services/api/src/modules/identity/identity.service.js` resuelve cualquier miembro activo (`is_active = true`) de `public.administrators` y adjunta `req.staffRole` y `req.staffPermissions`.
   - Nuevo middleware `requireStaffPermission(permission)` verifica la capacidad requerida:
     - Si el usuario no posee el permiso, responde `403` (`{ error: 'No tienes permisos para realizar esta acción.' }`) y registra automáticamente un evento `security.permission_denied` (`severity: 'warning'`) en `platform_audit_logs`.
   - En `services/api/src/modules/admin/admin.team.js`, se amplía el esquema Zod de perfiles gestionables a `['kam', 'customer_success', 'support', 'marketing', 'finance']` (manteniendo `super_admin` no otorgable desde formulario web por invariante de seguridad contra escalación lateral), e impidiendo que cualquier administrador modifique o desactive su propia cuenta (`req.user.id === req.params.id`).

---

### 3.3 Módulo `Plataforma` y Seguridad 2FA TOTP Propia

1. **Rediseño de `SystemTab.jsx` → `Plataforma`**:
   Se eliminan por completo los bloques estáticos de SQL (`SQL_COLUMNS`, `SQL_PROMO`) y se estructura en **3 pestañas internas filtradas por permiso**:
   - **Salud de Servicios y Cron** (`platform:health_view`):
     - Extiende `GET /api/admin/system-status` para reportar estado y detalles sin exponer secretos de: `Supabase DB` (latencia real), `Supabase Auth`, `Anthropic Claude` (indicando valor de `AI_NONPII_PROVIDER`), `Google Cloud TTS` (configuración Chirp 3 HD), `Resend`, `Sentry` y estado del job `purge-expired-cv-results` en `cron.job` / última corrida registrada si `pg_cron` está habilitado.
   - **Parámetros Globales y Preparación MFA** (`platform:config_manage`, exclusivo `super_admin`):
     - Configuración persistida en `landing_config` para valores operativos por defecto (`default_contract_license_days`, `default_contract_activation_days`, `maintenance_mode`).
     - Panel **Estado MFA del Equipo Interno**: consulta vía `supabaseAdmin.auth.admin.mfa.listFactors` (o verificación por usuario interno) qué integrantes de `administrators` ya cuentan con TOTP verificado e informa si `REQUIRE_SUPER_ADMIN_MFA` está activo en el entorno.
   - **Conocimiento IA (`elvia_knowledge`)** (`platform:knowledge_manage`):
     - Integra el cargador de documentos PDF/TXT/MD y bitácora de ingestión de `KnowledgeTab.jsx`, protegiendo `/api/admin/knowledge/*` con `requireStaffPermission('platform:knowledge_manage')`.

2. **Asistente Global `"Mi Seguridad (2FA)"` en `AdminLayout.jsx`**:
   - Accesible desde la barra superior para **los 6 roles internos**.
   - Permite consultar si la sesión actual está en `AAL2`, enrolar un nuevo autenticador TOTP mostrando código QR + clave secreta manual (`db.auth.mfa.enroll({ factorType: 'totp' })`), confirmar el código de 6 dígitos (`challenge` + `verify`) y registrar el evento `auth.mfa_enrolled` en auditoría.

---

### 3.4 Audit Log Unificado e Inmutable (Estándar SOC 2 / ISO 27001)

1. **Migración PostgreSQL (`supabase/migrations/20261205010000_superadmin_v2_phase1_rbac_and_audit.sql`)**:
   - **Actualización de `public.administrators`**:
     - Ajusta `administrators_role_check` a `CHECK (role IN ('super_admin', 'kam', 'customer_success', 'support', 'marketing', 'finance', 'billing', 'auditor'))` (manteniendo valores legacy en el `CHECK` por compatibilidad defensiva mientras la aplicación expone los 6 roles activos).
     - Recrea el trigger `provision_internal_staff` sobre `auth.users` con `WHEN (NEW.raw_app_meta_data->>'elvia_staff_role' IN ('super_admin', 'kam', 'customer_success', 'support', 'marketing', 'finance'))`, preservando `ON CONFLICT (id) DO UPDATE` y `GRANT EXECUTE ON FUNCTION public.provision_internal_staff() TO supabase_auth_admin, postgres, service_role` introducidos en `20261204040000_fix_team_and_allowlist_ops.sql`.
     - Actualiza `public.validate_company_contract()` para admitir responsables activos con rol en `('super_admin', 'kam', 'customer_success', 'support')`.
     - Preserva intactos los triggers de seguridad de `20261129000000_guard_privileged_profile_columns.sql`.
   - **Nueva tabla `public.platform_audit_logs` (`append-only`)**:
     ```sql
     CREATE TABLE public.platform_audit_logs (
       id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
       created_at timestamptz NOT NULL DEFAULT now(),
       actor_id uuid NULL,
       actor_role text NULL,
       company_id uuid NULL REFERENCES public.companies(id) ON DELETE SET NULL,
       category text NOT NULL CHECK (category IN ('auth', 'team', 'tenant', 'license', 'support', 'marketing', 'config', 'export', 'finance', 'security')),
       action text NOT NULL,
       severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
       target_type text NULL,
       target_id text NULL,
       metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
       http_method text NULL,
       http_path text NULL,
       status_code integer NULL,
       ip_hash text NULL
     );
     ```
   - **Índices y Blindaje de Inmutabilidad**:
     - Índices en `(created_at DESC)`, `(company_id, created_at DESC)`, `(category, created_at DESC)` y `(severity, created_at DESC)`.
     - `ENABLE ROW LEVEL SECURITY` + `REVOKE ALL ON public.platform_audit_logs FROM PUBLIC, anon, authenticated` + `GRANT SELECT, INSERT ON public.platform_audit_logs TO service_role` (sin `GRANT UPDATE` ni `DELETE`).
     - Trigger `trg_platform_audit_logs_immutable` (`BEFORE UPDATE OR DELETE`) que lanza excepción `ERRCODE = '42501'` (`'platform_audit_logs is append-only and cannot be modified or deleted'`).
   - **Backfill Inicial sin Pérdida Histórica**:
     - Copia en la misma migración los registros existentes de `public.tenant_audit_log` hacia `public.platform_audit_logs` mapeando `company_id`, `actor_id = user_id`, `category = 'tenant'`, `action`, `target_type = entity`, `target_id = entity_id::text` y sanitizando cualquier email en `metadata`.

2. **Servicio de Auditoría y Sanitización PII (`services/api/src/modules/admin/audit.service.js`)**:
   - Función `recordAuditEvent({ actorId, actorRole, companyId, category, action, severity, targetType, targetId, metadata, req, statusCode })`:
     - Sanitiza recursivamente `metadata`: cualquier clave o valor con formato de correo electrónico se transforma en `sha256:<hex_16>` usando `crypto.createHash('sha256')`; claves sensibles (`password`, `token`, `secret`, `authorization`) se redactan a `'[REDACTED]'`.
     - Hashea la IP del cliente (`ip_hash`) con un salt diario/estático sin almacenar nunca la IP cruda.
   - `auditAdmin.js` usa `recordAuditEvent` para registrar automáticamente toda mutación HTTP en `/api/admin/*` que no haya emitido ya un evento semántico explícito en el mismo request (`req._auditRecorded = true`), evitando duplicados.

3. **Endpoints y UI de `AuditTab.jsx`**:
   - `GET /api/admin/audit-log` (`requireStaffPermission('audit:view')`, `Cache-Control: no-store`): soporta filtros `category`, `severity`, `company_id`, `actor_role`, `action`, `from`, `to`, `limit` (máx. 100) y `offset` con `.range()`, devolviendo además contadores resumen de las últimas 24 horas (`total24h`, `critical24h`, `denied24h`).
   - `GET /api/admin/audit-log/export` (`requireStaffPermission('audit:view')`): genera descarga CSV UTF-8 BOM acotada a los filtros seleccionados (máx. 5,000 filas por exportación) y graba simultáneamente un evento `audit.exported` (`category: 'export'`, `severity: 'warning'`).
   - Nueva interfaz en `AuditTab.jsx`: tarjetas KPI de seguridad, barra de filtros combinables, tabla con badges semánticos de severidad/categoría, drawer lateral para inspeccionar el JSON de `metadata` y botón de exportación CSV.

---

## 4. Manejo de Errores, Seguridad e Invariantes

- **Cero exposición de detalles internos**: ningún endpoint nuevo o modificado devuelve `err.message` crudo en códigos `5xx`.
- **Anti-caché estricto**: todos los endpoints bajo `/api/admin/*` envían `Cache-Control: no-store` y el cliente consume con `cache: 'no-store'`.
- **Protección contra auto-bloqueo**: un `super_admin` no puede desactivar su propia cuenta ni cambiar su propio rol desde `PATCH /api/admin/team/:id`.
- **Aislamiento de cartera para `kam`**: cuando `req.staffRole === 'kam'` consulta empresas, cohortes, tickets o campañas asociadas, el backend filtra obligatoriamente por las empresas cuyo contrato en `company_contracts` tenga `kam_id = req.user.id`.
- **Protocolo Seguro de Supabase MCP (Regla en `AGENTS.md` / `CLAUDE.md`)**: el uso de `supabase_mcp` se restringe exclusivamente al entorno de Staging (`evkxbvrbncbtpyvirzee`), solo para inspección estructural/advisors (`information_schema`, políticas RLS, triggers, conteos agregados sin PII) y aplicación de migraciones previamente versionadas en `supabase/migrations/` (`Git-first`). Prohibido consultar filas con PII de candidatos/clientes o ejecutar mutaciones sobre Producción (`rmzcjvahdriunedyylbe`) sin autorización explícita.

---

## 5. Estrategia de Verificación y Pruebas (Fase 1)

1. **Backend (`services/api`)**:
   - `staffPermissions.test.js`: verifica la matriz exacta de los 6 roles, rechazo `403` fuera de matriz + escritura de `security.permission_denied`, y prevención de auto-desactivación en `admin.team.js`.
   - `auditService.test.js`: verifica redacción recursiva de secretos, hashing SHA-256 de correos/IPs, no duplicación con `auditAdmin.js` y registro de `audit.exported`.
   - `adminSystem.test.js`: verifica `GET /api/admin/system-status` y `Cache-Control: no-store`.
2. **Base de Datos (`ELVIA LAT Ref` vía MCP / migración)**:
   - Verificación en vivo de que `UPDATE` y `DELETE` sobre `public.platform_audit_logs` fallan con `42501` y que los 6 roles son aceptados por `administrators_role_check`.
3. **Frontend (`apps/web`)**:
   - `AdminSidebar.test.jsx`: comprueba que cada uno de los 6 roles ve exactamente sus bloques/pestañas permitidas (incluyendo `Franquicias` para `super_admin` y `Marketing Hub` en modo campañas asignadas para `kam` y `customer_success`, y cero pestañas `Suscripciones`/`Lista de Espera`).
   - Verificación completa: `npm run check ; npm test` en `services/api` y `npx vitest run ; npm run build` en `apps/web`.
