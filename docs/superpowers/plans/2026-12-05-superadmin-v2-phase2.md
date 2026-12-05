# Super Admin 2.0 — Fase 2 (Pulso Ejecutivo, Empresas 2.0, Usuarios/Reportes y Referidos HR) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar los 4 módulos ejecutivos y operativos de la Fase 2 sobre `/admin`: Dashboard Global con métricas de 30 días y alertas accionables, Empresas 2.0 con vigencia contractual + Customer Health Score + Checklist de Onboarding, Directorio de Usuarios con filtros multicriterio + Constructor de Reportes CSV auditado, y Programa de Referidos B2B ("HR Champions") con acreditación transaccional de cupos gratis.

**Architecture:** En PostgreSQL se extiende `company_contracts` (`contract_starts_on`, `contract_ends_on`, `bonus_seats`), se actualiza `company_portfolio` preservando orden de columnas y se incorpora `company_referrals` + RPC atómica `approve_company_referral` (`SECURITY DEFINER`, solo `service_role`). En backend (`services/api`), servicios puros calculan el Health Score y las alertas ejecutivas respetando `requireStaffPermission` y alcance por cartera `kam_id`, mientras el frontend (`apps/web`) presenta tableros interactivos sin llamadas `supabase.from` directas.

**Tech Stack:** PostgreSQL 17 (Supabase), Node.js 22 + Express + Zod + Resend + Jest + Supertest, React + Tailwind CSS + Recharts + Phosphor Icons + Vitest.

## Global Constraints

- **Shell Windows PowerShell 5.1:** usar `;` siempre, nunca `&&` ni `||`.
- **Branding e Idioma:** `ELVIA` (sin `®`), `LinkedIn® Pro`, español neutro (`tú`, cero voseo), íconos SVG `@phosphor-icons/react` (cero emojis).
- **Seguridad y PII:** `Cache-Control: no-store` en servidor y `cache: 'no-store'` en cliente; cero `err.message` crudo en `5xx`; neutralización de CSV formula injection (`=`, `+`, `-`, `@` → `'`); auditoría con `recordAuditEvent` (`AUDIT_HASH_PEPPER` HMAC).
- **Supabase MCP:** aplicar migraciones únicamente en Staging (`evkxbvrbncbtpyvirzee`, `ELVIA LAT Ref`) siguiendo flujo `Git-first`.

---

### Task 1: Migración PostgreSQL Fase 2 (`20261205030000_superadmin_v2_phase2_contracts_and_referrals.sql`)

**Files:**
- Create: `supabase/migrations/20261205030000_superadmin_v2_phase2_contracts_and_referrals.sql`

- [ ] **Step 1: Escribir migración SQL transaccional**
  - Añadir `contract_starts_on date`, `contract_ends_on date`, `bonus_seats integer NOT NULL DEFAULT 0` y `company_contracts_dates_check` a `public.company_contracts`.
  - Actualizar `public.company_portfolio` añadiendo al final `ct.contract_starts_on, ct.contract_ends_on, coalesce(ct.bonus_seats, 0) AS bonus_seats`.
  - Crear `public.company_referrals` con RLS activo, `REVOKE ALL FROM PUBLIC, anon, authenticated` y `GRANT SELECT, INSERT, UPDATE TO service_role`.
  - Crear `public.approve_company_referral(p_referral_id uuid, p_actor_id uuid)` (`SECURITY DEFINER SET search_path = ''`, `REVOKE ALL FROM PUBLIC, anon, authenticated`, `GRANT EXECUTE TO service_role`) que bloquea referido y contrato `FOR UPDATE`, valida estado y suma `bonus_seats` a `seat_count` y `bonus_seats`.
- [ ] **Step 2: Aplicar en Staging (`evkxbvrbncbtpyvirzee`) vía `supabase_mcp` y verificar constraints/advisors**
- [ ] **Step 3: Commit de la migración**

---

### Task 2: Backend — Pulso Ejecutivo 30d + Alertas + Empresas 2.0 (Vigencia, Health Score y Checklist)

**Files:**
- Create: `services/api/src/modules/admin/healthScore.js`
- Modify: `services/api/src/modules/admin/admin.system.js`
- Modify: `services/api/src/modules/tenancy/contracts.repository.js`
- Modify: `services/api/src/modules/tenancy/contracts.routes.js`
- Test: `services/api/tests/modules/adminPhase2OverviewAndHealth.test.js`

- [ ] **Step 1: Escribir tests unitarios y HTTP en Jest (`TDD Red`)**
  - Fórmula pura `computeCompanyHealthScore` (`healthy` ≥75, `attention` 45–74, `risk` <45) y `computeOnboardingChecklist` (5 hitos).
  - `GET /api/contracts/admin/cartera` devuelve cada empresa enriquecida con `health` (`{ score, status }`), `onboarding` (`{ completed, total: 5, steps }`), `contract_starts_on`, `contract_ends_on`, `bonus_seats` y `daysUntilRenewal`.
  - `PUT /api/contracts/admin/:companyId` acepta `contract_starts_on` y `contract_ends_on` opcionales validando `contract_ends_on >= contract_starts_on` (`400` si invertidas).
  - `GET /api/admin/overview-summary` devuelve métricas 30d (`tenants`, `licenses`, `activity30d`, `support`, `satisfaction`, `aiCost30dUsd` solo si `ai_cost:view`, y `alerts` accionables), filtradas por `kam_id` cuando `req.staffRole === 'kam'`.
- [ ] **Step 2: Implementar `healthScore.js`, `admin.system.js`, `contracts.repository.js` y `contracts.routes.js`**
- [ ] **Step 3: Verificar `npm run check ; npm test` en `services/api` y hacer commit**

---

### Task 3: Backend — Usuarios Multicriterio + Exportador CSV y Referidos B2B ("HR Champions")

**Files:**
- Modify: `services/api/src/modules/admin/admin.users.js`
- Modify: `services/api/src/modules/admin/admin.codes.js`
- Modify: `services/api/src/platform/email/tenancy.js`
- Test: `services/api/tests/modules/adminPhase2UsersAndReferrals.test.js`

- [ ] **Step 1: Escribir tests HTTP en Jest (`TDD Red`)**
  - `GET /api/admin/users` soporta filtros `company_id`, `area` (resolviendo `activated_user_id` desde `company_allowlist`), `pais`, `locale` (`preferred_locale`), `role` (`user` | `company_admin`), `status` (`active` | `suspended`) y `search` (nombre o email sin `.or()` inseguro).
  - `GET /api/admin/users/export?columns=...` valida columnas permitidas, oculta `email` salvo para `super_admin`, neutraliza fórmulas Excel, emite UTF-8 BOM y graba `users.exported` en `platform_audit_logs`.
  - `GET /api/admin/referrals` (`codes:view`, filtrado por cartera para `kam`), `POST /api/admin/referrals` (`codes:manage`, `kam` solo para empresas referentes de su cartera), `PATCH /api/admin/referrals/:id` (`codes:manage` para vincular `referred_company_id` → `pending_approval` o revocar) y `POST /api/admin/referrals/:id/approve` (`companies:manage_all` exclusivo `super_admin`: invoca RPC `approve_company_referral`, envía email opcional de agradecimiento bilingüe con `buildHrReferralRewardEmail` y audita `referral.rewarded`).
- [ ] **Step 2: Implementar `admin.users.js`, `admin.codes.js` y `buildHrReferralRewardEmail` en `tenancy.js`**
- [ ] **Step 3: Verificar `npm run check ; npm test` en `services/api` y hacer commit**

---

### Task 4: Frontend — `OverviewTab` 2.0, `Empresas` 2.0 (Health Score + Vigencia + Checklist), `UsersTab` Report Builder y `CodesTab` Referidos HR

**Files:**
- Modify: `apps/web/src/components/admin/tabs/OverviewTab.jsx`
- Modify: `apps/web/src/components/admin/tabs/B2BTab.jsx`
- Modify: `apps/web/src/features/contracts/ContractEditor.jsx`
- Modify: `apps/web/src/features/contracts/CompanyPanel.jsx`
- Modify: `apps/web/src/components/admin/tabs/UsersTab.jsx`
- Modify: `apps/web/src/components/admin/tabs/CodesTab.jsx`
- Modify: `apps/web/src/pages/Admin.jsx`
- Create: `apps/web/src/components/admin/tabs/Phase2Modules.test.jsx`

- [ ] **Step 1: Escribir tests en Vitest (`Phase2Modules.test.jsx` — `TDD Red`)**
  - `OverviewTab`: renderiza KPIs ejecutivos, alertas accionables (con navegación al tab destino) y oculta tarjeta de Costo IA para roles sin `ai_cost:view`.
  - `B2BTab` / `ContractEditor` / `CompanyPanel`: muestra semáforo Health Score, badge de renovación (`Renueva en X días` / `Vencido`), inputs `Inicio de contrato` y `Fin de contrato` y el Checklist de Onboarding de 5 pasos.
  - `UsersTab`: renderiza barra de filtros multicriterio + modal Constructor de Reporte CSV (ocultando opción `Correo electrónico` para roles distintos de `super_admin`).
  - `CodesTab`: alterna entre `Códigos Promocionales` y `Referidos HR (B2B)`, mostrando botón `Aprobar y Acreditar Cupos` solo a `super_admin`.
- [ ] **Step 2: Implementar los 6 componentes actualizados**
- [ ] **Step 3: Verificar `npx vitest run ; npm run build` en `apps/web` y hacer commit**

---

### Task 5: Documentación Viva (`HANDOFF_ACTUAL.md`, `ESTADO_REFACTOR.md`, `CLAUDE.md`, `AGENTS.md`), PR y Auditoría `@claude`

- [ ] **Step 1: Actualizar documentación obligatoria por PR y verificar suites completas Backend + Frontend**
- [ ] **Step 2: Subir rama `superadmin-v2-phase2`, abrir PR hacia `superadmin-v2-phase1` (o `main`), lanzar `@claude` y cerrar cualquier hallazgo**
