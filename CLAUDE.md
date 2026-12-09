# ELVIA — Guía de Arquitectura y Reglas de Desarrollo

## Misión y Producto
ELVIA es una plataforma SaaS **B2B multi-tenant** de acompañamiento en transición laboral (outplacement y carrera) para Hispanoamérica (LATAM + USA Hispano). Combina mentoría estratégica asistida por IA con herramientas de alto impacto (Gerente de Búsqueda, Factoría de CV Harvard Standard ATS-Friendly, LinkedIn® Pro, Simulador de Entrevistas y Portal Corporativo de RRHH).

- **Prioridad #1**: Confidencialidad, aislamiento multi-tenant y seguridad de datos de candidatos y empresas cliente.
- **Tono de producto**: Español neutro pero cercano, profesional, empático y sin frialdad corporativa.
- **Branding e Identidad Visual (`DESIGN.md`)**: Usar siempre `ELVIA` (sin símbolo `®` mientras no sea marca registrada) y `LinkedIn® Pro` (cero `Optima`). Toda la plataforma utiliza **`Elms Sans` variable (`100..900` + `ital`)** y sigue `DESIGN.md` ("Calma Ejecutiva y Claridad Humana": superficies luminosas `#FAF9F6`/`#F4F8FB`/`#FFFFFF`, tinta `#0B1F36`, arco `#00B4B8`, ergonomía *Mobile-First* `≥48px`, SVGs vectoriales y cero patrones *vibecoding* como `<Sparkle />`, orbes neón o titulares partidos fluorescentes).

---

## Estructura del Monorepo
- `apps/web/` — Frontend SPA (**Vite + React + Tailwind CSS**, **Node 24** / npm 11 por compatibilidad de `@rollup/rollup-linux-x64-gnu` en CI).
  - `src/features/*/` — Módulos por dominio (`api.js` encapsula toda llamada a Supabase/backend; **0 llamadas `supabase.from(...)` directas en `src/pages/`**).
  - `src/i18n/` — Configuración `react-i18next` con **14 namespaces bilingües (`es`/`en`)** verificados por paridad y neutralidad en `src/context/LocaleContext.test.jsx`.
  - `src/context/LocaleStore.js` & `LocaleContext.jsx` — Precedencia híbrida de idioma (tenant lock → `profiles.preferred_locale` → `localStorage` → `companies.default_locale` → navegador `es` / US Hispanic → `/api/public/locale` → `'es'`). Mantener `LocaleStore.js` desacoplado de contexts de Supabase para compatibilidad de tests aislados.
  - `src/routes/registry.jsx` — Registro único de rutas (separando login de participantes vs `/empresas/:slug/hr` y `/acceso-empresas`).
  - `src/utils/pdf.js` — Helper único de generación PDF client-side con `html2pdf.js` (snapshot DOM→canvas→PDF, NO `pdf-lib`).
- `services/api/` — Backend REST (**Node.js 22 LTS + Express**, desplegado en Railway).
  - `src/modules/` — Módulos por dominio (`tenancy`, `hr`, `admin`, `cv`, `interview`, `linkedin`, `jobs`, `mentor`).
  - `src/platform/ai/` — Capa única de IA (`policy.js`, `complete.js`, `context.js`, `providers/`, `cost/`, `shared/pii.js`, `shared/spanishNeutral.js`) con propagación `X-ELVIA-Locale` (`aiContext.js`, `locale` no enumerable en ALS), reglas estrictas de español neutro (`tú`, sin voseo) e inglés corporativo neutro, y voz bilingüe Google Chirp 3 HD (`es-US` / `en-US`) en `interview.tts.js`.
  - `src/platform/email/` — Plantillas corporativas co-brandeables y bilingües (`es`/`en`) vía Resend (`tenancy.js`, `transactional.js`).
  - `src/middleware/` — `auth.js`, `requireAdmin.js`, `requireStaffPermission.js`, `requireMFA.js`, `auditAdmin.js`, `aiContext.js`.
- `supabase/migrations/` — Migraciones PostgreSQL + RLS + triggers de seguridad + RPCs `SECURITY DEFINER` de licencias + `pg_cron`.
- `packages/` — Paquetes compartidos del monorepo.
- `docs/superpowers/` — Documentación viva y arquitectura: **`HANDOFF_ACTUAL.md` (fuente canónica vigente — leer al inicio de nuevas sesiones)**, `ESTADO_REFACTOR.md`, `AI_LAYER_MAPPING.md`, `SERVICE_ROLE_AUDIT.md`.

---

## Stack e Infraestructura
- **Frontend**: Cloudflare Pages en Producción (`https://elvia.lat`, proyecto `elvia-prod`, `apps/web/public/_headers` con CSP estricta, HSTS y headers OWASP; Node 24) y Netlify en Staging/Previews (`https://elvialat.netlify.app`, `netlify.toml`); sin Microsoft Clarity.
- **Backend**: Railway (`ELVIA-PROD` en Producción `https://elvia-production-3c91aa6d.up.railway.app` y `ELVIA-REFACT` en Staging; Node 22, Express, `helmet`, `express-rate-limit`).
- **Base de datos / Auth / Storage**: Supabase (PostgreSQL con RLS, Supabase Auth con TOTP MFA).
- **Correo transaccional**: Resend (SPF/DKIM/DMARC en `elvia.lat`).
- **Seguridad perimetral**: Cloudflare (DNS, WAF/Turnstile anti-bot, Web Analytics sin cookies/PII).
- **IA Engine**: Anthropic Claude (`claude-sonnet-4-6` y `claude-haiku-4-5-20251001`) vía `services/api/src/platform/ai/`.
  - **PII-Lock estructural**: toda tarea con PII (`piiLock: true`) está bloqueada a Claude en código.
  - **Producción B2B / Enterprise**: configurar `AI_NONPII_PROVIDER=claude` para operar **100% en Anthropic Claude** (cero egreso a DeepSeek).

---

## Reglas de Seguridad e Invariantes (Obligatorias)
1. **Aislamiento Multi-Tenant**:
   - Las rutas HR operan vía `modules/tenancy/tenancy.client.js` (`service_role` + `tenantQuery(db, companyId)`). Nunca ejecutar queries de negocio HR sin `tenantQuery` ni sin validar el `company_id` del usuario autenticado (`requireTenantContext`).
   - En PostgreSQL, los triggers de `20261129000000_guard_privileged_profile_columns.sql` impiden que un usuario `authenticated` modifique `is_admin`, `role`, `company_id`, `suspended`, `plan`, `plan_expires_at` o `free_trial_expires_at` en `profiles` o columnas privilegiadas en `administrators`. Jamás debilitar estos triggers ni abrir policies `UPDATE` sin guard.
   - El panel de RR. HH. consulta métricas agregadas mediante `/api/contracts/hr` y `/api/program/hr/*`, e incluye Triage Inteligente L1 con IA (`/api/program/hr/support/triage`) e hilos de soporte aislados por `tenantQuery` filtrando estrictamente `is_internal = false` (las notas internas de staff en `company_support_messages` jamás se exponen a RR. HH.). Super Admin configura cupos, vigencia contractual, responsable KAM y plazos en `company_contracts` e idioma del tenant (`default_locale`, `allow_user_locale_override`). Las RPCs de licencias y referidos B2B (`reserve_company_license`, `record_company_invitation_sent`, `activate_company_license`, `approve_company_referral`) operan con `SECURITY DEFINER`, `SET search_path = ''` y acceso exclusivo a `service_role`. La activación usa días calendario (10 por defecto) y la vigencia de uso parte del alta (90 días por defecto).
   - Endpoints sensibles de Admin y Portal HR deben mantener `Cache-Control: no-store` en servidor y `cache: 'no-store'` en cliente para evitar lecturas obsoletas al refrescar.
2. **MFA, RBAC Interno y Auditoría SOC 2**:
   - Rutas HR/B2B protegidas con `auth`, `requireRole(...)`, `requireTenantContext` y `requireMFA`.
   - El Centro de Control interno (`/admin`, con redirección de `/admin/kam` → `/admin`) unifica **6 roles activos** en `public.administrators`: `super_admin`, `kam`, `customer_success`, `support`, `marketing` y `finance`. Los permisos se gobiernan mediante `staffPermissions.js` (espejo backend/frontend) y el middleware `requireStaffPermission(...)`. El rol `super_admin` jamás se otorga desde formularios web (`MANAGEABLE_STAFF_ROLES` lo excluye), ningún miembro puede auto-modificar su rol/estado, y cuando opera `kam` el backend filtra obligatoriamente por `company_contracts.kam_id = req.user.id`.
   - La auditoría de plataforma y tenants se registra en `public.platform_audit_logs` (`append-only`, protegida por trigger PostgreSQL `trg_platform_audit_logs_immutable` contra `UPDATE` y `DELETE`) vía `audit.service.js`, hasheando emails/IPs con SHA-256 y redactando secretos.
   - Rutas administrativas soportan `requireSuperAdminMFA` (activar con `REQUIRE_SUPER_ADMIN_MFA=true` una vez enrolado TOTP mediante el asistente `"Mi Seguridad (2FA)"`).
3. **Protección PII y Sanitización**:
   - Cero PII en logs, telemetría o analítica (hashear emails con SHA-256 en auditoría GDPR).
   - `sanitizarContactoAlucinado` (`services/api/src/platform/ai/shared/pii.js`) elimina emails, URLs y teléfonos alucinados por IA no presentes en el CV fuente.
   - Validar URLs de redirección/enlaces con `new URL(rawUrl).origin` contra whitelist exacta (nunca `.startsWith()`).
   - En frontend, sanitizar HTML dinámico con `DOMPurify` (o renderizar JSON estructurado en React como en `InfographicCardView.jsx` sin `dangerouslySetInnerHTML`). Las campañas comerciales de `ELVIA Marketing & GTM Studio` exigen MFA (`verifyAal2`) y `PUBLIC_API_URL` configurada, operan exclusivamente sobre `marketing_b2b_leads` con `unsubscribed_at IS NULL` y baja RFC 8058 mutante solo en `POST` (jamás sobre `profiles` / candidatos B2B), y el webhook `/api/public/webhooks/leads` (JSON normalizado vía relay Make/Zapier/n8n con `X-ELVIA-Webhook-Secret`) opera *fail-closed* con comparación `timingSafeEqual`.
   - Retención de resultados de CV: purga automática a 180 días (`purge_expired_cv_results()` vía `pg_cron` y respaldo cron `/api/admin/cron/purge-expired-cvs`).
4. **Estabilidad y Costos**:
   - Límite diario por usuario/plan (AI Hard Cap), ledger unificado de costos LLM + voz TTS (`chirp-3-hd` / `tts-1`) en `platform/ai/cost/`, presupuestos mensuales con alertas idempotentes (`ai_cost_budgets`, 70%/90%/100%) y aislamiento estricto de variables financieras contractuales (`revenue:view` / `revenue:manage`, fuera de `company_portfolio`).
   - **Aviso obligatorio de costos antes de ejecutar o activar herramientas de pago**: antes de activar, modificar o invocar cualquier workflow de CI, modelo LLM o API externa con costo (Anthropic API, Google Cloud TTS/Veo, Firecrawl, Resend, Supabase), **informar primero al usuario el modelo exacto, costo/riesgo estimado y tope duro, y esperar aprobación explícita**. Cero llaves de revisión LLM pagas en GitHub Actions; la auditoría automatizada en PR corre a costo **\$0** mediante `npm audit --omit=dev`, `Semgrep CE` offline (`.semgrep/elvia-security.yml`, `--metrics=off`) y `Gitleaks` open-source, complementado con auditoría IA local cuando se requiera.
   - Paginación sistemática con `.range()` en backend y `sessionStorage` para flujos críticos (Password Recovery).
   - Nunca exponer `err.message` crudo al cliente en errores `5xx`.
5. **Protocolo Seguro de Uso de Supabase MCP**:
   - Restringir el uso del servidor MCP de Supabase exclusivamente al entorno de Staging (`ELVIA LAT Ref`, `evkxbvrbncbtpyvirzee`), únicamente para inspección estructural/advisors (`information_schema`, políticas RLS, triggers, conteos agregados sin PII) y aplicación de migraciones previamente versionadas en `supabase/migrations/` (`Git-first`).
   - Prohibido consultar filas con PII de candidatos/clientes o ejecutar mutaciones sobre Producción (`ELVIA LAT`, `rmzcjvahdriunedyylbe`) sin autorización explícita del usuario.

---

## Comandos de Verificación y Flujo de Trabajo

### Windows PowerShell (Obligatorio)
- **Chaining**: NUNCA usar `&&`. Usar siempre `;` para comandos secuenciales.
  - Correcto: `git add . ; git commit -m "..."`

### Verificación antes de cualquier PR o merge
- Backend (`services/api`, Node 22):
  - `cd services/api ; npm run check ; npm test ; npm audit --omit=dev`
- Frontend (`apps/web`, Node 24 en CI):
  - `cd apps/web ; $env:VITE_SUPABASE_URL=''; $env:VITE_SUPABASE_ANON_KEY=''; npx vitest run ; npm run build ; npm audit --omit=dev`
- Aislamiento multi-tenant (solo manual contra staging, nunca en CI):
  - `cd services/api ; npm run test:isolation`

### Reglas Git, PRs y Documentación Continua (Obligatorio)
- Trabajar siempre en ramas de feature/fix y abrir Pull Request hacia `main` (nunca push directo a `main` en producción).
- No subir documentación confidencial de clientes/licitaciones al repositorio.
- **Documentación obligatoria en cada PR**: antes de abrir o fusionar cualquier PR, actualizar `docs/superpowers/HANDOFF_ACTUAL.md` con el detalle técnico de lo ejecutado (resumen, rutas/módulos, migraciones SQL, endpoints, variables de entorno, decisiones y pendientes), actualizar `docs/superpowers/ESTADO_REFACTOR.md` si cambian hitos o pruebas, y mantener `CLAUDE.md` actualizado en el repositorio (junto con su espejo local `AGENTS.md`, ignorado en `.gitignore`) cuando cambie la arquitectura, reglas o invariantes.
- **Continuidad entre sesiones**: al iniciar una nueva sesión de trabajo operativo o funcional sobre el repositorio, leer `docs/superpowers/HANDOFF_ACTUAL.md` para retomar contexto actualizado sin duplicar análisis.

### Optimización de Tokens y Delegación por Modelo (Subagentes)
- El modelo principal seleccionado por el usuario se reserva para decisiones de arquitectura, migraciones SQL, seguridad multi-tenant, revisión crítica e integración final.
- Al delegar subtareas mediante subagentes (`invoke_subagent`), seleccionar explícitamente el nivel de modelo según la complejidad para optimizar créditos y latencia:
  - `flash_lite`: búsquedas en el repositorio, lecturas de contexto amplio, verificaciones mecánicas y mapeo de archivos.
  - `flash`: implementación de componentes UI acotados, ajustes de estilos/copy, generación de tests rutinarios y navegación/QA en `browser`.
  - `pro` (o `inherit` si el principal ya es equilibrado/alto): únicamente para depuración compleja, diseño de seguridad/RLS o lógica de negocio crítica.
- Evitar releer archivos completos cuando baste un rango de líneas (`StartLine`/`EndLine`) o `Select-String`, y trabajar en entregas incrementales sin refactorizaciones innecesarias.
