# Estado del Refactor ELVIA — Progreso

> Fuente histórica del refactor modular (Fases 0–4 + deudas cerradas).
> **Handoff técnico vivo actual (B2B, Seguridad y Multilenguaje):** [`HANDOFF_ACTUAL.md`](HANDOFF_ACTUAL.md).
> Última actualización de este índice: **2026-12-12**.

## Resumen ejecutivo (2026-07-01)

**Fases 0–4 COMPLETAS y en producción.** La transformación monolito → modular está hecha en estructura: backend `modules/`, frontend `features/`, monorepo, red de aislamiento multi-tenant en 3 capas, CI verde y verificable. Todo mergeado a `main` (`fc8af98`) y desplegado (Railway + Netlify, HTTP 200 verificado).

**Las 3 deudas de refactor puntuales quedaron RESUELTAS** (capa de IA, data-layer frontend, service_role) — en `origin/dev`, ver §"Deuda de refactor". Solo quedan Fases 5–6 (no son "refactor").

## Infraestructura (stack nuevo, paralelo al de Telefónica)

| Pieza | Detalle |
|---|---|
| GitHub | `github.com/ELVIALAT/ELVIA` (remote `origin`). Viejo = `old-telefonica` (intocable). |
| Estructura | **Monorepo**: `apps/web` (frontend), `services/api` (backend), `packages/{core,shared-ui}` (skeletons). Deploys por subdirectorio. |
| Supabase staging | `evkxbvrbncbtpyvirzee` — migrations sincronizadas |
| Backend | Railway → `elvia-production.up.railway.app` (Node 22, `services/api`) |
| Frontend | Netlify → `elvialat.netlify.app` (Node 24, `apps/web`) |
| Node | **Pin por servicio**: web=24/npm11 (bug rollup obliga npm11), api=22/npm10. `.nvmrc` per-servicio. |
| CI | `.github/workflows/ci.yml` — jobs `API — lint & test` + `Web — build`. Dispara en `main`/`dev`. |
| Branch protection `main` | PR obligatorio + CI verde requerido, sin force-push/borrado. Reviews=0 (subir a 1 con Fase 6). |
| Sentry | proyecto `node` (backend) + frontend, con PII scrubbing |
| Superadmin | `superadmin@elvia.lat` |

## Decisiones de producto tomadas

- **B2B puro, sin planes freemium.** Acceso full para todos. B2C futuro = OTRA marca. Código freemium documentado en `docs/legacy/freemium-model.md`.
- **Tenant genérico `publico`** (`type=consumer`): ex-B2C; todo usuario tiene `company_id` (nunca null). Lo administra solo el super_admin, sin HR.
- **Features se desbloquean** al completar el Gerente de Búsqueda al 100% (no por pago).

## Fase 0 — Limpieza + stack limpio ✅ COMPLETA

Repo nuevo con historial limpio, staging funcionando, basura eliminada, migrations consolidadas + migration base 000.

## Fase 1 — Red de seguridad ✅ COMPLETA (red de aislamiento ampliada 2026-06-27)

| Tarea | Estado | Notas |
|---|---|---|
| Fixes críticos auditoría | ✅ | Sentry PII scrubbing (front+back), `Math.random`→ok, RLS cv_results |
| Daily cap multi-dimensión | ✅ | global/tenant/user (ADR-004) — `increment_daily_cap_v2` |
| Tests aislamiento BD | ✅ | **20 tests** (6 RLS-JWT + 14 service_role-repo). Cubren cross-tenant read+mutation, dashboard/costs. |
| Playwright E2E | ✅ | **8 tests** vs staging — login, signup, aislamiento HR (GET users/profile/allowlist de B, role-gate 403). |
| Zod en boundaries | ✅ | 6 rutas |
| Envelope de error | ✅ | `apiResponse.js` (retrocompat) |
| Unit `requireTenantContext` | ✅ | corre en CI sin staging |

**Detalle de la red de aislamiento:** ver memoria `elvia-aislamiento-tests`. El invariante load-bearing: el path HR usa service_role (bypasea RLS), el único blindaje es el filtro `companyId` del repository (resuelto server-side, inspoofeable).

## Fase 2 — Backend modular ✅ COMPLETA

Todos los módulos migrados a `modules/<dominio>/` (routes→controller→service→repository→schemas): notifications, linkedin, interview, mentor, jobs, cv, tenancy/company, admin, identity. Suite 137 tests.

✅ **Deuda de capa de IA — RESUELTA (2026-06-30):** `platform/ai/` router creado, 3 god-files partidos, re-export reliquia y `claudeService` muerto eliminados, `geminiService`→`knowledgeBaseService`. Ver §Deuda #1.

## Fase 3 — Frontend features ✅ COMPLETA

God-files partidos (ProyectoLaboral, CVDesdeCero, Entrevista, CompanyAdmin, LinkedinPro + Landing2/CVvsJob/Perfil/MisCVs); **ningún archivo >800 LOC en `apps/web`**. Split AuthContext (useAuth/useProfile/usePlan), route registry único, consolidación PDF (`utils/pdf.js`). Suite 85 tests vitest.

✅ **Deuda de data-layer — RESUELTA (2026-07-01):** las 39 `supabase.from` de las 11 pages + ProfileContext migradas a `features/<x>/api.js`; gate=0. Ver §Deuda #2.

## Fase 4 — Monorepo workspaces ✅ COMPLETA

`apps/web` + `services/api` + `packages/*`. Deploys por subdirectorio (NO se usa el campo npm `workspaces` — rompía `npm ci` por-subdir). CI reparado (estaba rojo desde Fase 3). Ver memoria `elvia-fase4-monorepo` + `elvia-ci-monorepo`.

## Deuda de refactor — TODA RESUELTA (2026-06-30 / 07-01)

Las 3 deudas medidas el 2026-06-27 quedaron cerradas y en `origin/dev`.

### 1. Capa de IA del backend ✅ COMPLETA (2026-06-30)
`services/api/src/platform/ai/` con `routeTask` + tiering Haiku/Sonnet + prompt caching + **ledger de costo por tenant** (tabla `ai_usage` APLICADA a prod) + tab "Costo IA" en el admin. Hallazgo medido: `claudeService` era código MUERTO y DeepSeek el vivo → aterrizaje **Híbrido por PII** (PII→Claude lock, no-PII→DeepSeek flippable). God-files partidos (email → `platform/email`, verificado por equivalencia byte a byte). `claudeService` borrado, `geminiService`→`knowledgeBaseService`, re-export reliquia eliminado. `jobs.ai` (integración paralela) absorbido → **toda la IA pasa por el router**. DeepSeek migrado a `deepseek-v4-flash` (chat deprecado 24-jul). Detalle: [`AI_LAYER_MAPPING.md`](AI_LAYER_MAPPING.md).

### 2. Data-layer del frontend ✅ COMPLETA (2026-07-01)
Las **39 `supabase.from`** de las 11 pages + `ProfileContext` migradas a `features/{jobs,wellbeing,dashboard,cv,career-project,profile}/api.js` (thenables crudas, byte-fiel: RLS/sessionStorage/Promise.all/single-maybeSingle preservados). **Gate `supabase.from`=0** en todas · **vitest 85/85** · vite build verde. Las llamadas de auth (`getSession/getUser/onAuthStateChange`) quedan inline en ProyectoLaboral + ProfileContext (no son data-layer).

### 3. service_role detrás de repository ✅ AUDITADA (2026-07-01) — 0 violaciones cross-tenant
Auditados los ~53 usos de `supabaseAdmin` en 15 archivos: **TODOS legítimos** (repo super_admin, tablas globales audit/RAG/waitlist/ai_usage, auth-admin, cron batch, rate-limit). El acceso tenant-scoped (HR/company_admin) usa RLS, NO service_role → sin exposición. Pulido aplicado: `waitlist GET /` → `requireRole('super_admin')`. Detalle: [`SERVICE_ROLE_AUDIT.md`](SERVICE_ROLE_AUDIT.md).

### Otros (menores)
- Migrar gradualmente los `res.json({error})` inline al envelope unificado al tocar cada módulo.
- Avatar premium del Simulador → spec `specs/2026-06-22-avatar-entrevista-premium.md`.

## Fases 5–6 (pendientes, no son "refactor")

5. ~~Cutover Telefónica~~ → **BAJADA (decisión 2026-07-01):** no hay cutover. Este repo es la base greenfield para dev nuevo; el stack viejo queda separado, no se migra nada.
6. **Agentes de calidad en CI — workflows creados (2026-07-02), pendiente activar secrets:**
   - `.github/workflows/security-audit.yml` — `npm audit --omit=dev` en API+Web por PR, **activo y bloqueante** (resueltas las vulnerabilidades de dependencias runtime el 2026-12-05 con `0 vulnerabilities` en ambos servicios).
   - `.github/workflows/claude.yml` — review bot **a demanda** (dispara solo con comentario `@claude` en el PR, no en cada push — diseño cost-aware). Necesita secret `CLAUDE_CODE_OAUTH_TOKEN` (usa la suscripción Claude Pro/Max, sin costo de API extra) **o** `ANTHROPIC_API_KEY`.
   - `.github/workflows/e2e-nightly.yml` — Playwright contra staging 1x/noche (cron) + manual. Necesita secrets `E2E_SUPABASE_URL` / `E2E_SUPABASE_ANON_KEY` / `E2E_SUPABASE_SERVICE_ROLE_KEY` (namespaceados con `E2E_` para no mezclar con los placeholders de `ci.yml`; usar SIEMPRE credenciales de staging).
   - **Pendiente del usuario:** correr los `gh secret set` para los 4 secrets de arriba (comandos en el mensaje de la sesión — nunca pegar valores en el chat). Una vez el review bot esté probado, subir `required_approving_review_count` a 1 en la protección de `main`.

## Fases recientes post-refactor (2026-11-29 → 2026-12-04) ✅ COMPLETADAS

Detalle completo en [`HANDOFF_ACTUAL.md`](HANDOFF_ACTUAL.md):

- **Hardening RLS y Retención:** triggers de protección de columnas privilegiadas en `profiles`/`administrators` (`20261129000000`) y programación diaria `pg_cron` de purga CV 180d (`20261129010000`).
- **Portal B2B, Contratos KAM y Ciclo de Licencias (PRs `#39`–`#45`):** contratos `company_contracts`, cartera KAM, equipo interno, `SECURITY DEFINER` en RPCs de licencias (`20261204050000`), lifecycle completo de responsables HR, carga CSV con `area`, separación Login Participante vs Portal HR (Turnstile + TOTP/OTP correo), correos co-brandeados y refresh sin caché (`no-store`).
- **Multilenguaje completo `es` ↔ `en` (PRs `#46`–`#48`):** precedencia híbrida por tenant/usuario/navegador/geo (`20261204060000`), 14 namespaces i18n con paridad y guardas anti-voseo/neutralidad, propagación `X-ELVIA-Locale` a capa de IA/asistente HR, TTS bilingüe Google Chirp 3 HD (`es-US` / `en-US`) y correos bilingües.
- **Super Admin 2.0 — Fase 1 (PR `#50`, `superadmin-v2-phase1`):** Centro de Control unificado en `/admin` con menú en 5 bloques, archivo B2C en `apps/web/src/legacy-b2c/`, RBAC 1:1 de 6 roles internos (`20261205010000` + `20261205020000` aplicadas en Staging), asistente `2FA TOTP`, `Plataforma` rediseñada y `platform_audit_logs` inmutable SOC 2 (`UPDATE`/`DELETE`/`TRUNCATE` bloqueados + HMAC-SHA256 + exportación CSV). Roadmap de Fases 2–5 en `specs/2026-12-04-superadmin-v2-design.md`.
- **Super Admin 2.0 — Fase 2 (PR `#51`, `superadmin-v2-phase2`):** Dashboard Ejecutivo 30d con alertas de acción inmediata, Empresas 2.0 con vigencia contractual + Customer Health Score `0–100` + Checklist de Onboarding B2B de 5 pasos, Usuarios con enmascarado de correo para roles no `super_admin` + filtros multicriterio + Constructor de Reporte CSV UTF-8 BOM y programa B2B de Referidos HR `"HR Champions"` con RPC atómica `approve_company_referral` (`20261205030000` + `20261205040000` aplicadas en Staging).
- **Super Admin 2.0 — Fase 3 (PR `#52`, `superadmin-v2-phase3`):** FinOps completo en `/admin`: módulo `Revenue y P&L` (facturación multimoneda en `company_contracts`, OPEX manual y recurrente en `finance_expenses`, MRR/ARR, Cuentas por Cobrar, Margen Bruto por cliente cruzado con IA y EBITDA) y `Costo IA 2.0` (telemetría Google Chirp 3 HD TTS, desglose por modelo/tarea/top usuarios con pseudónimo HMAC para `finance` y presupuestos `ai_cost_budgets` con alertas 70%/90%/100% vía Resend; `20261205050000` + `20261205060000` aplicadas en Staging).
- **Super Admin 2.0 — Fase 4 (PR `#53`, `superadmin-v2-phase4`):** Soporte Inteligente End-to-End: Triage L1 con IA en Portal RR. HH. (`ProgramTools.jsx`, `POST /api/program/hr/support/triage`), hilos `company_support_messages` con aislamiento multi-tenant y notas internas privadas (`is_internal = true`), y Helpdesk L2 en `B2BSupportTab.jsx` con SLA por prioridad, asignación de analista, correo bilingüe `buildSupportReplyEmail` y Copiloto IA L2 (`20261205070000` aplicada en Staging).
- **Super Admin 2.0 — Fase 5 (PR `#54`, `superadmin-v2-phase5`):** `ELVIA Marketing & GTM Studio` completo en `/admin` (`MarketingTab.jsx`, `admin.marketing.js`, `routes/public.js`): Funnel B2B, Fábrica Editorial bilingüe con citas HTTPS verificadas vía Firecrawl + infografías React/SVG/PDF (`InfographicCardView.jsx`) conectada en vivo a `/biblioteca` e `/infografias`, Calendario Social + Director Creativo IA, CRM de Leads B2B + webhook *fail-closed* (`/api/public/webhooks/leads`), Campañas de Email B2B con MFA AAL2 y baja RFC 8058 solo en `POST` y Playbooks GTM (`20261205080000` + `20261205090000` aplicadas en Staging). **Hoja de ruta de 5 fases completada.**
- **Hardening SOC 2, Gate `npm audit` y Advisors Staging (PR `#55`, integrado a `main` junto con `#50`–`#54`):** `0` vulnerabilidades de producción en `services/api` y `apps/web`, `security-audit.yml` promovido a gate bloqueante en CI (`--audit-level=moderate` + schedule semanal), Plan Formal de Respuesta a Incidentes SOC 2 / GDPR (`docs/security/INCIDENT_RESPONSE_PLAN.md`) y migración `20261205100000_harden_staging_advisors_rls_and_rpcs.sql` aplicada en Staging.
- **Evolución UI/UX Etapa 1 — Manual de Identidad ELVIA + Nueva Landing Luminosa *Mobile-First* (PR `#56`, `feat/brand-manual-and-luminous-landing`):** `DESIGN.md` v1.0, guía vectorial `/public/LOGOS/`, limpieza integral de activos legacy `Optima` y cadenas `ELVIA®`, `.well-known/security.txt`, rediseño 100 % luminoso y responsivo de `Landing2` (`ES`/`EN`) con 2 ediciones curadas (`editorial` / `executive`) y gobernanza auditada desde `Marketing & GTM Studio` (`20261205120000` aplicada en Staging). Próximas etapas: Etapa 2 (Plataforma interior responsiva) y Etapa 3 (PWA + App móvil con Capacitor).
- **Bot de auditoría `@claude` y `security-audit.yml` activos:** `.github/workflows/claude.yml` y `.github/workflows/security-audit.yml` operando en PRs. Queda pendiente únicamente la activación de secretos `E2E_SUPABASE_*` para `e2e-nightly.yml`.
- **Competencias 2.0, Plan Semanal, Hub Calma Ejecutiva (Sprint 2), Vacantes Remotas (#81) e Ikigai 2.0 MaxDiff (Sprint 3):** ver detalle completo y migraciones en [`HANDOFF_ACTUAL.md`](HANDOFF_ACTUAL.md).

## Cómo correr los tests (paths actualizados al monorepo)
```powershell
cd services/api ; npm run check ; npm test       # unitarios + módulos (55 suites, 446 tests)
cd services/api ; npm run test:isolation         # aislamiento BD (requiere services/api/.env.staging)
cd apps/web ; npx vitest run ; npm run build     # frontend (48 archivos, 260 tests) + build Vite
cd e2e ; npm test                                # E2E Playwright (requiere e2e/.env)
```
