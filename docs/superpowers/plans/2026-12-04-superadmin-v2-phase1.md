# Super Admin 2.0 — Fase 1 (Fundación, Limpieza B2C, RBAC Interno, Plataforma/2FA y Audit Log SOC 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar el Super Admin híbrido heredado en un Centro de Control B2B unificado bajo `/admin` con menú agrupado en 5 dominios (manteniendo `Franquicias` visible y archivando `Suscripciones`/`Lista de Espera` en `legacy-b2c/`), RBAC compartido para 6 roles internos, módulo `Plataforma` con salud real + `Conocimiento IA` + enrolamiento `2FA TOTP`, y un `Audit Log` inmutable (`append-only`) estándar SOC 2 sin PII en claro.

**Architecture:** Una matriz estática de capacidades (`STAFF_PERMISSIONS`) espejo entre `services/api/src/modules/identity/staffPermissions.js` y `apps/web/src/features/staff/permissions.js` gobierna tanto el filtrado visual de los 5 bloques del sidebar como el enforcement en API mediante `requireStaffPermission(permission)` (registrando intentos `403` en auditoría). En PostgreSQL (`ELVIA LAT Ref` primero), `public.platform_audit_logs` consolida la trazabilidad administrativa y de tenants con un trigger `BEFORE UPDATE OR DELETE` que garantiza inmutabilidad estricta y sanitización SHA-256 de correos/IPs.

**Tech Stack:** PostgreSQL 17 (Supabase + RLS + Triggers `SECURITY DEFINER`), Node.js 22 + Express 4 + Zod 4 + Jest 30 + Supertest, React + Vite + Tailwind CSS + Phosphor Icons + Vitest.

## Global Constraints

- **Shell Windows PowerShell 5.1:** NUNCA encadenar comandos con `&&` ni `||`; usar siempre `;`.
- **Branding:** Usar siempre `ELVIA` (sin símbolo `®`) y `LinkedIn® Pro`. Cero referencias a `Optima` ni a `Microsoft Clarity`.
- **Español neutro:** Tuteo profesional empático (`tú`), sin voseo ni `vosotros`.
- **Protección PII y Seguridad:** Cero emails o IPs en claro en `platform_audit_logs` (usar hash SHA-256 truncado o completo y redactar secretos). Nunca devolver `err.message` crudo al cliente en respuestas `5xx`. Todos los endpoints `/api/admin/*` deben emitir `Cache-Control: no-store` y el frontend consumir con `cache: 'no-store'`.
- **Invariante `super_admin`:** El rol `super_admin` jamás se otorga desde formularios web (`POST /api/admin/team` y `PATCH /api/admin/team/:id` solo admiten `['kam', 'customer_success', 'support', 'marketing', 'finance']`) ni desde `profiles.role`. Preservar intactos los triggers de `20261129000000_guard_privileged_profile_columns.sql`.
- **Protocolo Seguro Supabase MCP:** Aplicar migraciones únicamente sobre Staging (`evkxbvrbncbtpyvirzee`, `ELVIA LAT Ref`) tras escribir el archivo en `supabase/migrations/`. Prohibido consultar filas con PII o tocar Producción (`rmzcjvahdriunedyylbe`) sin autorización explícita.

---

## Mapa de Archivos de la Fase 1

### Base de Datos (`supabase/`)
- **Crear:** `supabase/migrations/20261205010000_superadmin_v2_phase1_rbac_and_audit.sql` — Amplía `administrators_role_check`, trigger `provision_internal_staff` y `validate_company_contract`; crea `public.platform_audit_logs` con trigger `append-only`, índices y backfill sanitizado desde `public.tenant_audit_log`.

### Backend (`services/api/`)
- **Crear:** `services/api/src/modules/identity/staffPermissions.js` — Constantes `STAFF_ROLES`, `MANAGEABLE_STAFF_ROLES`, `STAFF_PERMISSIONS` y helper `hasStaffPermission(role, permission)`.
- **Modificar:** `services/api/src/modules/identity/identity.service.js` — Añade `resolveStaffContext(db, userId)` sin modificar la firma ni el retorno de `resolveAdminContext`.
- **Crear:** `services/api/src/modules/admin/audit.service.js` — `sanitizeAuditMetadata`, `hashIdentifier`, `recordAuditEvent` e interfaz de consulta/CSV para `platform_audit_logs`.
- **Modificar:** `services/api/src/middleware/auditAdmin.js` — Conecta mutaciones HTTP administrativas a `recordAuditEvent` evitando duplicados cuando `req._auditRecorded === true`.
- **Crear:** `services/api/src/middleware/requireStaffPermission.js` — Valida capacidad del miembro interno, inyecta `req.staffRole` / `req.staffPermissions`, emite `Cache-Control: no-store` y audita `security.permission_denied` en rechazos `403`.
- **Modificar:** `services/api/src/modules/admin/admin.team.js` — Soporta los 5 roles operativos gestionables (`kam`, `customer_success`, `support`, `marketing`, `finance`), impide auto-modificación y registra eventos semánticos de equipo.
- **Modificar:** `services/api/src/modules/admin/admin.audit.js` — `GET /audit-log` sobre `platform_audit_logs` con filtros multicriterio + KPIs 24h y `GET /audit-log/export` CSV UTF-8 BOM.
- **Modificar:** `services/api/src/modules/admin/admin.system.js` — Amplía `/system-status` (Chirp 3 HD TTS, `AI_NONPII_PROVIDER`, `pg_cron`) y agrega `GET /mfa-readiness`.
- **Modificar:** `services/api/src/modules/admin/admin.config.js`, `admin.knowledge.js`, `admin.marketing.js`, `admin.aiCost.js`, `admin.users.js`, `admin.franchises.js`, `admin.routes.js` — Migra permisos a `requireStaffPermission(...)`, añade `GET /marketing/campaigns-summary` filtrado por cartera para `kam`/`customer_success` y resumen ligero `GET /overview-summary` para no precargar toda la tabla `profiles` en el navegador.
- **Tests Backend:** `services/api/tests/modules/staffPermissionsAndAudit.test.js`, `services/api/tests/modules/adminPhase1Endpoints.test.js` y actualización de `services/api/tests/modules/internalTeam.test.js`.

### Frontend (`apps/web/`)
- **Mover (Archivo B2C):** `SubscriptionsTab.jsx` y `WaitlistTab.jsx` → `apps/web/src/legacy-b2c/` + crear `apps/web/src/legacy-b2c/README.md`.
- **Crear:** `apps/web/src/features/staff/permissions.js` — Espejo exacto de `STAFF_PERMISSIONS`, `STAFF_ROLE_LABELS`, `STAFF_ROLE_DESCRIPTIONS` y `ADMIN_NAV_GROUPS` (5 bloques ejecutivos).
- **Modificar:** `apps/web/src/features/staff/api.js` — `ownInternalProfile` acepta los 6 roles activos e incluye `nombre` y `email`.
- **Crear:** `apps/web/src/components/admin/security/AdminMfaModal.jsx` — Enrolamiento/verificación TOTP (`db.auth.mfa`) para cualquier rol interno.
- **Crear:** `apps/web/src/components/admin/tabs/RevenuePlaceholderTab.jsx` — Vista fundacional del módulo `Revenue y P&L` (con resumen de contratos activos desde cartera y hoja de ruta de Fase 3).
- **Modificar:** `apps/web/src/components/admin/layout/AdminSidebar.jsx` y `AdminLayout.jsx` — Menú agrupado en 5 bloques filtrado por permisos, insignia de rol, botón `"Mi Seguridad (2FA)"` y limpieza de marca `ELVIA`.
- **Modificar:** `apps/web/src/routes/registry.jsx` y `apps/web/src/pages/Admin.jsx` — Redirección `/admin/kam` → `/admin`, ingreso unificado de los 6 roles al mismo layout y eliminación de consultas masivas al montar.
- **Modificar:** `apps/web/src/features/staff/TeamTab.jsx`, `SystemTab.jsx`, `AuditTab.jsx`, `B2BTab.jsx`, `CohortTab.jsx`, `MarketingTab.jsx`, `OverviewTab.jsx`, `UsersTab.jsx`.
- **Tests Frontend:** `apps/web/src/components/admin/layout/AdminSidebar.test.jsx` y `apps/web/src/components/admin/tabs/SystemAndAuditTabs.test.jsx`.

### Documentación Viva
- **Modificar:** `AGENTS.md`, `CLAUDE.md`, `docs/superpowers/HANDOFF_ACTUAL.md`, `docs/superpowers/ESTADO_REFACTOR.md`.

---

### Task 1: Migración PostgreSQL Fase 1 (6 Roles Internos y `platform_audit_logs` Inmutable)

**Files:**
- Create: `supabase/migrations/20261205010000_superadmin_v2_phase1_rbac_and_audit.sql`

**Interfaces:**
- Produces:
  - `public.administrators` admitiendo `('super_admin','kam','customer_success','support','marketing','finance','billing','auditor')` y trigger `provision_internal_staff` en `auth.users` para los 6 roles activos.
  - Tabla `public.platform_audit_logs` (`append-only` vía trigger `trg_platform_audit_logs_immutable`, accesible en `SELECT, INSERT` únicamente por `service_role`).

- [ ] **Step 1: Escribir el archivo de migración transaccional**

Crear `supabase/migrations/20261205010000_superadmin_v2_phase1_rbac_and_audit.sql`:

```sql
BEGIN;

-- 1. Ampliar roles soportados en public.administrators y trigger de provisión interna.
ALTER TABLE public.administrators DROP CONSTRAINT IF EXISTS administrators_role_check;
ALTER TABLE public.administrators ADD CONSTRAINT administrators_role_check
  CHECK (role IN ('super_admin', 'kam', 'customer_success', 'support', 'marketing', 'finance', 'billing', 'auditor'));

CREATE OR REPLACE FUNCTION public.provision_internal_staff() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.administrators(id, email, nombre, role, is_active)
  VALUES (
    NEW.id,
    lower(NEW.email),
    coalesce(nullif(trim(NEW.raw_app_meta_data->>'elvia_staff_name'), ''), split_part(lower(NEW.email), '@', 1)),
    NEW.raw_app_meta_data->>'elvia_staff_role',
    true
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        nombre = EXCLUDED.nombre,
        role = EXCLUDED.role,
        is_active = true;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.provision_internal_staff() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_internal_staff() TO supabase_auth_admin, postgres, service_role;

DROP TRIGGER IF EXISTS provision_internal_staff ON auth.users;
CREATE TRIGGER provision_internal_staff
  AFTER INSERT ON auth.users
  FOR EACH ROW
  WHEN (NEW.raw_app_meta_data->>'elvia_staff_role' IN ('super_admin', 'kam', 'customer_success', 'support', 'marketing', 'finance'))
  EXECUTE FUNCTION public.provision_internal_staff();

-- 2. Permitir responsables activos con rol kam, customer_success, support o super_admin en contratos.
CREATE OR REPLACE FUNCTION public.validate_company_contract() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.companies WHERE id = NEW.company_id FOR NO KEY UPDATE;
  IF NOT EXISTS (
    SELECT 1 FROM public.administrators
    WHERE id = NEW.kam_id
      AND is_active
      AND role IN ('super_admin', 'kam', 'customer_success', 'support')
  ) THEN
    RAISE EXCEPTION 'Responsable no disponible' USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.timezone) THEN
    RAISE EXCEPTION 'Zona horaria inválida' USING ERRCODE = '23514';
  END IF;
  IF NEW.seat_count < (
    SELECT count(*) FROM public.company_allowlist
    WHERE company_id = NEW.company_id
      AND (status <> 'revoked' OR activated_at IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'Los cupos no cubren las licencias ocupadas' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;

-- 3. Tabla unificada e inmutable de auditoría (estándar SOC 2 / ISO 27001).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.platform_audit_logs (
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

CREATE INDEX IF NOT EXISTS platform_audit_logs_created_idx ON public.platform_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS platform_audit_logs_company_idx ON public.platform_audit_logs (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_audit_logs_category_idx ON public.platform_audit_logs (category, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_audit_logs_severity_idx ON public.platform_audit_logs (severity, created_at DESC);

ALTER TABLE public.platform_audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.platform_audit_logs TO service_role;

CREATE OR REPLACE FUNCTION public.prevent_platform_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'platform_audit_logs is append-only and cannot be modified or deleted'
    USING ERRCODE = '42501';
END $$;

REVOKE ALL ON FUNCTION public.prevent_platform_audit_mutation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_platform_audit_logs_immutable ON public.platform_audit_logs;
CREATE TRIGGER trg_platform_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.platform_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_platform_audit_mutation();

-- 4. Backfill inicial desde tenant_audit_log (ocultando emails en claro si existieran en metadata).
INSERT INTO public.platform_audit_logs (
  id, created_at, actor_id, actor_role, company_id, category, action, severity, target_type, target_id, metadata
)
SELECT
  t.id,
  coalesce(t.created_at, now()),
  t.user_id,
  'legacy_audit',
  t.company_id,
  CASE
    WHEN t.action LIKE 'hr_admin%' OR t.action LIKE 'tenant%' THEN 'tenant'
    WHEN t.action LIKE 'allowlist%' OR t.action LIKE 'user_invited%' THEN 'license'
    WHEN t.action LIKE 'config%' THEN 'config'
    ELSE 'tenant'
  END,
  t.action,
  'info',
  t.entity,
  t.entity_id::text,
  jsonb_build_object('source', 'tenant_audit_log_backfill')
FROM public.tenant_audit_log t
ON CONFLICT (id) DO NOTHING;

COMMIT;
```

- [ ] **Step 2: Aplicar migración en Staging (`ELVIA LAT Ref`, `evkxbvrbncbtpyvirzee`) vía MCP**

Usar `supabase_mcp` → `apply_migration` con `project_id: "evkxbvrbncbtpyvirzee"`, `name: "superadmin_v2_phase1_rbac_and_audit"` y el contenido del archivo.

- [ ] **Step 3: Verificar en Staging constraints, inmutabilidad y advisors de seguridad**

Ejecutar en `supabase_mcp` → `execute_sql` sobre `evkxbvrbncbtpyvirzee` (solo metadatos, cero PII):
```sql
SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'public.administrators'::regclass AND conname = 'administrators_role_check';
```
Y ejecutar `get_advisors` (`type: "security"`) sobre `evkxbvrbncbtpyvirzee` confirmando que `platform_audit_logs` tiene RLS activo y cero alertas críticas nuevas.

- [ ] **Step 4: Commit de la migración**

```powershell
git add supabase/migrations/20261205010000_superadmin_v2_phase1_rbac_and_audit.sql ; git commit -m "feat(db): phase 1 internal staff roles and immutable platform audit logs"
```

---

### Task 2: Matriz RBAC (`staffPermissions`), `requireStaffPermission` y Servicio de Auditoría SOC 2

**Files:**
- Create: `services/api/src/modules/identity/staffPermissions.js`
- Modify: `services/api/src/modules/identity/identity.repository.js`
- Modify: `services/api/src/modules/identity/identity.service.js`
- Create: `services/api/src/modules/admin/audit.service.js`
- Modify: `services/api/src/middleware/auditAdmin.js`
- Create: `services/api/src/middleware/requireStaffPermission.js`
- Test: `services/api/tests/modules/staffPermissionsAndAudit.test.js`

**Interfaces:**
- Produces:
  - `STAFF_ROLES`, `MANAGEABLE_STAFF_ROLES`, `STAFF_PERMISSIONS`, `hasStaffPermission(role, permission)`, `getRolePermissions(role)` desde `staffPermissions.js`.
  - `resolveStaffContext(db, userId)` → `{ role, profile, permissions }` (o `{ role: null, profile: null, permissions: [] }`).
  - `recordAuditEvent(entry, { db })`, `sanitizeAuditMetadata(obj)` y `hashIdentifier(raw)` desde `audit.service.js`.
  - `requireStaffPermission(permission)` middleware Express.

- [ ] **Step 1: Escribir los tests unitarios y de integración en fallo (`TDD Red`)**

Crear `services/api/tests/modules/staffPermissionsAndAudit.test.js`:

```javascript
const express = require('express')
const request = require('supertest')
const {
  STAFF_ROLES,
  MANAGEABLE_STAFF_ROLES,
  hasStaffPermission,
} = require('../../src/modules/identity/staffPermissions')
const {
  sanitizeAuditMetadata,
  hashIdentifier,
  recordAuditEvent,
} = require('../../src/modules/admin/audit.service')
const requireStaffPermission = require('../../src/middleware/requireStaffPermission')

describe('staffPermissions — matriz de 6 roles internos', () => {
  test('define los 6 roles activos y excluye super_admin de MANAGEABLE_STAFF_ROLES', () => {
    expect(STAFF_ROLES).toEqual([
      'super_admin',
      'kam',
      'customer_success',
      'support',
      'marketing',
      'finance',
    ])
    expect(MANAGEABLE_STAFF_ROLES).toEqual([
      'kam',
      'customer_success',
      'support',
      'marketing',
      'finance',
    ])
  })

  test('kam y customer_success pueden ver campañas asignadas pero no editar marketing global', () => {
    expect(hasStaffPermission('kam', 'marketing:view_assigned')).toBe(true)
    expect(hasStaffPermission('customer_success', 'marketing:view_assigned')).toBe(true)
    expect(hasStaffPermission('kam', 'marketing:manage')).toBe(false)
    expect(hasStaffPermission('customer_success', 'marketing:manage')).toBe(false)
    expect(hasStaffPermission('marketing', 'marketing:manage')).toBe(true)
  })

  test('finance accede a revenue y ai_cost pero no a team ni audit', () => {
    expect(hasStaffPermission('finance', 'revenue:view')).toBe(true)
    expect(hasStaffPermission('finance', 'ai_cost:view')).toBe(true)
    expect(hasStaffPermission('finance', 'team:manage')).toBe(false)
    expect(hasStaffPermission('finance', 'audit:view')).toBe(false)
  })

  test('super_admin posee todas las capacidades', () => {
    expect(hasStaffPermission('super_admin', 'audit:view')).toBe(true)
    expect(hasStaffPermission('super_admin', 'franchises:manage')).toBe(true)
    expect(hasStaffPermission('super_admin', 'platform:config_manage')).toBe(true)
  })
})

describe('audit.service — sanitización PII y grabación append-only', () => {
  test('hashea correos electrónicos con SHA-256 y redacta secretos recursivamente', () => {
    const clean = sanitizeAuditMetadata({
      targetEmail: 'Candidato.Real@Empresa.com',
      api_token: 'sk-secret-123',
      nested: { note: 'Contacto ana@cliente.mx actualizado', count: 3 },
    })
    expect(clean.targetEmail).toMatch(/^sha256:[0-9a-f]{16}$/)
    expect(clean.api_token).toBe('[REDACTED]')
    expect(clean.nested.note).not.toContain('ana@cliente.mx')
    expect(clean.nested.note).toContain('sha256:')
    expect(clean.nested.count).toBe(3)
  })

  test('hashIdentifier devuelve null para entradas vacías y prefijo sha256 para IP', () => {
    expect(hashIdentifier('')).toBeNull()
    expect(hashIdentifier('192.168.1.50')).toMatch(/^sha256:[0-9a-f]{16}$/)
  })

  test('recordAuditEvent inserta fila sanitizada en platform_audit_logs', async () => {
    const insert = jest.fn().mockResolvedValue({ error: null })
    const fakeDb = { from: jest.fn(() => ({ insert })) }
    await recordAuditEvent(
      {
        actorId: 'u-1',
        actorRole: 'super_admin',
        category: 'team',
        action: 'team.invited',
        metadata: { email: 'nuevo@elvia.lat', role: 'customer_success' },
      },
      { db: fakeDb }
    )
    expect(fakeDb.from).toHaveBeenCalledWith('platform_audit_logs')
    const arg = insert.mock.calls[0][0]
    expect(arg.metadata.email).toMatch(/^sha256:/)
    expect(arg.metadata.role).toBe('customer_success')
  })
})

describe('requireStaffPermission — gating HTTP y auditoría 403', () => {
  test('permite paso con Cache-Control: no-store si el rol tiene el permiso', async () => {
    const app = express()
    const fakeDb = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({ data: { role: 'support', is_active: true }, error: null }),
            }),
          }),
        }),
      }),
    }
    app.use((req, _res, next) => {
      req.user = { id: 'u-sup' }
      req.supabase = fakeDb
      next()
    })
    app.get('/health', requireStaffPermission('platform:health_view'), (req, res) => {
      res.json({ role: req.staffRole })
    })

    const res = await request(app).get('/health').expect(200)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.body.role).toBe('support')
  })

  test('bloquea con 403 y graba security.permission_denied cuando el rol carece de capacidad', async () => {
    const auditInsert = jest.fn().mockResolvedValue({ error: null })
    const fakeAdminDb = { from: jest.fn(() => ({ insert: auditInsert })) }
    const fakeUserDb = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({ data: { role: 'marketing', is_active: true }, error: null }),
            }),
          }),
        }),
      }),
    }

    const app = express()
    app.use((req, _res, next) => {
      req.user = { id: 'u-mkt' }
      req.supabase = fakeUserDb
      next()
    })
    app.get('/audit', requireStaffPermission('audit:view', { auditDb: fakeAdminDb }), (_req, res) => {
      res.json({ ok: true })
    })

    await request(app).get('/audit').expect(403)
    expect(fakeAdminDb.from).toHaveBeenCalledWith('platform_audit_logs')
    expect(auditInsert.mock.calls[0][0].action).toBe('security.permission_denied')
    expect(auditInsert.mock.calls[0][0].severity).toBe('warning')
  })
})
```

- [ ] **Step 2: Ejecutar Jest y confirmar que falla (`FAIL`)**

Run: `cd services/api ; npx jest tests/modules/staffPermissionsAndAudit.test.js`
Expected: FAIL (`Cannot find module '../../src/modules/identity/staffPermissions'`).

- [ ] **Step 3: Implementar `staffPermissions.js`, `resolveStaffContext`, `audit.service.js`, `auditAdmin.js` y `requireStaffPermission.js`**

Crear `services/api/src/modules/identity/staffPermissions.js`:
```javascript
const STAFF_ROLES = [
  'super_admin',
  'kam',
  'customer_success',
  'support',
  'marketing',
  'finance',
]

const MANAGEABLE_STAFF_ROLES = [
  'kam',
  'customer_success',
  'support',
  'marketing',
  'finance',
]

const ALL_CAPABILITIES = [
  'dashboard:view',
  'companies:view_all',
  'companies:view_assigned',
  'companies:manage_assigned',
  'companies:manage_all',
  'cohorts:view',
  'franchises:manage',
  'users:view',
  'users:manage',
  'support:view',
  'support:manage',
  'marketing:view_assigned',
  'marketing:manage',
  'codes:view',
  'codes:manage',
  'revenue:view',
  'revenue:manage',
  'ai_cost:view',
  'ai_cost:manage',
  'team:manage',
  'audit:view',
  'platform:health_view',
  'platform:knowledge_manage',
  'platform:config_manage',
]

const STAFF_PERMISSIONS = {
  super_admin: ALL_CAPABILITIES,
  kam: [
    'dashboard:view',
    'companies:view_assigned',
    'companies:manage_assigned',
    'cohorts:view',
    'support:view',
    'marketing:view_assigned',
    'codes:view',
    'codes:manage',
  ],
  customer_success: [
    'dashboard:view',
    'companies:view_all',
    'companies:view_assigned',
    'companies:manage_assigned',
    'cohorts:view',
    'users:view',
    'support:view',
    'marketing:view_assigned',
    'platform:knowledge_manage',
  ],
  support: [
    'dashboard:view',
    'companies:view_all',
    'companies:view_assigned',
    'users:view',
    'users:manage',
    'support:view',
    'support:manage',
    'platform:health_view',
    'platform:knowledge_manage',
  ],
  marketing: [
    'dashboard:view',
    'marketing:view_assigned',
    'marketing:manage',
    'codes:view',
    'codes:manage',
  ],
  finance: [
    'dashboard:view',
    'companies:view_all',
    'companies:view_assigned',
    'codes:view',
    'revenue:view',
    'revenue:manage',
    'ai_cost:view',
  ],
}

function getRolePermissions(role) {
  return STAFF_PERMISSIONS[role] || []
}

function hasStaffPermission(role, permission) {
  const perms = STAFF_PERMISSIONS[role]
  if (!perms) return false
  return perms.includes(permission)
}

module.exports = {
  STAFF_ROLES,
  MANAGEABLE_STAFF_ROLES,
  ALL_CAPABILITIES,
  STAFF_PERMISSIONS,
  getRolePermissions,
  hasStaffPermission,
}
```

Actualizar `services/api/src/modules/identity/identity.service.js` añadiendo `resolveStaffContext` (sin alterar `resolveAdminContext`):
```javascript
const { STAFF_ROLES, getRolePermissions } = require('./staffPermissions')

const ACTIVE_STAFF_SET = new Set(STAFF_ROLES)

async function resolveStaffContext(db, userId) {
  const { data: adminRecord, error } = await repo.getAdministratorRole(db, userId)
  if (error || !adminRecord || adminRecord.is_active === false || !ACTIVE_STAFF_SET.has(adminRecord.role)) {
    return { role: null, profile: null, permissions: [] }
  }
  return {
    role: adminRecord.role,
    profile: adminRecord,
    permissions: getRolePermissions(adminRecord.role),
  }
}
```
*(Exportar `{ authenticate, resolveAdminContext, resolveStaffContext }`).*

Crear `services/api/src/modules/admin/audit.service.js`:
```javascript
const crypto = require('node:crypto')
const { supabaseAdmin } = require('../../lib/supabase')

const SECRET_KEY_RE = /(password|secret|token|authorization|api_key|apikey|cookie)/i
const EMAIL_GLOBAL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi

function hashIdentifier(raw) {
  if (!raw || typeof raw !== 'string' || !raw.trim()) return null
  const hex = crypto.createHash('sha256').update(raw.trim().toLowerCase()).digest('hex')
  return `sha256:${hex.slice(0, 16)}`
}

function maskEmailsInString(str) {
  return str.replace(EMAIL_GLOBAL_RE, (match) => hashIdentifier(match))
}

function sanitizeAuditMetadata(value, depth = 0) {
  if (depth > 5 || value === null || value === undefined) return value
  if (typeof value === 'string') return maskEmailsInString(value).slice(0, 500)
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (Array.isArray(value)) return value.slice(0, 25).map((item) => sanitizeAuditMetadata(item, depth + 1))
  if (typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY_RE.test(k)) {
        out[k] = '[REDACTED]'
      } else {
        out[k] = sanitizeAuditMetadata(v, depth + 1)
      }
    }
    return out
  }
  return String(value).slice(0, 200)
}

function extractClientIp(req) {
  if (!req) return null
  const forwarded = req.headers?.['cf-connecting-ip'] || req.headers?.['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim()
  }
  return req.ip || null
}

async function recordAuditEvent(
  {
    actorId = null,
    actorRole = null,
    companyId = null,
    category = 'config',
    action,
    severity = 'info',
    targetType = null,
    targetId = null,
    metadata = {},
    req = null,
    statusCode = null,
  },
  { db = supabaseAdmin } = {}
) {
  if (!db || !action) return
  if (req) req._auditRecorded = true

  const entry = {
    actor_id: actorId || req?.user?.id || null,
    actor_role: actorRole || req?.staffRole || req?.adminRole || null,
    company_id: companyId || null,
    category,
    action,
    severity,
    target_type: targetType,
    target_id: targetId ? String(targetId) : null,
    metadata: sanitizeAuditMetadata(metadata || {}),
    http_method: req?.method || null,
    http_path: req?.originalUrl ? req.originalUrl.split('?')[0] : req?.path || null,
    status_code: statusCode ?? null,
    ip_hash: hashIdentifier(extractClientIp(req)),
  }

  try {
    const { error } = await db.from('platform_audit_logs').insert(entry)
    if (error) console.error('[audit.service] Insert failed:', error.code || 'ERR')
  } catch (err) {
    console.error('[audit.service] Unexpected error:', err?.name || 'Error')
  }
}

module.exports = {
  hashIdentifier,
  sanitizeAuditMetadata,
  recordAuditEvent,
}
```

Actualizar `services/api/src/middleware/auditAdmin.js` para registrar también en `platform_audit_logs` cuando la ruta no haya emitido ya un evento semántico (`!req._auditRecorded`), manteniendo compatibilidad con `admin_audit_log`:
```javascript
const { supabaseAdmin } = require('../lib/supabase')
const { recordAuditEvent } = require('../modules/admin/audit.service')

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

function inferCategory(path = '') {
  if (path.startsWith('/team')) return 'team'
  if (path.startsWith('/marketing')) return 'marketing'
  if (path.startsWith('/companies') || path.startsWith('/tenants')) return 'tenant'
  if (path.startsWith('/knowledge') || path.startsWith('/config')) return 'config'
  return 'config'
}

const auditAdmin = (req, res, next) => {
  if (!MUTATING_METHODS.has(req.method)) return next()

  res.on('finish', () => {
    if (!supabaseAdmin || req._auditRecorded) return
    const severity = res.statusCode >= 500 ? 'critical' : res.statusCode >= 400 ? 'warning' : 'info'
    recordAuditEvent({
      actorId: req.user?.id || null,
      actorRole: req.staffRole || req.adminRole || null,
      category: inferCategory(req.path),
      action: `http.${req.method.toLowerCase()}`,
      severity,
      metadata: { path: req.path },
      req,
      statusCode: res.statusCode,
    })
  })

  next()
}

module.exports = auditAdmin
```

Crear `services/api/src/middleware/requireStaffPermission.js`:
```javascript
const { resolveStaffContext } = require('../modules/identity/identity.service')
const { hasStaffPermission } = require('../modules/identity/staffPermissions')
const { recordAuditEvent } = require('../modules/admin/audit.service')
const { supabaseAdmin } = require('../lib/supabase')

function requireStaffPermission(permission, { auditDb } = {}) {
  const permissionsRequired = Array.isArray(permission) ? permission : [permission]

  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store')

    if (!req.user?.id) {
      return res.status(401).json({ error: 'No autenticado' })
    }

    try {
      const ctx = await resolveStaffContext(req.supabase || supabaseAdmin, req.user.id)
      if (!ctx.role) {
        return res.status(403).json({ error: 'Acceso denegado. Cuenta interna requerida.' })
      }

      req.staffRole = ctx.role
      req.staffPermissions = ctx.permissions
      if (ctx.role === 'super_admin') req.adminRole = 'super_admin'

      const allowed = permissionsRequired.some((perm) => hasStaffPermission(ctx.role, perm))
      if (!allowed) {
        await recordAuditEvent(
          {
            actorId: req.user.id,
            actorRole: ctx.role,
            category: 'security',
            action: 'security.permission_denied',
            severity: 'warning',
            metadata: { required: permissionsRequired },
            req,
            statusCode: 403,
          },
          { db: auditDb || supabaseAdmin }
        )
        return res.status(403).json({ error: 'No tienes permisos para realizar esta acción.' })
      }

      return next()
    } catch (err) {
      console.error('[requireStaffPermission] Error:', err?.name || 'Error')
      return res.status(500).json({ error: 'Error verificando permisos internos.' })
    }
  }
}

module.exports = requireStaffPermission
```

- [ ] **Step 4: Ejecutar Jest y confirmar que pasa (`PASS`) sin romper `identity.test.js`**

Run: `cd services/api ; npx jest tests/modules/staffPermissionsAndAudit.test.js tests/modules/identity.test.js`
Expected: PASS en todas las suites.

- [ ] **Step 5: Commit de la capa RBAC y servicio de auditoría**

```powershell
git add services/api/src/modules/identity/staffPermissions.js services/api/src/modules/identity/identity.service.js services/api/src/modules/admin/audit.service.js services/api/src/middleware/auditAdmin.js services/api/src/middleware/requireStaffPermission.js services/api/tests/modules/staffPermissionsAndAudit.test.js ; git commit -m "feat(api): add 6-role staff RBAC middleware and PII-safe SOC2 audit service"
```

---

### Task 3: Actualización de Endpoints Administrativos (`team`, `audit`, `system`, `knowledge`, `marketing`, `overview`, `aiCost`, `users`)

**Files:**
- Modify: `services/api/src/modules/admin/admin.team.js`
- Modify: `services/api/src/modules/admin/admin.audit.js`
- Modify: `services/api/src/modules/admin/admin.system.js`
- Modify: `services/api/src/modules/admin/admin.config.js`
- Modify: `services/api/src/modules/admin/admin.knowledge.js`
- Modify: `services/api/src/modules/admin/admin.marketing.js`
- Modify: `services/api/src/modules/admin/admin.aiCost.js`
- Modify: `services/api/src/modules/admin/admin.users.js`
- Modify: `services/api/src/modules/admin/admin.franchises.js`
- Modify: `services/api/src/modules/admin/admin.routes.js`
- Modify: `services/api/tests/modules/internalTeam.test.js`
- Create: `services/api/tests/modules/adminPhase1Endpoints.test.js`

**Interfaces:**
- Consumes: `requireStaffPermission`, `MANAGEABLE_STAFF_ROLES`, `recordAuditEvent`.
- Produces:
  - `POST /api/admin/team` y `PATCH /api/admin/team/:id` aceptando `['kam', 'customer_success', 'support', 'marketing', 'finance']`, bloqueando auto-modificación (`400`) y grabando auditoría `team.invited` / `team.updated` / `team.invitation_resent`.
  - `GET /api/admin/audit-log` (filtros + KPIs 24h) y `GET /api/admin/audit-log/export` (CSV UTF-8 BOM + evento `audit.exported`).
  - `GET /api/admin/system-status` (`platform:health_view`), `GET /api/admin/mfa-readiness` (`platform:config_manage`), `GET /api/admin/overview-summary` (`dashboard:view`) y `GET /api/admin/marketing/campaigns-summary` (`marketing:view_assigned`, filtrado por `kam_id = req.user.id` cuando `req.staffRole === 'kam'`).

- [ ] **Step 1: Escribir tests de los nuevos endpoints y actualizar `internalTeam.test.js` (`TDD Red`)**

Actualizar `services/api/tests/modules/internalTeam.test.js` para verificar que:
- `POST /team` acepta `customer_success`, `support` y `finance`, sigue rechazando `super_admin` (`400`), e impide que `actor` modifique su propia fila (`PATCH /team/actor` → `400`).
- `GET /marketing/seo` permite lectura a `['super_admin', 'marketing', 'kam', 'customer_success']` mientras `PUT /marketing/seo` exige `['super_admin', 'marketing']`.

Crear `services/api/tests/modules/adminPhase1Endpoints.test.js` cubriendo:
1. `GET /audit-log` filtra por `category` y `severity`, devuelve `{ logs, summary24h }` con `Cache-Control: no-store`.
2. `GET /audit-log/export` devuelve `text/csv; charset=utf-8` con BOM `\uFEFF` y dispara `audit.exported`.
3. `GET /marketing/campaigns-summary` para `kam` consulta únicamente contratos donde `kam_id = req.user.id`.

- [ ] **Step 2: Ejecutar Jest para verificar el fallo inicial (`FAIL`)**

Run: `cd services/api ; npx jest tests/modules/internalTeam.test.js tests/modules/adminPhase1Endpoints.test.js`
Expected: FAIL en las nuevas rutas y roles.

- [ ] **Step 3: Implementar los cambios en los routers de `services/api/src/modules/admin/`**

1. **`admin.team.js`**:
   - Reemplazar `const roles = ['kam', 'marketing']` por `MANAGEABLE_STAFF_ROLES` (`['kam', 'customer_success', 'support', 'marketing', 'finance']`).
   - Actualizar `roleLabels`:
     ```javascript
     const roleLabels = {
       kam: 'Key Account Manager (KAM)',
       customer_success: 'Customer Success',
       support: 'Analista de Soporte',
       marketing: 'Marketing & Growth',
       finance: 'Finanzas & RevOps',
     }
     ```
   - En `PATCH /:id`: si `req.params.id === req.user?.id`, responder `res.status(400).json({ error: 'No puedes modificar ni desactivar tu propia cuenta.' })`.
   - Llamar `recordAuditEvent` en alta (`team.invited`), cambio de rol/estado (`team.updated`) y reenvío (`team.invitation_resent`).

2. **`admin.audit.js`**:
   - Proteger con `requireStaffPermission('audit:view')`.
   - Consultar `public.platform_audit_logs` con join `companies:company_id(name, slug)`, filtros opcionales (`category`, `severity`, `company_id`, `actor_role`, `action`, `from`, `to`), paginado `.range(offset, offset + limit - 1)` (`limit` acotado a `1..100`) y conteos `head: true` de las últimas 24h (`total24h`, `critical24h`, `denied24h`).
   - Añadir `GET /audit-log/export` devolviendo CSV con BOM `\uFEFF` (`Fecha,Categoría,Severidad,Acción,Rol Actor,Empresa,Método,Ruta,Estado,Metadata`) hasta 2,000 filas y llamando `recordAuditEvent({ category: 'export', action: 'audit.exported', severity: 'warning', req, statusCode: 200 })`.

3. **`admin.system.js`**:
   - Proteger `GET /system-status` con `requireStaffPermission('platform:health_view')`. Añadir estados de `tts` (`Google Cloud TTS Chirp 3 HD` vía presencia de `GOOGLE_TTS_API_KEY` o credenciales GCP), `ai` indicando proveedor Non-PII (`process.env.AI_NONPII_PROVIDER || 'claude'`) y `retentionCron` (`Purga CV 180d` activa vía respaldo `/api/admin/cron/purge-expired-cvs` + `pg_cron`).
   - Añadir `GET /mfa-readiness` con `requireStaffPermission('platform:config_manage')`: lista miembros activos de `administrators` indicando `mfaEnrolled` (consultando `supabaseAdmin.auth.admin.mfa.listFactors({ userId })` con fallback seguro `false`) y `requireSuperAdminMfaEnv: process.env.REQUIRE_SUPER_ADMIN_MFA === 'true'` (sin exponer secretos, emails solo visibles para `super_admin` que es dueño de `team`).
   - Añadir `GET /overview-summary` con `requireStaffPermission('dashboard:view')`: devuelve conteos ligeros agregados (`totalUsers`, `b2bParticipants`, `activeCompanies`, `openTickets`) usando `count: 'exact', head: true` en lugar de descargar toda la tabla `profiles`.

4. **`admin.marketing.js`**:
   - `GET /seo`: permitir a `requireStaffPermission('marketing:view_assigned')`.
   - `PUT /seo`: exigir `requireStaffPermission('marketing:manage')` + registrar `recordAuditEvent({ category: 'marketing', action: 'marketing.seo_updated', metadata: { key: req.body.config_key }, req, statusCode: 200 })`.
   - `GET /campaigns-summary`: exigir `requireStaffPermission('marketing:view_assigned')`. Consulta `company_portfolio` filtrando por `kam_id = req.user.id` cuando `req.staffRole === 'kam'`, devolviendo resumen de activación/adopción de campañas de invitación por cliente (`company_id, name, slug, seat_count, activated, pending, default_locale`).

5. **`admin.config.js`, `admin.knowledge.js`, `admin.aiCost.js`, `admin.users.js`, `admin.franchises.js`, `admin.routes.js`**:
   - `admin.config.js`: `requireStaffPermission('platform:config_manage')` + `recordAuditEvent({ category: 'config', action: 'platform.config_updated', metadata: { config_key }, req, statusCode: 200 })`.
   - `admin.knowledge.js`: `requireStaffPermission('platform:knowledge_manage')` + `recordAuditEvent({ category: 'config', action: 'platform.knowledge_uploaded', metadata: { filename: file.originalname, chunks: chunks.length }, req, statusCode: 200 })`.
   - `admin.aiCost.js`: `requireStaffPermission('ai_cost:view')`.
   - `admin.users.js`: lecturas con `requireStaffPermission('users:view')` y mutaciones con `requireStaffPermission('users:manage')`.
   - `admin.franchises.js`: `requireStaffPermission('franchises:manage')`.
   - `admin.routes.js`: aplicar `res.set('Cache-Control', 'no-store')` en el gate autenticado y montar `/team` con `requireStaffPermission('team:manage')`.

- [ ] **Step 4: Ejecutar toda la suite de tests del backend**

Run: `cd services/api ; npm run check ; npm test`
Expected: `node --check` sin errores y el 100% de las suites Jest en verde.

- [ ] **Step 5: Commit de los endpoints administrativos**

```powershell
git add services/api/src/modules/admin services/api/tests/modules/internalTeam.test.js services/api/tests/modules/adminPhase1Endpoints.test.js ; git commit -m "feat(admin-api): wire phase 1 staff permissions, audit export, mfa readiness, and client campaigns"
```

---

### Task 4: Archivo Limpio B2C, Matriz RBAC Frontend, Navegación en 5 Bloques y `"Mi Seguridad (2FA)"`

**Files:**
- Move: `apps/web/src/components/admin/tabs/SubscriptionsTab.jsx` → `apps/web/src/legacy-b2c/SubscriptionsTab.jsx`
- Move: `apps/web/src/components/admin/tabs/WaitlistTab.jsx` → `apps/web/src/legacy-b2c/WaitlistTab.jsx`
- Create: `apps/web/src/legacy-b2c/README.md`
- Create: `apps/web/src/features/staff/permissions.js`
- Modify: `apps/web/src/features/staff/api.js`
- Create: `apps/web/src/components/admin/security/AdminMfaModal.jsx`
- Create: `apps/web/src/components/admin/tabs/RevenuePlaceholderTab.jsx`
- Modify: `apps/web/src/components/admin/layout/AdminSidebar.jsx`
- Modify: `apps/web/src/components/admin/layout/AdminLayout.jsx`
- Modify: `apps/web/src/routes/registry.jsx`
- Modify: `apps/web/src/pages/Admin.jsx`
- Test: `apps/web/src/components/admin/layout/AdminSidebar.test.jsx`

**Interfaces:**
- Produces:
  - `hasStaffPermission(role, perm)`, `getVisibleNavGroups(role)`, `getDefaultTabForRole(role)`, `STAFF_ROLE_LABELS`, `MANAGEABLE_STAFF_ROLES` desde `apps/web/src/features/staff/permissions.js`.
  - `<AdminSidebar role={adminUser.role} ... />` renderizando los 5 bloques ejecutivos (`Pulso Ejecutivo`, `Clientes y Talento` incluyendo `Franquicias`, `Crecimiento y Marca`, `FinOps y Rentabilidad`, `Gobernanza y Plataforma`) y cero pestañas B2C archivadas.
  - `<AdminMfaModal db={db} open={...} onClose={...} />` para enrolamiento TOTP.

- [ ] **Step 1: Escribir el test de navegación y permisos por rol en Vitest (`TDD Red`)**

Crear `apps/web/src/components/admin/layout/AdminSidebar.test.jsx`:

```jsx
import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import AdminSidebar from './AdminSidebar'
import { getVisibleNavGroups } from '../../../features/staff/permissions'

describe('AdminSidebar & RBAC Fase 1', () => {
  it('super_admin ve los 5 bloques ejecutivos incluyendo Franquicias, Revenue y Audit Log, y cero pestañas B2C archivadas', () => {
    render(<AdminSidebar currentTab="overview" onTabChange={vi.fn()} onLogout={vi.fn()} theme="dark" role="super_admin" />)
    expect(screen.getByText('Empresas')).toBeTruthy()
    expect(screen.getByText('Franquicias')).toBeTruthy()
    expect(screen.getByText('Revenue y P&L')).toBeTruthy()
    expect(screen.getByText('Audit Log')).toBeTruthy()
    expect(screen.queryByText(/Suscripciones/i)).toBeNull()
    expect(screen.queryByText(/Lista de Espera/i)).toBeNull()
  })

  it('kam y customer_success ven Empresas, Soporte y Marketing Hub (campañas de clientes), pero no Audit Log ni Equipo ELVIA', () => {
    for (const role of ['kam', 'customer_success']) {
      const groups = getVisibleNavGroups(role)
      const ids = groups.flatMap((g) => g.items.map((i) => i.id))
      expect(ids).toContain('overview')
      expect(ids).toContain('b2b')
      expect(ids).toContain('soporte-b2b')
      expect(ids).toContain('marketing')
      expect(ids).not.toContain('audit')
      expect(ids).not.toContain('team')
      expect(ids).not.toContain('revenue')
    }
  })

  it('finance ve Dashboard, Empresas, Códigos, Revenue y Costo IA únicamente', () => {
    const ids = getVisibleNavGroups('finance').flatMap((g) => g.items.map((i) => i.id))
    expect(ids).toEqual(['overview', 'b2b', 'codigos', 'revenue', 'ai-cost'])
  })

  it('support ve Dashboard, Empresas, Usuarios, Soporte y Plataforma, pero no FinOps ni Marketing', () => {
    const ids = getVisibleNavGroups('support').flatMap((g) => g.items.map((i) => i.id))
    expect(ids).toEqual(['overview', 'b2b', 'users', 'soporte-b2b', 'sistema'])
  })
})
```

- [ ] **Step 2: Ejecutar Vitest y confirmar fallo (`FAIL`)**

Run: `cd apps/web ; $env:VITE_SUPABASE_URL=''; $env:VITE_SUPABASE_ANON_KEY=''; npx vitest run src/components/admin/layout/AdminSidebar.test.jsx`
Expected: FAIL (`Failed to resolve import "../../../features/staff/permissions"`).

- [ ] **Step 3: Archivar B2C e implementar `permissions.js`, `AdminSidebar`, `AdminLayout`, `AdminMfaModal`, `RevenuePlaceholderTab`, `registry.jsx` y `Admin.jsx`**

1. Mover `SubscriptionsTab.jsx` y `WaitlistTab.jsx` a `apps/web/src/legacy-b2c/` y crear `apps/web/src/legacy-b2c/README.md` documentando cómo restaurarlos para la futura fase B2C.
2. Crear `apps/web/src/features/staff/permissions.js` con la misma matriz `STAFF_PERMISSIONS` del backend y `ADMIN_NAV_GROUPS`:
   - Grupo `Pulso Ejecutivo`: `overview` (`Dashboard`, `dashboard:view`)
   - Grupo `Clientes y Talento`: `b2b` (`Empresas`, `companies:view_assigned`), `franquicias` (`Franquicias`, `franchises:manage`), `users` (`Usuarios`, `users:view`), `soporte-b2b` (`Soporte`, `support:view`)
   - Grupo `Crecimiento y Marca`: `marketing` (`Marketing Hub`, `marketing:view_assigned`), `codigos` (`Códigos`, `codes:view`)
   - Grupo `FinOps y Rentabilidad`: `revenue` (`Revenue y P&L`, `revenue:view`), `ai-cost` (`Costo IA`, `ai_cost:view`)
   - Grupo `Gobernanza y Plataforma`: `team` (`Equipo ELVIA`, `team:manage`), `audit` (`Audit Log`, `audit:view`), `sistema` (`Plataforma`, `['platform:health_view', 'platform:knowledge_manage', 'platform:config_manage']`)
3. Actualizar `apps/web/src/features/staff/api.js` para que `ownInternalProfile` acepte `['super_admin', 'kam', 'customer_success', 'support', 'marketing', 'finance']` y seleccione `id,nombre,email,role,is_active`.
4. Crear `apps/web/src/components/admin/security/AdminMfaModal.jsx` usando `db.auth.mfa.listFactors()`, `db.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'ELVIA Control Center' })`, `challenge` y `verify` con íconos `@phosphor-icons/react` (cero emojis).
5. Crear `apps/web/src/components/admin/tabs/RevenuePlaceholderTab.jsx` con diseño limpio mostrando resumen comercial de contratos activos (`contractRequest`) y el bloque arquitectónico listo para Fase 3 (Contratos monetizados, OPEX y EBITDA).
6. Actualizar `AdminSidebar.jsx` y `AdminLayout.jsx`:
   - Renderizar cabeceras de grupo (`Pulso Ejecutivo`, etc.), insignia del rol activo (`STAFF_ROLE_LABELS[role]`), botón `"Mi Seguridad (2FA)"` en el header superior y eliminar cualquier `ELVIA®` reemplazándolo por `ELVIA`.
7. Actualizar `apps/web/src/routes/registry.jsx`: cambiar `{ path: '/admin/kam', redirectTo: '/admin', layout: 'full' }`.
8. Actualizar `apps/web/src/pages/Admin.jsx`:
   - Eliminar la redirección forzada a `MarketingWorkspace` / `KamAccounts` para que los 6 roles entren a `<Dashboard adminUser={adminUser} onLogout={handleLogout} />`.
   - Eliminar el `db.from('profiles').select('*')` y las llamadas a `/api/waitlist`, `landing_stats` y `landing_events` en el montaje inicial. Cargar únicamente `GET /api/admin/overview-summary` cuando `tab === 'overview'` y redirigir cualquier pestaña no autorizada a `overview`.

- [ ] **Step 4: Ejecutar Vitest en `AdminSidebar.test.jsx` y verificar verde (`PASS`)**

Run: `cd apps/web ; $env:VITE_SUPABASE_URL=''; $env:VITE_SUPABASE_ANON_KEY=''; npx vitest run src/components/admin/layout/AdminSidebar.test.jsx`
Expected: PASS (4/4 tests).

- [ ] **Step 5: Commit de la navegación, archivo B2C y asistente 2FA**

```powershell
git add apps/web/src/legacy-b2c apps/web/src/features/staff apps/web/src/components/admin/security apps/web/src/components/admin/tabs/RevenuePlaceholderTab.jsx apps/web/src/components/admin/tabs/SubscriptionsTab.jsx apps/web/src/components/admin/tabs/WaitlistTab.jsx apps/web/src/components/admin/layout apps/web/src/routes/registry.jsx apps/web/src/pages/Admin.jsx ; git commit -m "feat(admin-ui): unify 6-role control center, archive B2C tabs, and add self-service TOTP MFA"
```

---

### Task 5: Rediseño de `TeamTab`, `SystemTab` (`Plataforma`), `AuditTab`, `B2BTab` (+ `Cohortes`), `MarketingTab`, `OverviewTab` y `UsersTab`

**Files:**
- Modify: `apps/web/src/features/staff/TeamTab.jsx`
- Modify: `apps/web/src/components/admin/tabs/SystemTab.jsx`
- Modify: `apps/web/src/components/admin/tabs/AuditTab.jsx`
- Modify: `apps/web/src/components/admin/tabs/B2BTab.jsx`
- Modify: `apps/web/src/components/admin/tabs/CohortTab.jsx`
- Modify: `apps/web/src/components/admin/tabs/MarketingTab.jsx`
- Modify: `apps/web/src/components/admin/tabs/OverviewTab.jsx`
- Modify: `apps/web/src/components/admin/tabs/UsersTab.jsx`
- Create: `apps/web/src/components/admin/tabs/SystemAndAuditTabs.test.jsx`

**Interfaces:**
- Consumes: `hasStaffPermission`, `MANAGEABLE_STAFF_ROLES`, `STAFF_ROLE_LABELS`, endpoints `/api/admin/system-status`, `/api/admin/mfa-readiness`, `/api/admin/audit-log`, `/api/admin/audit-log/export`, `/api/admin/marketing/campaigns-summary`, `/api/admin/overview-summary`.

- [ ] **Step 1: Escribir tests de `SystemTab`, `AuditTab` y `MarketingTab` (`TDD Red`)**

Crear `apps/web/src/components/admin/tabs/SystemAndAuditTabs.test.jsx` comprobando:
1. `SystemTab` NO renderiza `Scripts de Emergencia` ni `CREATE TABLE IF NOT EXISTS public.promo_codes`; para `super_admin` muestra las sub-vistas `Salud y Tareas`, `Parámetros y Seguridad MFA` y `Conocimiento IA`, mientras que para `customer_success` muestra únicamente `Conocimiento IA`.
2. `MarketingTab` NO contiene enlaces a `clarity.microsoft.com`, muestra el resumen de campañas por cliente para `kam` / `customer_success` en modo lectura y oculta la edición SEO cuando el rol no tiene `marketing:manage`.
3. `AuditTab` renderiza tarjetas KPI 24h, selectores de `Categoría` y `Severidad`, y botón `Exportar CSV`.

- [ ] **Step 2: Ejecutar Vitest para confirmar fallo (`FAIL`)**

Run: `cd apps/web ; $env:VITE_SUPABASE_URL=''; $env:VITE_SUPABASE_ANON_KEY=''; npx vitest run src/components/admin/tabs/SystemAndAuditTabs.test.jsx`
Expected: FAIL.

- [ ] **Step 3: Implementar la actualización de las vistas operativas**

1. **`TeamTab.jsx`**:
   - Selector de invitación y edición con los 5 perfiles operativos (`kam`, `customer_success`, `support`, `marketing`, `finance`) mostrando etiquetas y resumen claro de alcance por rol.
   - Ocultar botones de desactivar/cambiar rol sobre la fila del propio usuario autenticado (`member.id === currentUserId`) o sobre `super_admin`.
2. **`SystemTab.jsx` (`Plataforma`)**:
   - Retirar por completo `SQL_COLUMNS`, `SQL_PROMO` y el bloque `Protocolo de Seguridad Máxima`.
   - Sub-pestañas controladas por capacidad:
     - `Salud y Tareas` (`platform:health_view`): tarjetas de estado de Supabase DB, Auth, Claude (`AI_NONPII_PROVIDER`), Google Cloud TTS, Resend, Sentry y Purga Automática 180d.
     - `Parámetros y Seguridad MFA` (`platform:config_manage`): controles de defaults operativos (`landing_config`) + tabla de preparación 2FA del equipo interno (`GET /api/admin/mfa-readiness`).
     - `Conocimiento IA` (`platform:knowledge_manage`): embebe `<KnowledgeTab API_URL={API_URL} db={db} theme={theme} />`.
3. **`AuditTab.jsx`**:
   - Tarjetas superiores (`Eventos 24h`, `Alertas Críticas 24h`, `Accesos Denegados 24h`).
   - Filtros por `Categoría`, `Severidad`, `Empresa` y `Rol`, tabla unificada sobre `platform_audit_logs`, panel/modal de inspección de `metadata` sanitizado y botón `Exportar CSV` conectado a `/api/admin/audit-log/export`.
4. **`B2BTab.jsx` y `CohortTab.jsx`**:
   - Añadir selector superior en `B2BTab.jsx` entre `Cartera de Empresas` y `Seguimiento de Cohortes` (visible cuando `hasStaffPermission(role, 'cohorts:view')`).
   - En `CohortTab.jsx`, retirar cualquier referencia al piloto antiguo ("Telefónica") y permitir filtrar por empresa asignada.
   - Ocultar el botón `+ Nueva Empresa` cuando el rol no posea `companies:manage_all`.
5. **`MarketingTab.jsx`**:
   - Eliminar por completo la tarjeta de Microsoft Clarity y el generador simulado con `setTimeout` y emojis.
   - Mostrar tabla/tarjetas reales de **Campañas de Activación y Adopción por Cliente** (`GET /api/admin/marketing/campaigns-summary`), filtrada automáticamente a la cartera de `kam` o global para `customer_success`, `marketing` y `super_admin`.
   - Mostrar el formulario de **Posicionamiento y SEO Global** únicamente si `hasStaffPermission(role, 'marketing:manage')`, más el bloque conector hacia `ELVIA Marketing & GTM Studio` (Fase 5).
6. **`OverviewTab.jsx` y `UsersTab.jsx`**:
   - `OverviewTab.jsx` consume `summary` ligero desde `/api/admin/overview-summary` mostrando contexto adaptado al rol interno sin requerir descarga completa de `profiles`.
   - `UsersTab.jsx` carga su página de perfiles bajo demanda cuando el usuario abre la pestaña `Usuarios` (dejando lista la base para el motor avanzado de filtros/reportes de Fase 2).

- [ ] **Step 4: Ejecutar Vitest completo y build de producción en `apps/web`**

Run: `cd apps/web ; $env:VITE_SUPABASE_URL=''; $env:VITE_SUPABASE_ANON_KEY=''; npx vitest run ; npm run build`
Expected: Todas las suites Vitest pasando (incluyendo paridad/neutralidad en `LocaleContext.test.jsx`) y `vite build` exitoso.

- [ ] **Step 5: Commit de las pestañas rediseñadas**

```powershell
git add apps/web/src/features/staff/TeamTab.jsx apps/web/src/components/admin/tabs ; git commit -m "feat(admin-tabs): redesign Platform, SOC2 Audit, 6-role Team, B2B Cohorts, and clean Marketing Hub"
```

---

### Task 6: Sincronización Documental Obligatoria y Verificación Final End-to-End

**Files:**
- Modify: `AGENTS.md`
- Modify: `CLAUDE.md`
- Modify: `docs/superpowers/HANDOFF_ACTUAL.md`
- Modify: `docs/superpowers/ESTADO_REFACTOR.md`

- [ ] **Step 1: Actualizar `AGENTS.md` y `CLAUDE.md`**

Añadir de forma idéntica en ambos archivos:
1. La arquitectura RBAC interna de **6 roles** (`super_admin`, `kam`, `customer_success`, `support`, `marketing`, `finance`) gobernada por `staffPermissions.js` + `requireStaffPermission` y auditoría inmutable en `public.platform_audit_logs`.
2. El **Protocolo Seguro de Uso de Supabase MCP** (exclusivo Staging `evkxbvrbncbtpyvirzee`, cero lectura de filas con PII, y flujo obligatorio `Git-first` en `supabase/migrations/`).

- [ ] **Step 2: Actualizar `docs/superpowers/HANDOFF_ACTUAL.md` y `docs/superpowers/ESTADO_REFACTOR.md`**

Registrar en `HANDOFF_ACTUAL.md` (§1, §5.1, §6 y §9) la entrega de **Super Admin 2.0 — Fase 1**, la migración `20261205010000_superadmin_v2_phase1_rbac_and_audit.sql` aplicada en Staging, los nuevos endpoints (`/api/admin/audit-log/export`, `/api/admin/mfa-readiness`, `/api/admin/overview-summary`, `/api/admin/marketing/campaigns-summary`), el archivo B2C en `apps/web/src/legacy-b2c/` y la referencia al roadmap de Fases 2–5 en `docs/superpowers/specs/2026-12-04-superadmin-v2-design.md`. Actualizar conteo de suites/tests en `ESTADO_REFACTOR.md`.

- [ ] **Step 3: Ejecutar verificación integral de Backend, Frontend y Git**

Run Backend:
```powershell
cd services/api ; npm run check ; npm test
```
Run Frontend:
```powershell
cd apps/web ; $env:VITE_SUPABASE_URL=''; $env:VITE_SUPABASE_ANON_KEY=''; npx vitest run ; npm run build
```
Run Git hygiene:
```powershell
git diff --check
```
Expected: 100% de checks, tests y build en verde, sin errores de formato.

- [ ] **Step 4: Commit documental final de la Fase 1**

```powershell
git add AGENTS.md CLAUDE.md docs/superpowers/HANDOFF_ACTUAL.md docs/superpowers/ESTADO_REFACTOR.md ; git commit -m "docs(handoff): document Super Admin v2 Phase 1, 6-role RBAC, SOC2 audit log, and Supabase MCP safety rules"
```
