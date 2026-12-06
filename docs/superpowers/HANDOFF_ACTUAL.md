# ELVIA — Handoff Técnico y Operativo Actualizado

> **Documento vivo para continuidad entre sesiones y PRs.**
> Última actualización: **2026-12-05** · Commit base en `main`: `adf0abf` (PR #48 fusionado; PRs #50–#54 abiertos en cadena completando las 5 fases de Super Admin 2.0).
> Tracker histórico de hitos: [`ESTADO_REFACTOR.md`](ESTADO_REFACTOR.md) · IA: [`AI_LAYER_MAPPING.md`](AI_LAYER_MAPPING.md) · Auditoría `service_role`: [`SERVICE_ROLE_AUDIT.md`](SERVICE_ROLE_AUDIT.md).

---

## 1. Estado Ejecutivo (Dónde estamos)

La plataforma **ELVIA** opera como monorepo SaaS B2B multi-tenant (`apps/web` + `services/api` + `supabase/migrations`) en producción/staging con:

1. **Multilenguaje completo (`es` ↔ `en`, Fases 1–3 integradas en PRs #46, #47 y #48):**
   - Toda la interfaz web (14 namespaces en `apps/web/src/i18n/`), correos transaccionales/B2B (`services/api/src/platform/email/`), capa de IA (`services/api/src/platform/ai/`) y Simulador de Entrevistas (TTS Google Chirp 3 HD `es-US`/`en-US` + STT del navegador) soportan español neutro (`tú`) e inglés corporativo internacional neutro.
2. **Portal Corporativo B2B, Contratos KAM y Ciclo de Licencias (PRs #39–#45):**
   - Gestión de contratos (`company_contracts`), cartera KAM (`/admin/kam`), equipo interno ELVIA (`/api/admin/team`), responsables HR por cliente (`/api/admin/companies/:id/hr-admins`), carga CSV con columna `area` y BOM UTF-8, RPCs `SECURITY DEFINER` para alta/invitación/activación de licencias, separación estricta de login participante vs Portal HR, correos corporativos co-brandeados y panel ejecutivo HR con gráficos interactivos, reporte PDF, encuestas de seguimiento, tickets B2B y asistente ELVIA sin mención a "Super Admin".
3. **CI/CD y Auditoría Automatizada:**
   - GitHub Actions activo con `CI` (`API — lint & test`, `Web — build`), `Security Audit (report-only)`, `@claude` review bot a demanda (`claude.yml`) y previews de Netlify en cada PR hacia `main`.
   - Migraciones aplicadas en Supabase Staging (`ELVIA LAT Ref`, `evkxbvrbncbtpyvirzee`) hasta `20261205090000_harden_phase5_https_constraints.sql` (**pendiente aplicar `20261205010000`..`20261205090000` en Producción `ELVIA LAT` al fusionar PRs #50–#54**).
4. **Super Admin 2.0 — Fase 1 (Centro de Control Unificado, RBAC 6 Roles, Plataforma/2FA y Audit Log SOC 2):**
   - Hoja de ruta maestra de 5 fases documentada en [`specs/2026-12-04-superadmin-v2-design.md`](specs/2026-12-04-superadmin-v2-design.md) y Fase 1 ejecutada en [`plans/2026-12-04-superadmin-v2-phase1.md`](plans/2026-12-04-superadmin-v2-phase1.md): sidebar agrupado en 5 dominios (`Franquicias` activa; `Suscripciones` y `Lista de Espera` archivadas en `apps/web/src/legacy-b2c/`), matriz RBAC espejo para `super_admin`, `kam`, `customer_success`, `support`, `marketing` y `finance` (`requireStaffPermission`), asistente propio `"Mi Seguridad (2FA)"`, módulo `Plataforma` (salud real + preparación MFA + `Conocimiento IA`), sub-vista `Cohortes` integrada en `Empresas`, campañas por cliente en `Marketing Hub` (sin Clarity) y tabla `platform_audit_logs` inmutable (`append-only`) con exportación CSV UTF-8 BOM.
5. **Super Admin 2.0 — Fase 2 (Dashboard Ejecutivo 30d, Empresas 2.0 con Health Score, Constructor CSV de Usuarios y Referidos HR):**
   - Diseño en [`specs/2026-12-05-superadmin-v2-phase2-design.md`](specs/2026-12-05-superadmin-v2-phase2-design.md) y plan en [`plans/2026-12-05-superadmin-v2-phase2.md`](plans/2026-12-05-superadmin-v2-phase2.md): `OverviewTab` conectado a datos vivos de 30 días (licencias, actividad de CV/LinkedIn® Pro/eventos, SLA soporte, CSAT/recolocación, costo IA para `super_admin`/`finance` y **Alertas de Acción Inmediata**, filtrado por `kam_id` para `kam`); `Empresas 2.0` con vigencia contractual (`contract_starts_on`, `contract_ends_on`), **Health Score `0–100`** determinístico (Verde/Ámbar/Rojo) y **Checklist de Onboarding B2B** de 5 hitos; `Usuarios` con filtros multicriterio server-side y constructor CSV UTF-8 BOM anti-fórmulas (`email` restringido a `super_admin`, auditado como `users.exported`); y programa B2B **"HR Champions"** (`company_referrals` + RPC atómica `approve_company_referral` que acredita `+bonus_seats` en `company_contracts`, audita `referral.rewarded` y envía correo bilingüe vía Resend).
6. **Super Admin 2.0 — Fase 3 (FinOps: Revenue & P&L con OPEX/EBITDA + Costo IA 2.0 con Voz TTS y Presupuestos/Alertas):**
   - Diseño en [`specs/2026-12-05-superadmin-v2-phase3-design.md`](specs/2026-12-05-superadmin-v2-phase3-design.md) y plan en [`plans/2026-12-05-superadmin-v2-phase3.md`](plans/2026-12-05-superadmin-v2-phase3.md): extensión financiera multimoneda en `company_contracts` (aislada de `company_portfolio` para proteger confidencialidad ante roles operativos), libro OPEX `finance_expenses` (manual y clonación recurrente en 1 clic), Estado de Resultados en vivo en `RevenueTab.jsx` (MRR/ARR, Ingreso Reconocido, Cuentas por Cobrar/Vencidas, Margen Bruto por Empresa cruzado con Costo IA y EBITDA), telemetría automática de caracteres Google Cloud Chirp 3 HD (`chirp-3-hd`) y OpenAI TTS (`tts-1`) en `ai_usage`, desglose multidimensional en `AiCostTab.jsx` (tenant, modelo/voz, tarea y top usuarios anonimizados `Participante #xxxxxxxx` para `finance`) y presupuestos `ai_cost_budgets` con alertas automáticas idempotentes al `70%` / `90%` / `100%` vía Resend (`buildAiBudgetAlertEmail`) y cron `/api/admin/cron/check-ai-budgets`.
7. **Super Admin 2.0 — Fase 4 (Soporte Inteligente End-to-End: Triage L1 con IA en Portal HR + Helpdesk L2 con SLA, Hilos y Copiloto IA):**
   - Diseño en [`specs/2026-12-05-superadmin-v2-phase4-design.md`](specs/2026-12-05-superadmin-v2-phase4-design.md) y plan en [`plans/2026-12-05-superadmin-v2-phase4.md`](plans/2026-12-05-superadmin-v2-phase4.md): selector obligatorio de categoría en Portal RR. HH. (`ProgramTools.jsx`, `es`/`en` en `hrPortal.json`), agente **Deflector L1 con IA** (`POST /api/program/hr/support/triage`, `TASKS.SUPPORT_L1_TRIAGE` en Claude Haiku con `piiLock: true`, `neutralSpanish: true` y regla anti-`"Super Admin"`), hilos conversacionales en `company_support_messages` con aislamiento multi-tenant (`tenantQuery` + trigger PostgreSQL `trg_support_message_tenant_match`) y filtro estricto `is_internal = false` para RR. HH., y **Helpdesk Corporativo L2** en `B2BSupportTab.jsx` con SLA en tiempo real (`urgent` 4h, `high` 8h, `normal` 24h, `low` 48h), asignación de analista (`assigned_to`), envío de respuestas bilingües por correo (`buildSupportReplyEmail`), notas internas privadas (`is_internal = true`) y **Copiloto IA L2** (`POST /api/program/admin/tickets/:id/copilot`, `TASKS.SUPPORT_L2_COPILOT`).
8. **Super Admin 2.0 — Fase 5 (`ELVIA Marketing & GTM Studio`):**
   - Diseño en [`specs/2026-12-05-superadmin-v2-phase5-design.md`](specs/2026-12-05-superadmin-v2-phase5-design.md) y plan en [`plans/2026-12-05-superadmin-v2-phase5.md`](plans/2026-12-05-superadmin-v2-phase5.md): suite operativa de 5 áreas en `MarketingTab.jsx` (`admin.marketing.js` + `routes/public.js`): **Funnel & Campañas B2B**; **Fábrica Editorial** conectada en vivo vía `GET /api/public/content` a `/biblioteca` e `/infografias` con infografías estructuradas React/SVG exportables a PDF (`InfographicCardView.jsx`), búsqueda verificada opcional con Firecrawl (`FIRECRAWL_API_KEY`) y `TASKS.MARKETING_CONTENT_FACTORY` en Claude Sonnet (`piiLock: true`); **Calendario Social & Agente Director Creativo B2B** (`TASKS.MARKETING_CREATIVE_DIRECTOR`); **CRM Ligero de Leads B2B** (`marketing_b2b_leads`) con aislamiento por `assigned_kam_id` y webhook autenticado *fail-closed* Meta/WhatsApp (`GET/POST /api/public/webhooks/leads`, `MARKETING_WEBHOOK_SECRET` / `MARKETING_WEBHOOK_VERIFY_TOKEN`); **Campañas de Email Comercial B2B** exclusivas sobre `marketing_b2b_leads` con `unsubscribed_at IS NULL`, remitente dedicado (`MARKETING_FROM_EMAIL`), bloqueo optimista anti-doble envío y baja RFC 8058 en 1 clic (`/api/public/marketing/unsubscribe/:token`); y **Playbooks GTM** pre-sembrados.

---

## 2. Regla Obligatoria de Documentación por PR

A partir del **2026-12-04**, todo PR hacia `main` debe incluir en el mismo PR la actualización documental correspondiente:

1. **Actualizar este archivo (`docs/superpowers/HANDOFF_ACTUAL.md`):**
   - Agregar una fila en la sección **§9 Registro de Cambios por PR**.
   - Actualizar rutas, migraciones, endpoints, variables de entorno, decisiones de producto y lista de pendientes si cambiaron.
2. **Actualizar [`ESTADO_REFACTOR.md`](ESTADO_REFACTOR.md)** cuando cambien hitos mayores o conteos/comandos de pruebas.
3. **Mantener [`AGENTS.md`](../../AGENTS.md) y [`CLAUDE.md`](../../CLAUDE.md) sincronizados** cuando cambien invariantes de seguridad, arquitectura de módulos, reglas de estilo/idioma o flujo operativo.

---

## 3. Historial Reciente Integrado en `main`

| PR | Commit | Alcance técnico principal |
|---|---|---|
| `#39` | `4db47b4` | Tabla `company_contracts`, cartera KAM, rutas `/api/contracts/*` y métricas privadas HR (`20261203010000_company_contracts.sql`). |
| `#40` | `b2ee964` | Operaciones de licencias gestionadas (`20261204010000`), equipo interno (`20261203040000`), vista `company_portfolio` (`20261204020000`) y seguimiento/soporte/feedback B2B (`20261204030000`). |
| `#41` | `bf96c22` | Fixes QA staging (11 puntos): trigger `provision_internal_staff` + FK admin/actor + columna `area` (`20261204040000`), CSV compatible Excel, múltiples HR admins, Turnstile en `LoginHR`, dashboard HR con gráficos/PDF, pestaña Soporte B2B en Admin y ajuste UX del bot ELVIA. |
| `#42` | `1aa5c62` | Remediación auditoría `@claude` PR #41 y recuperación de cuentas internas huérfanas en `admin.team.js`. |
| `#43` | `e8cc67c` | `20261204050000_security_definer_license_rpcs.sql` (resolución error `42501` en `auth.users`), lifecycle completo de responsables HR (`pendiente_activacion` → `activo`, suspender/reactivar/eliminar), emails co-brandeados y bloqueo `suspended` en `identity`. |
| `#44` | `e4ecd3c` | Botón Refresh sin caché (`Cache-Control: no-store`, `cache: 'no-store'`, `externalRefreshSignal`) en Super Admin/HR y español neutro estricto (`spanishNeutral.js`: `NEUTRAL_SPANISH_RULE` + `sanitizeVoseo`). |
| `#45` | `432b41a` | Correos con logo legible sobre cabecera `#0B1F36`, activación co-brandeada (`ManagedActivation.jsx`), ocultación del chatbot previo al alta en `ActivarCuenta`, visor + confirmación de contraseña en español y separación de Login Participantes (`/empresas/:slug/login`) vs Login HR (`/empresas/:slug/hr`, `/acceso-empresas`). |
| `#46` | `8ec9aab` | **i18n Fase 1:** migración `20261204060000_multilanguage_foundation.sql`, `LocaleContext.jsx` + `LocaleStore.js`, `GET /api/public/locale`, selector Super Admin/Perfil, `LanguageSwitch.jsx`, primeros 5 namespaces (`common`, `auth`, `activation`, `admin`, `profile`). |
| `#47` | `3bce571` | **i18n Fase 2:** 4 namespaces (`navigation`, `dashboard`, `career`, `hrPortal`), Sidebar, Dashboard, Onboarding, LandingEmpresa, Proyecto Laboral, Perfil completo, Portal HR y correos bilingües (`tenancy.js`, `transactional.js`). |
| `#48` | `adf0abf` | **i18n Fase 3:** 5 namespaces restantes (`cv`, `linkedin`, `interview`, `jobs`, `modules`), propagación `X-ELVIA-Locale` → `aiContext.js` → `complete.js`, `cv.js` con override explícito de idioma del documento, normalización de enums en `analizarEntornoEntrevista`, `/hr/assistant` bilingüe y Google Chirp 3 HD TTS (`en-US-Chirp3-HD-*`) + STT bilingüe. |

---

## 4. Arquitectura Multilenguaje (`es` / `en`)

### 4.1 Base de Datos (`20261204060000_multilanguage_foundation.sql`)
- **`public.companies`**:
  - `default_locale TEXT NOT NULL DEFAULT 'es' CHECK (default_locale IN ('es', 'en'))`
  - `allow_user_locale_override BOOLEAN NOT NULL DEFAULT true`
- **`public.profiles`**:
  - `preferred_locale TEXT CHECK (preferred_locale IS NULL OR preferred_locale IN ('es', 'en'))` (`NULL` = heredar tenant/navegador).
- **`public.company_portfolio`** (vista `security_invoker = true`, solo `service_role`): expone `default_locale` y `allow_user_locale_override` al panel Super Admin.

### 4.2 Precedencia Híbrida (`apps/web/src/context/LocaleStore.js` & `LocaleContext.jsx`)
Orden implementado en `resolveEffectiveLocale`:
1. Si existe contexto de tenant y `allow_user_locale_override === false` → **`companies.default_locale`**.
2. Preferencia explícita guardada del usuario (`profiles.preferred_locale`).
3. Preferencia manual en navegador (`localStorage` key `elvia_landing_lang`, evento `elvia-lang-change`).
4. `companies.default_locale` cuando hay contexto de tenant.
5. Idioma del navegador cuando es `'es'` (**regla US Hispanic**: navegador en español prevalece sobre IP en EE. UU.).
6. Geo-IP sin PII vía `GET /api/public/locale` (lee `CF-IPCountry` / `x-country` / `x-vercel-ip-country`; si país hispanohablante en `SPANISH_COUNTRIES` → `'es'`, en otro caso `'en'`; sin header de país usa `Accept-Language`).
7. Fallback final: `'es'`.

> **Regla crítica de arquitectura frontend:** `useLocale` y `LocaleReactContext` viven en `apps/web/src/context/LocaleStore.js` (sin importar `AuthContext`, `ProfileContext` ni `TenantContext`) para permitir imports seguros en componentes/tests aislados sin requerir variables `VITE_SUPABASE_*` ni providers completos. `LocaleContext.jsx` implementa `<LocaleProvider>` y re-exporta los helpers.

### 4.3 Namespaces i18n y Guardas Automatizadas
- Registrados en [`apps/web/src/i18n/index.js`](../../apps/web/src/i18n/index.js) (**14 namespaces**):
  `common`, `auth`, `activation`, `admin`, `profile`, `navigation`, `dashboard`, `career`, `hrPortal`, `cv`, `linkedin`, `interview`, `jobs`, `modules`.
- **Guardas automatizadas en [`apps/web/src/context/LocaleContext.test.jsx`](../../apps/web/src/context/LocaleContext.test.jsx):**
  - Paridad estructural del **100 % de claves** y placeholders `{{...}}` entre `locales/es/*.json` y `locales/en/*.json`.
  - Prohibición estricta en español de **voseo** (`podés`, `tenés`, `contás`, `necesitás`, `querés`, `elegí`, etc.), **vosotros**, marca no autorizada **`ELVIA®`** (excepto el atributo visual heredado testeado en `AvatarEntrevistador.test.jsx`) y referencias legacy a **`Optima`**.

### 4.4 Propagación en Backend, IA y Voz
- **Frontend → API:** [`apps/web/src/services/api.js`](../../apps/web/src/services/api.js), [`programApi.js`](../../apps/web/src/features/contracts/programApi.js) y [`useEntrevista.js`](../../apps/web/src/features/interview/useEntrevista.js) envían el header `X-ELVIA-Locale: es | en`.
- **Middleware y Contexto Async:** [`services/api/src/middleware/aiContext.js`](../../services/api/src/middleware/aiContext.js) lee `X-ELVIA-Locale` o `req.body.locale` y lo guarda vía `setAiLocale` en [`services/api/src/platform/ai/context.js`](../../services/api/src/platform/ai/context.js).
  - ⚠️ **`locale` se define con `Object.defineProperty(..., { enumerable: false })`** en el store de `AsyncLocalStorage` para no romper aserciones estrictas de `{ userId, tenant }` en tests del ledger de costos (`aiLedger.test.js`).
- **Motor `complete()` y Neutralidad ([`complete.js`](../../services/api/src/platform/ai/complete.js), [`spanishNeutral.js`](../../services/api/src/platform/ai/shared/spanishNeutral.js)):**
  - `EXTRACTION_ONLY_TASKS` (`CV_EXTRACT_PROFILE`, `LINKEDIN_EXTRAER`) mantienen extracción literal aunque la UI esté en inglés, salvo que se pase `locale` explícito.
  - Cuando `locale === 'en'` (y no es tarea de solo extracción), inyecta `NEUTRAL_ENGLISH_RULE` (inglés corporativo internacional neutro, preservando llaves JSON y tokens fijos de enum como `"excelente"`, `"bueno"`, `"mejorable"`, `"ok"`, `"atencion"`, `"mejorar"`).
  - Cuando `locale === 'es'` y `neutralSpanish` está activo (`HR_ASSISTANT`, `MENTOR_CHAT` o parámetro explícito), inyecta `NEUTRAL_SPANISH_RULE` y aplica `sanitizeVoseo()` sin alterar pretéritos en `-í` ni siglas como `VOS`.
  - En [`services/api/src/platform/ai/tasks/cv.js`](../../services/api/src/platform/ai/tasks/cv.js), las 7 tareas de generación/edición (`optimizeCV`, `matchCVtoJob`, `corregirProyectoLaboral`, `generarCarta`, `optimizarResumen`, `fusionarResumen`, `optimizarDescripcionExp`) pasan `locale` explícito para que el idioma elegido para el documento prevalezca sobre el idioma de UI.
  - En [`services/api/src/platform/ai/tasks/interview.js`](../../services/api/src/platform/ai/tasks/interview.js), `analizarEntornoEntrevista` normaliza posibles enums devueltos en inglés hacia los tokens canónicos esperados por `EntornoCoachCard.jsx`.
- **Asistente HR (`/api/program/hr/assistant`):** [`followup.routes.js`](../../services/api/src/modules/tenancy/followup.routes.js) genera system prompt en inglés o español neutro prohibiendo explícitamente usar el término `"Super Admin"` ante líderes de RR. HH.
- **Voz en Simulador (`interview.tts.js` / `useEntrevista.js`):**
  - Google Cloud TTS Chirp 3 HD selecciona `es-US-Chirp3-HD-{Aoede,Leda,Kore}` para `'es'` y `en-US-Chirp3-HD-{Aoede,Leda,Kore}` para `'en'`; STT Web Speech API cambia `recognition.lang` (`es-MX` ↔ `en-US`) y fallback TTS del navegador (`es-*` ↔ `en-*`).
- **Correos Bilingües (`services/api/src/platform/email/tenancy.js` & `transactional.js`):**
  - Soportan `locale: 'es' | 'en'` en invitación B2B, bienvenida HR (`buildHrWelcomeEmail`), invitación a colaborador, confirmación post-activación, ticket de soporte B2B (`buildSupportTicketEmail`), recompensa por referido HR (`buildHrReferralRewardEmail`), alerta presupuestal FinOps IA (`buildAiBudgetAlertEmail`), recuperación/bienvenida general y equipo interno.
  - Validación obligatoria con `escapeHtml`, `safeHttpsUrl` para logos y `HEX_RE` (`/^#[0-9a-fA-F]{6}$/`) para colores del tenant. Header en `#0B1F36` usando `/LOGOS/ELVIA_logo_fondo_transparente.png`.

---

## 5. Portal Corporativo B2B, Seguridad y Licencias

### 5.1 Migraciones Clave Recientes (`supabase/migrations/`)
| Archivo | Propósito principal |
|---|---|
| `20261129000000_guard_privileged_profile_columns.sql` | Triggers impidiendo que usuarios `authenticated` modifiquen columnas privilegiadas (`is_admin`, `role`, `company_id`, `suspended`, `plan`, `plan_expires_at`, `free_trial_expires_at`) o de `administrators`. |
| `20261129010000_schedule_cv_purge_180d.sql` | Programa job diario `purge-expired-cv-results` (`0 3 * * *`) en `pg_cron` (respaldo cron API `/api/admin/cron/purge-expired-cvs`). |
| `20261201000000_mfa_email_otp.sql` | Soporte de verificación OTP por email como segundo factor alternativo en Portal HR (`LoginHR`). |
| `20261202000000_storage_buckets_and_rls.sql` | Buckets `cvs` y `tenant-logos` con políticas RLS multi-tenant. |
| `20261203000000_project_infographic_lease.sql` | Lease para generación de infografías en Autoconocimiento. |
| `20261203010000_company_contracts.sql` | Tabla `company_contracts` (cupos, KAM asignado, días de activación/licencia, zona horaria). |
| `20261203040000_internal_team.sql` | Equipo interno ELVIA (`kam`, `marketing`, `support`) sobre `administrators`. |
| `20261204010000_managed_license_operations.sql` | Columnas de trazabilidad en `company_allowlist` y ciclo inicial de RPCs de licencias. |
| `20261204020000_corporate_portfolio.sql` | Vista `company_portfolio` agregada por tenant. |
| `20261204030000_program_followup.sql` | `company_feedback`, `company_support_tickets`, `company_followups`, vistas `company_module_progress` y `company_feedback_summary`. |
| `20261204040000_fix_team_and_allowlist_ops.sql` | Corrige trigger `provision_internal_staff()`, añade columna `area` en `company_allowlist` y maneja `added_by`/`revoked_by` para admins sin fila en `profiles`. |
| `20261204050000_security_definer_license_rpcs.sql` | Convierte `reserve_company_license`, `record_company_invitation_sent` y `activate_company_license` a **`SECURITY DEFINER` + `SET search_path = ''`** con `GRANT EXECUTE` exclusivo a `service_role` (resuelve error `42501 permission denied for table users` al consultar `auth.users`). |
| `20261204060000_multilanguage_foundation.sql` | `default_locale`, `allow_user_locale_override`, `preferred_locale` y actualización de `company_portfolio`. |
| `20261205010000_superadmin_v2_phase1_rbac_and_audit.sql` | Amplía `administrators_role_check`, `provision_internal_staff` y `validate_company_contract` a los 6 roles internos; crea `public.platform_audit_logs` (`append-only` vía trigger `trg_platform_audit_logs_immutable`) con backfill desde `tenant_audit_log`. *(Nota: `admin_audit_log` y `tenant_audit_log` quedan como tablas históricas congeladas de solo lectura).* |
| `20261205020000_harden_platform_audit_no_truncate.sql` | Revoca `UPDATE`, `DELETE` y `TRUNCATE` sobre `public.platform_audit_logs` incluso para `service_role` y añade trigger `BEFORE TRUNCATE FOR EACH STATEMENT` (`trg_platform_audit_logs_no_truncate`). |
| `20261205030000_superadmin_v2_phase2_contracts_and_referrals.sql` | Añade `contract_starts_on` y `contract_ends_on` a `company_contracts` (con check `>=`), crea `public.company_referrals` con RLS y `bonus_seats` (default `5`), amplía al final `public.company_portfolio` (`contract_starts_on`, `contract_ends_on`, `bonus_seats`) e incorpora la RPC atómica `approve_company_referral(uuid, uuid)` (`SECURITY DEFINER`, `SET search_path = ''`, solo `service_role`). |
| `20261205040000_harden_referrals_unique_rewarded.sql` | Añade `CHECK (seat_count >= bonus_seats)` en `company_contracts`, índice único parcial sobre `company_referrals(referred_company_id) WHERE status = 'rewarded'` y validación en `approve_company_referral` para impedir premiar múltiples veces la misma empresa referida. |
| `20261205050000_superadmin_v2_phase3_finops_and_ai_budgets.sql` | Añade 11 columnas financieras multimoneda a `company_contracts` (fuera de `company_portfolio`), crea `public.finance_expenses` (OPEX) y `public.ai_cost_budgets` (presupuestos 70/90/100%) con RLS exclusivo `service_role`, e incorpora las RPCs `ai_usage_period_summary`, `ai_usage_by_task` y `ai_usage_top_users` (`SET search_path = ''`, solo `service_role`). |
| `20261205060000_harden_phase3_finops_unique_and_top_users.sql` | Añade índice único parcial `finance_expenses_recurring_dedup_idx` para evitar duplicar gastos recurrentes por concurrencia y ordena `ai_usage_top_users` por peso de costo estimado USD en lugar de unidades mixtas. |

### 5.2 Reglas Operativas B2B Clave
- **Separación de Accesos:**
  - Participantes: `/auth` y `/empresas/:slug/login` (incluyen panel de valor del participante, selector de idioma y cero enlaces de acceso HR).
  - Empresas / RR. HH.: `/acceso-empresas` y `/empresas/:slug/hr` (Turnstile + MFA TOTP o OTP por email vía `/api/mfa/*`).
  - Activación de invitación gestionada: `/empresas/:slug/activar` (`ActivarCuenta.jsx` + `ManagedActivation.jsx`, ocultando el chatbot flotante de ELVIA y solicitando confirmación de contraseña + visor con validaciones localizadas).
- **Gestión de Responsables HR (`/api/admin/companies/:id/hr-admins`):**
  - El responsable creado queda pendiente de activación hasta su primer ingreso; admite suspensión (`suspended`), reactivación y eliminación con confirmación explícita en UI y registro en auditoría.
- **Anti-caché en Refresh:** Super Admin (`Admin.jsx`) y Portal HR (`CompanyAdmin.jsx`, `useContractQuery.js`) fuerzan `Cache-Control: no-store` en backend y `cache: 'no-store'` + recarga controlada (`externalRefreshSignal`) en frontend.

---

## 6. Superficie Principal de Rutas y Endpoints

### 6.1 Frontend (`apps/web/src/routes/registry.jsx`)
- Públicas y Acceso: `/`, `/auth`, `/acceso-empresas`, `/privacidad`, `/cookies`, `/muy-pronto`, `/reset-password`.
- Tenants B2B y Universidades: `/empresas/:slug` (+ `/registro`, `/hr`, `/login`, `/activar`) y equivalentes `/universidades/:slug*`.
- Administración y Portal Cliente: `/admin` (Centro de Control unificado de 6 roles internos; `/admin/kam` redirige a `/admin`), `/empresa-admin`.
- Plataforma Participante (`layout: 'app'`): `/bienvenida`, `/dashboard`, `/proyecto-laboral`, `/perfil`, `/cv-optimizer`, `/cv-desde-cero`, `/cv-vs-job`, `/mis-cvs`, `/jobs`, `/mis-vacantes`, `/pipeline`, `/mis-metricas`, `/entrevista`, `/linkedin-pro`, `/infografias`, `/expertos`, `/bienestar`, `/finanzas`, `/emprendimiento`, `/biblioteca`, `/ayuda`.

### 6.2 Backend (`services/api/src/app.js`)
- IA y Empleabilidad: `/api/cv`, `/api/jobs`, `/api/linkedin`, `/api/interview` (con límite de payload `250kb` específico en `/api/interview/analizar-entorno` y `50kb` global), `/api/chat`, `/api/chat/manual`, `/api/entrepreneurship`.
- Tenancy, Contratos y B2B: `/api/company`, `/api/contracts` (`contracts.routes.js`, `managedLicenses.routes.js`), `/api/program` (`followup.routes.js`).
- Administración, Identidad y Públicos: `/api/admin` (`admin.routes.js`: cron antes de `auth` incluyendo `/cron/check-ai-budgets`, luego `auth + requireSuperAdminMFA + auditAdmin` + permisos finos `requireStaffPermission`, incluyendo `/audit-log/export`, `/mfa-readiness`, `/overview-summary` enriquecido 30d + alertas, `/marketing/campaigns-summary`, `/users` multicriterio + `/users/export` CSV BOM, `/cohorts`, `/codes`, `/referrals` + `/referrals/:id/approve`, `/revenue/summary` + `/revenue/contracts/:companyId` + `/revenue/expenses*` y `/ai-cost` 2.0 + `/ai-cost/budgets*`), `/api/mfa`, `/api/notifications`, `/api/email`, `/api/codes`, `/api/waitlist`, `/api/events`, `/api/public` (`/locale`).

---

## 7. Comandos de Verificación y Estado de Pruebas (Verificado 2026-12-05)

> **Windows PowerShell 5.1:** usar `;` para encadenar comandos (nunca `&&`).

- **Backend (`services/api`, Node 22):**
  ```powershell
  cd services/api ; npm run check ; npm test ; npm audit --omit=dev
  ```
  - Resultado verificado: **`node --check` verde · 46/46 suites, 389/389 tests pasando · `0` vulnerabilidades de producción** (`tests/isolation` excluido en `npm test` estándar).
- **Frontend (`apps/web`, Node 24 en CI):**
  ```powershell
  cd apps/web ; $env:VITE_SUPABASE_URL=''; $env:VITE_SUPABASE_ANON_KEY=''; npx vitest run ; npm run build ; npm audit --omit=dev
  ```
  - Resultado verificado: **37/37 archivos de test, 199/199 tests pasando · `vite build` verde · `0` vulnerabilidades de producción**.
- **Aislamiento multi-tenant y E2E (manual contra Staging, requieren `.env.staging` / `e2e/.env`):**
  ```powershell
  cd services/api ; npm run test:isolation
  cd e2e ; npm test
  ```

---

## 8. Pendientes Abiertos (Priorizados)

1. **Aplicar migraciones `20261205010000`..`20261205120000` en Producción (`ELVIA LAT`, `rmzcjvahdriunedyylbe`)** cuando se programe el cutover a `www.elvia.lat`, y definir obligatoriamente `AUDIT_HASH_PEPPER` y `PUBLIC_API_URL` en el servicio productivo de Railway. *(En Staging `ELVIA LAT Ref` + `elvialat.netlify.app` ya están integrados y desplegados los PRs `#50`–`#55` sobre `main`, más `20261205120000` para la gobernanza de Landing).*
2. **QA Manual End-to-End autenticado en Staging tras Fases 1–5 (`es` y `en`):**
   - Validar visualmente flujos autenticados con cuentas reales de prueba: cambio de idioma en Super Admin (`B2BTab`), activación de participante en español e inglés (`ManagedActivation`), flujos con `navigate()` tras `await` (`Login`, `ResetPassword` con `sessionStorage` y `ManagedActivation` tras actualización a `react-router-dom` v7), recepción real de correos Resend en `es`/`en` (incluyendo contraste del logo en Gmail/Outlook), Simulador de Entrevistas con Google Chirp 3 HD (`en-US` y `es-US`) y asistente HR (`/hr/assistant`). *(Las rutas públicas y accesos de Preview `#54` fueron auditadas automáticamente).*
3. **Habilitar `REQUIRE_SUPER_ADMIN_MFA=true` en Producción/Staging** una vez verificados todos los TOTP de cuentas `super_admin`.
4. **Verificar ejecución real de `pg_cron` en Producción** *(en Staging `ELVIA LAT Ref` ya quedó verificado con 5 ejecuciones `succeeded` tanto en `purge-expired-cv-results` como en `purge-expired-entrepreneurship-plans-daily`)*.
5. **E2E Nightly & Subir protección de rama:** confirmar secrets `E2E_SUPABASE_*` en GitHub (`e2e-nightly.yml`) y evaluar subir `required_approving_review_count` en `main` tras consolidar el flujo con `@claude`.
6. **Deuda técnica menor heredada:**
   - Migrar gradualmente respuestas `res.json({ error })` hacia envelope unificado `apiResponse.js`.
   - Evaluar consolidación opcional de políticas RLS antiguas con `(select auth.uid())` (`lint 0003_auth_rls_initplan` informativo de performance).
   - Evaluar implementación del spec `docs/superpowers/specs/2026-06-22-avatar-entrevista-premium.md`.

---

## 9. Registro de Cambios por PR (Actualizar en cada nuevo PR)

> Al abrir o integrar un PR, agregar una fila al inicio de esta tabla con fecha, PR, resumen técnico, migraciones/env y verificación ejecutada.

| Fecha | PR | Resumen técnico | Migraciones / Env vars | Verificación |
|---|---|---|---|---|
| 2026-12-06 | `#59` (`fix/footer-slogan-single-line`) | **Compactación responsive del slogan en `FooterLanding.jsx`:** ajusta `tracking-[0.015em] sm:tracking-[0.05em]`, `whitespace-nowrap` y escala fluida `clamp(9.5px, 2.55vw, 13px)` para mantener el slogan oficial completo en una sola línea en pantallas móviles (`360 px+`). | Sin migraciones · sin env vars nuevas | Web 38/38 (210) + Vite build + `npm audit --omit=dev` 0 vulns |
| 2026-12-06 | `#58` (`feat/elvia-unified-icon-system`) | **Sistema Unificado de Iconografía ELVIA + Transición Híbrida Bilingüe (Video Flow + Crossfade SVG Vectorial) + Favicon Isotipo, SEO con Slogan Oficial y Contraste `NavLanding` sobre `#seguridad`:** crea `apps/web/src/components/icons/ElviaIcons.jsx` con **18 iconos SVG arquitectónicos propios** en grilla `24×24` (trazo `1.6px` + detalle duotone suave + arco puente `#00B4B8`), conectados de extremo a extremo entre Rueda Orbital (`SuiteHerramientasSection`), `HeroSection`, `SeguridadSection`, `ValorConsolidadoSection`, `NavLanding`, `Sidebar.jsx`, `PortalClientes.jsx` y `CompanyAdmin.jsx` (retirando además `<Sparkle>` en `CompanyAdmin`); envuelve `App.jsx` en `<IconContext.Provider value={{ weight: 'duotone' }}>` para armonizar los 131 archivos de controles auxiliares de toda la app y actualiza `Toaster` a `Elms Sans`; incorpora `BrandTransition.jsx` entre Confidencialidad y Activa tu compañía con ambos MP4 bilingües de Google Flow (`/media/elvia-transition-es.mp4` `1080p` y `/media/elvia-transition-en.mp4`, sobre `bg-white` nativo `max-w-[720px]` sin `mix-blend-multiply` ni `maskImage` para decodificación hardware nítida en escritorio + capa hermana de difuminado externo y auto-replay en cada reentrada al viewport sin botón de *Replay*), disolviendo en `5.4 s` (`1000 ms ease-in-out`) sobre la capa vectorial oficial alineada 1:1 en escala (`w-[61%]`, `top-[20.8%]`) y tipografía condensada (`4.85cqw`, `top-[68.2%]`, `scaleX(0.57)`) respecto al frame final del video (con fallback estático `prefers-reduced-motion`); rediseña `/LOGOS/elvia-favicon.svg` como isotipo vectorial puro en `#0B1F36` (`E` geométrica blanca + arco `#00B4B8`, sin `<text>` ni glow), corrige las rutas rotas de favicon/manifest en `index.html` y `site.webmanifest` e integra el slogan oficial en mayúsculas `CONECTA TU PRESENTE CON EL FUTURO QUE QUIERES` en `<title>`, meta descripciones Open Graph y diccionarios SEO `es.js`/`en.js`; y corrige `NavLanding.jsx` cambiando las clases inválidas `/92` por fondos válidos `/95` y cambiando automáticamente a `ELVIA_logo_dark_bg.svg` al cruzar secciones oscuras `#0B1F36` (`#landing-hero` y `#seguridad` en edición `executive`) con `whitespace-nowrap` en links de navegación. | Sin migraciones · sin env vars nuevas | Web 38/38 (210) + API 46/46 (390) + Vite build + `npm audit --omit=dev` 0 vulns |
| 2026-12-06 | `#57` (`feat/landing-navy-hero-bridge`) | **Apertura Institucional Azul Marino `#0B1F36` con puente hacia cuerpo luminoso:** actualiza `HeroSection.jsx` con fondo `#0B1F36` mate, logotipo `/LOGOS/ELVIA_logo_dark_bg.svg` en cabecera superior sin borde en `y=0` y ventana interactiva blanca haciendo de puente visual hacia la Rueda Orbital y resto de secciones luminosas (`#FAF9F6`/`#FFFFFF`); adapta `NavLanding.jsx` para cambiar suavemente de azul marino a claro al salir de `#landing-hero` y actualiza `DESIGN.md` + `Landing2.test.jsx`. | Sin migraciones · sin env vars nuevas | Web 37/37 (208) + Vite build + `npm audit --omit=dev` 0 vulns |
| 2026-12-06 | `#56` (`feat/brand-manual-and-luminous-landing`) | **Etapa 1 Evolución UI/UX — Tipografía Global `Elms Sans`, Manual `DESIGN.md`, Landing Consolidada de 5 Bloques + Craft Editorial (`gemini-frontend-design`), Bot de Contacto sin IA, Logos SVG y `reduced-motion`:** unifica `Elms Sans` variable (`100..900` + `ital`) en toda la plataforma (`index.html`, `index.css`, `tailwind.config.js` y vistas internas), formaliza `DESIGN.md` v1.0 y `apps/web/public/LOGOS/README.md`, publica `.well-known/security.txt` (RFC 9116), elimina activos huérfanos de `Optima` y limpia menciones `ELVIA®`; consolida `Landing2.jsx` en **5 bloques dinámicos de bajo scroll** aplicando estándares `gemini-frontend-design`: Hero con tagline oficial (`CONECTA TU PRESENTE CON EL FUTURO QUE QUIERES.`), diferenciación explícita **Para la persona** (ELVIA IA, autoconocimiento y gerencia de proyecto laboral) vs **Para tu compañía** (marca empleadora, RSE e indicadores de gestión), réplica fiel de las vistas reales (`Dashboard.jsx` y `CompanyAdmin.jsx`) sin `app.elvia.lat`, **Bot flotante `ElviaContactBot.jsx` 100% estático (cero consumo de tokens/IA)** que abre el formulario sin bloquear la navegación, **Rueda Orbital** enfocada en qué recibe la persona (incluyendo `Biblioteca` de microlearning y `Emprendimiento`, sin `Portal RR. HH.` en rueda), disclaimer explícito de servicio bajo demanda con costo adicional para `Mentores 1 a 1`, etiquetas móviles en `Por qué ELVIA`, tabs inactivos con borde definido, homologación de `"compañía"` en confidencialidad y eliminación de CTA distractores, duración fija `25 min` y correo directo en contacto; habilita gobernanza MFA AAL2 desde `/admin → Marketing & GTM Studio`; retira `"Fase 5 Activa"` en `MarketingTab.jsx`, migra 14 vistas web a logo SVG vectorial (`7 KB`) y agrega `@media (prefers-reduced-motion: reduce)`. | `20261205120000` (aplicada y verificada en `ELVIA LAT Ref`; pendiente en Prod) · sin env vars nuevas | API 46/46 (390) + `npm audit --omit=dev` 0 vulns, Web 37/37 (208) + `npm audit --omit=dev` 0 vulns + Vite build & CI verde |
| 2026-12-05 | `#55` (`chore/soc2-security-audit-and-advisors`) | **Hardening SOC 2, Gate Bloqueante `npm audit`, Advisors Staging y Plan de Respuesta a Incidentes + remediación `@claude`:** resuelve vulnerabilidades de dependencias runtime (`qs@^6.17.1` en `services/api` y `react-router-dom@^7.18.7` en `apps/web` → `0 vulnerabilities` en `npm audit --omit=dev`), promueve `.github/workflows/security-audit.yml` a **gate bloqueante `--audit-level=moderate` + monitoreo semanal `schedule`**, corrige `POST /api/events/track` para insertar en `landing_events` con `supabaseAdmin` + rate-limit (`M1`), incorpora `docs/security/INCIDENT_RESPONSE_PLAN.md` (con distinción GDPR Art. 33.2 Encargado vs Responsable, canal `seguridad@elvia.lat`, cadena de custodia SHA-256 y retención 5 años) y aplica `20261205100000_harden_staging_advisors_rls_and_rpcs.sql` en Staging (`0` errores `rls_disabled_in_public`, `set_updated_at()` sin subtransacción por fila, formalización de `increment_landing_views()`, cierre de 14 RPCs/triggers `SECURITY DEFINER`, 12 índices FK y `pg_cron` verificado). | `20261205100000` (aplicada y verificada en `ELVIA LAT Ref`; pendiente en Prod) · sin env vars nuevas | API 46/46 (389) + `npm audit --omit=dev` 0 vulns, Web 37/37 (199) + `npm audit --omit=dev` 0 vulns + Vite build & CI verde |
| 2026-12-05 | `#54` (`superadmin-v2-phase5`) | **Super Admin 2.0 — Fase 5 (`ELVIA Marketing & GTM Studio`) + remediación auditoría `@claude`:** suite operativa de 5 áreas en `MarketingTab.jsx` (`admin.marketing.js` + `routes/public.js`): Funnel & Campañas B2B (`/marketing/overview`), Fábrica Editorial bilingüe con citas HTTPS verificadas vía Firecrawl (`TASKS.MARKETING_CONTENT_FACTORY` filtrando URLs alucinadas en citas y cuerpo), infografías React/SVG exportables a PDF (`InfographicCardView.jsx`) y conexión en vivo a `Biblioteca.jsx` e `Infografias.jsx` (`GET /api/public/content`), Calendario Social + Agente Director Creativo B2B (`TASKS.MARKETING_CREATIVE_DIRECTOR`), CRM de Leads B2B (`marketing_b2b_leads`) con aislamiento atómico KAM anti-TOCTOU + webhook JSON normalizado *fail-closed* (`/api/public/webhooks/leads` para relays Make/Zapier/n8n con `X-ELVIA-Webhook-Secret`), Campañas de Email Comercial B2B protegidas con MFA (`verifyAal2`) y `PUBLIC_API_URL` obligatoria, paginación completa por lotes + recuperación de `sending` atascado y baja RFC 8058 resistente a escáneres corporativos (`GET` muestra confirmación; solo `POST` ejecuta baja) + Playbooks GTM pre-sembrados. | `20261205080000` + `20261205090000` (aplicadas y verificadas en `ELVIA LAT Ref`; pendientes en Prod) · `PUBLIC_API_URL` (requerida para envío campañas email B2B), opcionales: `MARKETING_FROM_EMAIL`, `MARKETING_WEBHOOK_SECRET`, `MARKETING_WEBHOOK_VERIFY_TOKEN`, `FIRECRAWL_API_KEY` | API 45/45 (387), Web 37/37 (199), Vite build & CI verde |
| 2026-12-05 | `#53` (`superadmin-v2-phase4`) | **Super Admin 2.0 — Fase 4 (Soporte Inteligente L1 + Helpdesk L2) + remediación auditoría `@claude`:** Triage Inteligente L1 en Portal RR. HH. (`ProgramTools.jsx`, `hrPortal.json` `es`/`en` 1:1, `POST /api/program/hr/support/triage` con `TASKS.SUPPORT_L1_TRIAGE` y regla anti-`"Super Admin"`), prioridad derivada exclusivamente en servidor por categoría (`M2`), hilos `company_support_messages` con aislamiento multi-tenant (`tenantQuery` + trigger `trg_support_message_tenant_match`), bloqueo estructural de notas internas (`is_internal = false`) en vistas HR y etiqueta anti-suplantación (`· RR. HH.` / `· HR`), y Helpdesk L2 en `B2BSupportTab.jsx` con conteos KPI globales (`GET /api/program/admin/tickets-summary`, `M3`), SLA automático por prioridad (ventana fija por prioridad `N1`, recálculo al reabrir en respuestas de staff `M1`, preservación de `resolved_at` `L1` y base de reinicio `L2`), validación de cartera activa en asignación KAM (`L3`/`L5`), correo bilingüe `buildSupportReplyEmail`, auditoría SOC 2 con email hasheado y Copiloto IA L2 (`TASKS.SUPPORT_L2_COPILOT`). | `20261205070000` (aplicada y verificada en `ELVIA LAT Ref`; pendiente en Prod) · sin env vars nuevas | API 44/44 (381), Web 36/36 (195), Vite build & CI verde |
| 2026-12-05 | `#52` (`superadmin-v2-phase3`) | **Super Admin 2.0 — Fase 3 (FinOps) + remediación auditoría `@claude`:** módulo `Revenue y P&L` (`finopsMath.js`, `admin.revenue.js`, `RevenueTab.jsx`) con facturación multimoneda en `company_contracts`, devengo finito de contratos `one_time`, cobrado mensual acotado a `paid_on`, OPEX manual/recurrente deduplicado (`finance_expenses`), MRR/ARR, AR/vencidos, Margen Bruto por cliente cruzado con IA (fallo explícito si falta RPC) y EBITDA; y `Costo IA 2.0` (`rates.js`, `ledger.js`, `report.js`, `interview.tts.js`, `admin.aiCost.js`, `AiCostTab.jsx`) con telemetría Chirp 3 HD / OpenAI TTS excluida del contador HR de interacciones LLM, `topUsers` con pseudónimo HMAC sin UUID para `finance`, presupuestos `ai_cost_budgets` y alertas 70%/90%/100% con trazabilidad de entrega y reversión ante fallo total de correo. | `20261205050000` + `20261205060000` (aplicadas y verificadas en `ELVIA LAT Ref`; pendientes en Prod) · sin env vars nuevas | API 43/43 (369), Web 35/35 (192), Vite build & CI verde |
| 2026-12-05 | `#51` (`superadmin-v2-phase2`) | **Super Admin 2.0 — Fase 2 + remediación auditoría `@claude`:** Dashboard Ejecutivo global de 30d con alertas accionables y alcance basado en permisos (`companies:view_all` / `companies:view_assigned`, solo agregados sin nombres para `marketing`, SLA acotado a 30d), Empresas 2.0 con vigencia contractual, **Health Score `0–100`** determinístico (`healthScore.js`), preservación de `bonus_seats` en `ContractEditor.jsx` y Checklist Onboarding B2B de 5 hitos, Usuarios con enmascarado de `email_principal` (`c***@dominio`) fuera de `super_admin` + Constructor CSV UTF-8 BOM anti-fórmulas (`=`, `+`, `-`, `@`, `\t`, `\r`, `X-Export-Truncated`, columna `email` filtrada salvo `super_admin`, auditado `users.exported` con filtros), y Referidos B2B **"HR Champions"** (`company_referrals` con unicidad por empresa referida premiada, RPC `approve_company_referral`, diálogo de confirmación de destinatario en `CodesTab.jsx` y correo bilingüe `buildHrReferralRewardEmail`). | `20261205030000` + `20261205040000` (aplicadas y verificadas en `ELVIA LAT Ref`; pendientes en Prod) · sin env vars nuevas | API 42/42 (350), Web 34/34 (187), Vite build & CI verde |
| 2026-12-04 | `#50` (`superadmin-v2-phase1`) | **Super Admin 2.0 — Fase 1 + remediación auditoría `@claude`:** spec maestro de 5 fases + plan ejecutable, navegación en 5 bloques (`Franquicias` visible, archivo B2C en `legacy-b2c/`), RBAC compartido 1:1 de 6 roles (`super_admin`, `kam`, `customer_success`, `support`, `marketing`, `finance`) con separación lectura/escritura por cartera KAM, separación `platform:knowledge_view` vs `platform:knowledge_manage`, consolidación agregada global para `marketing` en `/campaigns-summary`, minimización PII en `/cohorts`, `/api/admin/codes` server-side, `Plataforma` + `2FA TOTP`, `platform_audit_logs` inmutable SOC 2 (`UPDATE`/`DELETE`/`TRUNCATE` bloqueados + HMAC-SHA256 sin clave pública de reserva) y protocolo seguro de Supabase MCP (`CLAUDE.md` versionado en repo; `AGENTS.md` espejo local en `.gitignore`). | `20261205010000` + `20261205020000` (aplicadas y verificadas en `ELVIA LAT Ref`; pendientes en Prod) · `AUDIT_HASH_PEPPER` **obligatoria en Producción/Railway** | API 40/40 (332), Web 33/33 (180), Vite build & CI verde |
| 2026-12-04 | `docs` (`handoff-actual-y-regla-pr`) | Crea `HANDOFF_ACTUAL.md`, actualiza `ESTADO_REFACTOR.md`, sincroniza `AGENTS.md`/`CLAUDE.md` con regla de documentación obligatoria por PR y añade `.github/pull_request_template.md` + punto 5 en `claude.yml`. | Sin migraciones · sin env vars nuevas | `git diff --check` + `CI` verde |
| 2026-12-04 | `#48` | Fase 3 i18n (`es`/`en`), 14 namespaces con paridad/neutralidad, propagación `X-ELVIA-Locale` → IA/TTS Chirp 3 HD `en-US`, override explícito en `cv.js`, normalización enums entorno y `/hr/assistant` bilingüe. | Sin migraciones nuevas · sin env vars nuevas | API 38/38 (298), Web 31/31 (165), Vite build & CI verde |
| 2026-12-04 | `#47` | Fase 2 i18n (Sidebar, Dashboard, Proyecto Laboral, Perfil, Portal HR, LandingEmpresa) y plantillas de email bilingües `es`/`en`. | Sin migraciones nuevas | CI verde + auditoría Claude |
| 2026-12-04 | `#46` | Fase 1 i18n: precedencia híbrida (`LocaleContext`/`LocaleStore`), `GET /api/public/locale`, controles Super Admin y Perfil. | `20261204060000_multilanguage_foundation.sql` (aplicada en Staging) | CI verde + auditoría Claude |
