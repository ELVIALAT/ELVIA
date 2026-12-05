# ELVIA — Super Admin 2.0 Fase 2: Pulso Ejecutivo, Empresas 2.0, Usuarios/Reportes y Referidos HR

> **Fecha:** 2026-12-05
> **Rama base:** `superadmin-v2-phase1` (PR #50)
> **Estado:** Diseño aprobado — En ejecución

---

## 1. Objetivo de la Fase 2

Construir sobre los cimientos RBAC e inmutabilidad SOC 2 de la Fase 1 los cuatro módulos operativos y de inteligencia ejecutiva del Centro de Control (`/admin`):

1. **Pulso Ejecutivo Global (`OverviewTab.jsx` + `GET /api/admin/overview-summary`)**: métricas cruzadas de 30 días sobre tenants, utilización de licencias, actividad por herramienta (CV, LinkedIn® Pro, eventos de uso), soporte, satisfacción/recolocación (`CSAT` + `% placed`), costo IA (restringido a `super_admin` y `finance`) y panel accionable **"Alertas de Acción Inmediata"**, respetando el aislamiento de cartera de `kam`.
2. **Empresas 2.0 (`B2BTab.jsx`, `CompanyPanel.jsx`, `ContractEditor.jsx`)**: fechas de vigencia contractual (`contract_starts_on`, `contract_ends_on`), **Customer Health Score automático (`0–100`, Verde/Ámbar/Rojo)** y **Checklist de Onboarding B2B** de 5 hitos.
3. **Usuarios y Constructor de Reportes (`UsersTab.jsx` + `GET /api/admin/users` + `/users/export`)**: filtros multicriterio server-side (Empresa, Área, País, Idioma, Rol, Estado, Búsqueda) y constructor de reportes CSV UTF-8 BOM seleccionando columnas, con minimización de PII (`email` exclusivo `super_admin`) y auditoría obligatoria (`users.exported`).
4. **Programa de Referidos B2B "HR Champions" (`CodesTab.jsx` + `public.company_referrals` + RPC `approve_company_referral`)**: generación de códigos de referido para líderes de RR. HH., vinculación de empresa referida y acreditación atómica en 1 clic por `super_admin` sumando `+bonus_seats` al contrato referente, auditando `referral.rewarded` y enviando correo de agradecimiento vía Resend.

---

## 2. Diseño de Base de Datos (`20261205030000_superadmin_v2_phase2_contracts_and_referrals.sql`)

1. **Extensión de `public.company_contracts`**:
   - `contract_starts_on date NULL`
   - `contract_ends_on date NULL`
   - `bonus_seats integer NOT NULL DEFAULT 0 CHECK (bonus_seats >= 0)`
   - Constraint `company_contracts_dates_check CHECK (contract_ends_on IS NULL OR contract_starts_on IS NULL OR contract_ends_on >= contract_starts_on)`
2. **Actualización de `public.company_portfolio` (`CREATE OR REPLACE VIEW ... WITH (security_invoker = true)`)**:
   - Conserva el orden exacto de todas las columnas existentes y añade al final: `ct.contract_starts_on, ct.contract_ends_on, coalesce(ct.bonus_seats, 0) AS bonus_seats`.
3. **Tabla `public.company_referrals`**:
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `code text UNIQUE NOT NULL`
   - `referrer_company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE`
   - `referrer_contact_name text NOT NULL`
   - `referrer_contact_email text NULL`
   - `bonus_seats integer NOT NULL DEFAULT 5 CHECK (bonus_seats BETWEEN 1 AND 500)`
   - `referred_company_id uuid NULL REFERENCES public.companies(id) ON DELETE SET NULL`
   - `status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending_approval', 'rewarded', 'revoked'))`
   - `notes text NULL`
   - `created_by uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL`
   - `approved_by uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL`
   - `rewarded_at timestamptz NULL`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - Constraint `company_referrals_not_self CHECK (referred_company_id IS NULL OR referred_company_id <> referrer_company_id)`
   - RLS activo + `REVOKE ALL FROM PUBLIC, anon, authenticated` + `GRANT SELECT, INSERT, UPDATE ON public.company_referrals TO service_role`.
4. **RPC Atómica `public.approve_company_referral(p_referral_id uuid, p_actor_id uuid)`**:
   - `SECURITY DEFINER SET search_path = ''`, ejecutable únicamente por `service_role` (`REVOKE ALL FROM PUBLIC, anon, authenticated`).
   - Bloquea con `FOR UPDATE` la fila de `company_referrals` (exigiendo `status IN ('active', 'pending_approval')` y `referred_company_id IS NOT NULL`) y el contrato en `company_contracts` de `referrer_company_id`, incrementando `seat_count = seat_count + bonus_seats` y `bonus_seats = bonus_seats + v_ref.bonus_seats`, y marcando `status = 'rewarded', approved_by = p_actor_id, rewarded_at = now()` en una sola transacción.

---

## 3. Reglas de Cálculo, Seguridad y Minimización de PII

- **Fórmula de Customer Health Score (`0–100`)**:
  - **Activación (hasta 50 pts)**: `(activated / max(1, seat_count)) * 50` (acotado a `0..50`).
  - **Adopción de módulos (hasta 30 pts)**: promedio de completitud (`autoconocimiento`, `cv`, `linkedin` en `company_module_progress`) sobre participantes activados `× 0.30` (si aún no hay activados en contrato recién iniciado `≤14d`, base neutral `15 pts`).
  - **Pulso de Soporte y CSAT (hasta 20 pts)**: parte de `20 pts` (o `(avg_csat / 5) * 20` cuando existe feedback), restando `8 pts` por cada ticket abierto sin atender `>24h` (mínimo `0`).
  - **Semáforo**: `≥ 75` → `'healthy'` (Verde), `45–74` → `'attention'` (Ámbar), `< 45` → `'risk'` (Rojo).
- **Aislamiento y Permisos**:
  - `GET /api/admin/overview-summary`: solo expone `aiCost30dUsd` cuando `hasStaffPermission(req.staffRole, 'ai_cost:view')` (`super_admin` y `finance`); para `kam` todos los indicadores y alertas se filtran estrictamente a `company_contracts.kam_id = req.user.id`.
  - `GET /api/admin/users` y `GET /api/admin/users/export`: requiere `users:view`; la columna `email_principal` solo se entrega en exportación CSV a `super_admin` (para `customer_success` y `support` se omite o enmascara en exportaciones masivas, evitando exfiltración masiva de correos). Toda exportación registra `users.exported` (`category: 'export'`, `severity: 'warning'`) y protege contra CSV formula injection.
  - Referidos HR (`/api/admin/referrals`): lectura con `codes:view`, creación/vinculación con `codes:manage` (`kam` restringido a empresas referentes de su cartera), y **aprobación/acreditación de cupos (`POST /referrals/:id/approve`) exclusiva para `super_admin` (`companies:manage_all`)**.
