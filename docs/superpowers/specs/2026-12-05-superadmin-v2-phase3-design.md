# ELVIA — Super Admin 2.0 · Fase 3: FinOps (Revenue & P&L + Costo IA 2.0 con Alertas)

> **Fecha:** 2026-12-05
> **Rama:** `superadmin-v2-phase3` (apilada sobre `superadmin-v2-phase2` / PR #51)
> **Estado:** Diseño técnico validado e implementación ejecutable
> **Referencia maestra:** [`2026-12-04-superadmin-v2-design.md`](2026-12-04-superadmin-v2-design.md) (§2 Fase 3)

---

## 1. Objetivo de la Fase 3

Transformar el dominio **FinOps y Rentabilidad** de `/admin` (actualmente un placeholder de cartera en `RevenuePlaceholderTab.jsx` y un resumen básico por tenant en `AiCostTab.jsx`) en un motor financiero y de control de costos de nivel SaaS B2B Enterprise:

1. **Módulo `Revenue y P&L` (`revenue:view` / `revenue:manage` — `super_admin` y `finance`)**:
   - Extensión monetaria multimoneda sobre `public.company_contracts` (moneda de facturación, monto local, tipo de cambio, equivalente USD, periodicidad, estado de cobro, monto pagado, fechas de factura/vencimiento/pago y notas financieras), aislada de `company_portfolio` para no filtrar montos confidenciales a `support`, `customer_success` ni `kam`.
   - Libro de gastos operativos `public.finance_expenses` (manuales y recurrentes con clonación mensual en 1 clic).
   - Estado de Resultados (P&L) mensual en tiempo real: **MRR**, **ARR**, **Ingreso Reconocido del Mes**, **Cuentas por Cobrar (AR)** y **Cartera Vencida**, **COGS IA en vivo** (cruzado automáticamente desde `ai_usage`), **Margen Bruto Global y por Cliente B2B**, **OPEX por categoría** y **EBITDA / Margen EBITDA**.
2. **Módulo `Costo IA 2.0` (`ai_cost:view` para `super_admin` y `finance`; `ai_cost:manage` exclusivo `super_admin`)**:
   - Instrumentación automática de **Google Cloud Text-to-Speech (Chirp 3 HD)** (`chirp-3-hd`, \$30 USD / 1M caracteres) y **OpenAI TTS** (`tts-1`, \$15 USD / 1M caracteres) dentro del ledger unificado `public.ai_usage` y `rates.js`.
   - Desglose multidimensional: **por Tenant**, **por Proveedor/Modelo** (Claude Sonnet 4.6, Claude Haiku 4.5, DeepSeek, Google Chirp 3 HD, OpenAI TTS), **por Tarea (`task`)** y **Top Usuarios** con preservación estricta de privacidad (identificador anonimizado `Participante #xxxxxxxx` para `finance`, sin exponer nombres ni correos de candidatos).
   - **Presupuestos Mensuales y Alertas Automáticas (`70%` / `90%` / `100%`)**: tabla `public.ai_cost_budgets` (presupuesto global de plataforma y presupuestos por tenant), motor idempotente `evaluateAiBudgetsAndNotify` con envío de correo corporativo bilingüe vía Resend (`buildAiBudgetAlertEmail`), disparo vía Railway Cron (`POST /api/admin/cron/check-ai-budgets`) y evaluación manual bajo demanda por `super_admin`.

---

## 2. Diseño de Base de Datos (`20261205050000_superadmin_v2_phase3_finops_and_ai_budgets.sql`)

### 2.1 Extensión Financiera en `public.company_contracts`
Columnas agregadas con defaults seguros compatibles con todos los contratos existentes:
- `billing_currency text NOT NULL DEFAULT 'USD' CHECK (billing_currency IN ('USD', 'MXN', 'COP', 'CLP', 'PEN', 'ARS', 'EUR'))`
- `contract_value_local numeric(14,2) NOT NULL DEFAULT 0 CHECK (contract_value_local >= 0)`
- `fx_rate_to_usd numeric(14,6) NOT NULL DEFAULT 1 CHECK (fx_rate_to_usd > 0)`
- `contract_value_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (contract_value_usd >= 0)`
- `billing_frequency text NOT NULL DEFAULT 'annual' CHECK (billing_frequency IN ('monthly', 'quarterly', 'semiannual', 'annual', 'one_time'))`
- `payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('draft', 'pending', 'partial', 'paid', 'overdue'))`
- `amount_paid_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (amount_paid_usd >= 0)`
- `invoice_issued_on date NULL`
- `payment_due_on date NULL`
- `paid_on date NULL`
- `finance_notes text NULL`

> **Invariante de confidencialidad comercial:** `public.company_portfolio` NO expone estas columnas financieras, ya que `company_portfolio` alimenta `GET /api/contracts/admin/cartera` para roles operativos (`kam`, `customer_success`, `support`). Solo los endpoints protegidos con `revenue:view` leen las variables monetarias.

### 2.2 Tabla `public.finance_expenses` (OPEX Mensual y Recurrente)
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `period_month date NOT NULL` con `CHECK (EXTRACT(DAY FROM period_month) = 1)`
- `category text NOT NULL CHECK (category IN ('payroll', 'cloud_infra', 'ai_apis', 'saas_licenses', 'marketing_sales', 'legal_admin', 'taxes_fees', 'other'))`
- `vendor_or_concept text NOT NULL`
- `currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'MXN', 'COP', 'CLP', 'PEN', 'ARS', 'EUR'))`
- `amount_local numeric(14,2) NOT NULL CHECK (amount_local >= 0)`
- `amount_usd numeric(14,2) NOT NULL CHECK (amount_usd >= 0)`
- `is_recurring boolean NOT NULL DEFAULT false`
- `notes text NULL`
- `created_by uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL`
- `updated_at timestamptz NOT NULL DEFAULT now()`
- `created_at timestamptz NOT NULL DEFAULT now()`
- RLS habilitado, `REVOKE ALL FROM PUBLIC, anon, authenticated`, `GRANT SELECT, INSERT, UPDATE, DELETE TO service_role`.

### 2.3 Tabla `public.ai_cost_budgets` y RPCs de Desglose `ai_usage`
- `public.ai_cost_budgets`:
  - `scope_type IN ('global', 'company')`, índices únicos parciales para `global` (máx. 1 fila global) y `(company_id)` cuando `scope_type = 'company'`.
  - `monthly_budget_usd numeric(12,2) NOT NULL CHECK (monthly_budget_usd > 0)`
  - `alert_email text NULL`
  - `notify_70`, `notify_90`, `notify_100` (`boolean NOT NULL DEFAULT true`)
  - `last_alert_period date NULL` y `last_alert_threshold integer NOT NULL DEFAULT 0 CHECK (last_alert_threshold IN (0, 70, 90, 100))` para garantizar idempotencia mensual (nunca re-enviar el mismo umbral dentro del mismo mes calendario).
  - RLS habilitado, `REVOKE ALL FROM PUBLIC, anon, authenticated`, `GRANT SELECT, INSERT, UPDATE, DELETE TO service_role`.
- RPCs de agregación (`SET search_path = ''`, solo `service_role`):
  - `public.ai_usage_period_summary(p_from timestamptz, p_to timestamptz)` → `(company_id, provider, model, calls, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens)` para acotar exactamente meses cerrados en el P&L.
  - `public.ai_usage_by_task(p_since timestamptz)` → `(task, provider, model, calls, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens)`.
  - `public.ai_usage_top_users(p_since timestamptz, p_limit integer DEFAULT 25)` → `(user_id, company_id, provider, model, calls, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens)`.

---

## 3. Diseño Backend (`services/api`)

1. **Tarifas y Telemetría TTS (`platform/ai/cost/rates.js`, `ledger.js`, `report.js`, `modules/interview/interview.tts.js`)**:
   - `rates.js`: incorpora `'chirp-3-hd'` (`input: 30.00` USD / 1M chars, `unit: 'chars'`) y `'tts-1'` (`input: 15.00` USD / 1M chars, `unit: 'chars'`), manteniendo intactos los modelos LLM existentes.
   - `ledger.js`: `normalizeUsage` soporta `google_tts` y `openai_tts` leyendo `raw.characters ?? raw.input_tokens ?? 0`.
   - `interview.tts.js`: tras sintetizar audio exitosamente en Google TTS o respaldo OpenAI, registra `recordCost({ tenant, userId, task: 'interview.tts', provider, model, usage: { characters: safeText.length } })` en modo fire-and-forget usando `getAiContext()`.
   - `report.js`: exporta `aggregateByModel(rows)`, `aggregateByTask(rows)` y `aggregateTopUsers(rows, { companyNames, userProfiles, includePii })` además de `aggregateByTenant`.

2. **Cálculos Financieros Puros (`modules/admin/finopsMath.js`)**:
   - `normalizeContractMonthlyUsd(contract)`: convierte `monthly` (`/1`), `quarterly` (`/3`), `semiannual` (`/6`), `annual` (`/12`) y `one_time` (amortizado sobre meses de vigencia `contract_starts_on..contract_ends_on` o `Math.max(1, Math.round(license_days / 30))`, separando `mrrUsd` recurrente de `recognizedMonthlyUsd`).
   - `isContractActiveInMonth(contract, monthStartStr, monthEndStr)`: determina si el contrato participa en el mes consultado.
   - `computeFinancialSummary({ contracts, aiTenantCosts, expenses, todayStr, monthStr })`: devuelve KPIs exactos (`mrrUsd`, `arrUsd`, `recognizedRevenueUsd`, `cashCollectedUsd`, `accountsReceivableUsd`, `overdueReceivableUsd`, `cogsAiUsd`, `grossProfitUsd`, `grossMarginPct`, `totalOpexUsd`, `ebitdaUsd`, `ebitdaMarginPct`), desglose `opexByCategory` y filas de contratos enriquecidas con `aiCostUsd`, `grossProfitUsd` y `grossMarginPct`.

3. **Rutas de Revenue & P&L (`modules/admin/admin.revenue.js`)**:
   - `GET /api/admin/revenue/summary?month=YYYY-MM` (`revenue:view`)
   - `PATCH /api/admin/revenue/contracts/:companyId` (`revenue:manage`, audita `finance.contract_updated`)
   - `POST /api/admin/revenue/expenses` (`revenue:manage`, audita `finance.expense_created`)
   - `PATCH /api/admin/revenue/expenses/:id` (`revenue:manage`, audita `finance.expense_updated`)
   - `DELETE /api/admin/revenue/expenses/:id` (`revenue:manage`, audita `finance.expense_deleted`)
   - `POST /api/admin/revenue/expenses/clone-recurring` (`revenue:manage`, audita `finance.recurring_cloned`)

4. **Rutas de Costo IA 2.0 y Presupuestos (`modules/admin/admin.aiCost.js` + `admin.cron.js` + `platform/email/transactional.js`)**:
   - `GET /api/admin/ai-cost?days=30` (`ai_cost:view`): mantiene compatibilidad hacia atrás (`since`, `days`, `totals`, `tenants`) y añade `byModel`, `byTask`, `topUsers` (con PII enmascarada/anonimizada para `finance`) y `budgetsStatus` (gasto MTD vs presupuesto mensual).
   - `GET /api/admin/ai-cost/budgets` (`ai_cost:view`)
   - `PUT /api/admin/ai-cost/budgets` (`ai_cost:manage` — solo `super_admin`, audita `ai_cost.budget_saved`)
   - `DELETE /api/admin/ai-cost/budgets/:id` (`ai_cost:manage` — solo `super_admin`, audita `ai_cost.budget_deleted`)
   - `POST /api/admin/ai-cost/budgets/check` (`ai_cost:manage` — solo `super_admin`) y `POST /api/admin/cron/check-ai-budgets` (`requireCronSecret` con `timingSafeEqual`).

---

## 4. Diseño Frontend (`apps/web`)

1. **`RevenueTab.jsx` (reemplaza `RevenuePlaceholderTab.jsx` en `Admin.jsx`)**:
   - Selector de mes contable (`YYYY-MM`) + botón `Actualizar`.
   - 6 tarjetas KPI ejecutivas: **MRR / ARR**, **Ingreso Reconocido (Mes)**, **Cuentas por Cobrar (con alerta de vencidas)**, **Margen Bruto (cruzado con Costo IA)**, **OPEX Operativo**, **EBITDA Mensual**.
   - **Cascada P&L Visual**: barra comparativa de Ingresos → COGS IA → Utilidad Bruta → OPEX por categoría → EBITDA.
   - Sub-pestañas operativas:
     1. **Rentabilidad y Facturación por Cliente B2B**: tabla con valor contractual, moneda, periodicidad, estado de cobro (`Pagado`, `Parcial`, `Pendiente`, `Vencido`, `Borrador`), saldo por cobrar, costo IA del mes, margen bruto `%` y modal de edición financiera (`revenue:manage`).
     2. **Gastos Operativos (OPEX)**: alta/edición/eliminación de gastos manuales o recurrentes y botón `"Clonar recurrentes del mes anterior"`.
2. **`AiCostTab.jsx` 2.0**:
   - KPIs separados para **Costo Total Estimado**, **Llamadas LLM**, **Caracteres Voz TTS (Chirp 3 HD / OpenAI)** y **Estado de Presupuesto Global MTD**.
   - Sub-vistas: **Por Tenant**, **Por Modelo y Voz TTS**, **Por Tarea (`task`)**, **Top Usuarios** y **Presupuestos y Alertas (70% / 90% / 100%)** (lectura de barra de consumo para `finance`, edición/creación/evaluación manual exclusiva para `super_admin`).
