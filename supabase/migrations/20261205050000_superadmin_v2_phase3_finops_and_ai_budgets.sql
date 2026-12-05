BEGIN;

-- ============================================================================
-- MIGRATION 20261205-05: Super Admin 2.0 — Fase 3 (FinOps: Revenue, OPEX, P&L y Costo IA 2.0)
--
-- Alcance:
--   1. Extiende `public.company_contracts` con variables monetarias multimoneda
--      (moneda, monto local, FX, equivalente USD, frecuencia, estado de cobro,
--      monto cobrado, fechas de factura/vencimiento/pago y notas financieras).
--      No se exponen en `company_portfolio` para preservar confidencialidad RBAC.
--   2. Crea `public.finance_expenses` para gastos operativos (OPEX) manuales y
--      recurrentes por periodo mensual (`YYYY-MM-01`), con RLS y acceso exclusivo
--      a `service_role`.
--   3. Crea `public.ai_cost_budgets` para presupuestos mensuales de IA (global y
--      por empresa) con umbrales 70% / 90% / 100% e idempotencia mensual de alertas.
--   4. Añade RPCs de agregación sobre `public.ai_usage` (`ai_usage_period_summary`,
--      `ai_usage_by_task`, `ai_usage_top_users`) con `SET search_path = ''` y
--      ejecución restringida a `service_role`.
-- ============================================================================

-- 1. Variables financieras en contratos B2B
ALTER TABLE public.company_contracts
  ADD COLUMN IF NOT EXISTS billing_currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS contract_value_local numeric(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fx_rate_to_usd numeric(14, 6) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS contract_value_usd numeric(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billing_frequency text NOT NULL DEFAULT 'annual',
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS amount_paid_usd numeric(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS invoice_issued_on date NULL,
  ADD COLUMN IF NOT EXISTS payment_due_on date NULL,
  ADD COLUMN IF NOT EXISTS paid_on date NULL,
  ADD COLUMN IF NOT EXISTS finance_notes text NULL;

ALTER TABLE public.company_contracts
  DROP CONSTRAINT IF EXISTS company_contracts_billing_currency_check,
  DROP CONSTRAINT IF EXISTS company_contracts_financial_amounts_nonneg,
  DROP CONSTRAINT IF EXISTS company_contracts_billing_frequency_check,
  DROP CONSTRAINT IF EXISTS company_contracts_payment_status_check;

ALTER TABLE public.company_contracts
  ADD CONSTRAINT company_contracts_billing_currency_check
    CHECK (billing_currency IN ('USD', 'MXN', 'COP', 'CLP', 'PEN', 'ARS', 'EUR')),
  ADD CONSTRAINT company_contracts_financial_amounts_nonneg
    CHECK (contract_value_local >= 0 AND fx_rate_to_usd > 0 AND contract_value_usd >= 0 AND amount_paid_usd >= 0),
  ADD CONSTRAINT company_contracts_billing_frequency_check
    CHECK (billing_frequency IN ('monthly', 'quarterly', 'semiannual', 'annual', 'one_time')),
  ADD CONSTRAINT company_contracts_payment_status_check
    CHECK (payment_status IN ('draft', 'pending', 'partial', 'paid', 'overdue'));

-- 2. Libro de Gastos Operativos (OPEX)
CREATE TABLE IF NOT EXISTS public.finance_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_month date NOT NULL,
  category text NOT NULL CHECK (
    category IN (
      'payroll',
      'cloud_infra',
      'ai_apis',
      'saas_licenses',
      'marketing_sales',
      'legal_admin',
      'taxes_fees',
      'other'
    )
  ),
  vendor_or_concept text NOT NULL,
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'MXN', 'COP', 'CLP', 'PEN', 'ARS', 'EUR')),
  amount_local numeric(14, 2) NOT NULL CHECK (amount_local >= 0),
  amount_usd numeric(14, 2) NOT NULL CHECK (amount_usd >= 0),
  is_recurring boolean NOT NULL DEFAULT false,
  notes text NULL,
  created_by uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_expenses_month_first_day CHECK (EXTRACT(DAY FROM period_month) = 1)
);

CREATE INDEX IF NOT EXISTS finance_expenses_period_idx
  ON public.finance_expenses (period_month DESC, category);

ALTER TABLE public.finance_expenses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_expenses FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_expenses TO service_role;

-- 3. Presupuestos Mensuales y Estado de Alertas de Costo IA
CREATE TABLE IF NOT EXISTS public.ai_cost_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_type text NOT NULL CHECK (scope_type IN ('global', 'company')),
  company_id uuid NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  monthly_budget_usd numeric(12, 2) NOT NULL CHECK (monthly_budget_usd > 0),
  alert_email text NULL,
  notify_70 boolean NOT NULL DEFAULT true,
  notify_90 boolean NOT NULL DEFAULT true,
  notify_100 boolean NOT NULL DEFAULT true,
  last_alert_period date NULL,
  last_alert_threshold integer NOT NULL DEFAULT 0 CHECK (last_alert_threshold IN (0, 70, 90, 100)),
  is_active boolean NOT NULL DEFAULT true,
  updated_by uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_cost_budgets_scope_check CHECK (
    (scope_type = 'global' AND company_id IS NULL)
    OR (scope_type = 'company' AND company_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS ai_cost_budgets_global_uniq
  ON public.ai_cost_budgets (scope_type)
  WHERE scope_type = 'global';

CREATE UNIQUE INDEX IF NOT EXISTS ai_cost_budgets_company_uniq
  ON public.ai_cost_budgets (company_id)
  WHERE scope_type = 'company';

ALTER TABLE public.ai_cost_budgets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_cost_budgets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_cost_budgets TO service_role;

-- 4. Índices de apoyo sobre ai_usage y RPCs de desglose Costo IA 2.0
CREATE INDEX IF NOT EXISTS ai_usage_task_created_idx ON public.ai_usage (task, created_at DESC);
CREATE INDEX IF NOT EXISTS ai_usage_user_created_idx ON public.ai_usage (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.ai_usage_period_summary(
  p_from timestamptz,
  p_to timestamptz
)
RETURNS TABLE (
  company_id uuid,
  provider text,
  model text,
  calls bigint,
  input_tokens bigint,
  output_tokens bigint,
  cache_read_tokens bigint,
  cache_write_tokens bigint
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT
    u.company_id,
    u.provider,
    u.model,
    count(*)::bigint AS calls,
    coalesce(sum(u.input_tokens), 0)::bigint AS input_tokens,
    coalesce(sum(u.output_tokens), 0)::bigint AS output_tokens,
    coalesce(sum(u.cache_read_tokens), 0)::bigint AS cache_read_tokens,
    coalesce(sum(u.cache_write_tokens), 0)::bigint AS cache_write_tokens
  FROM public.ai_usage u
  WHERE u.created_at >= p_from
    AND u.created_at < p_to
  GROUP BY u.company_id, u.provider, u.model;
$$;

CREATE OR REPLACE FUNCTION public.ai_usage_by_task(p_since timestamptz)
RETURNS TABLE (
  task text,
  provider text,
  model text,
  calls bigint,
  input_tokens bigint,
  output_tokens bigint,
  cache_read_tokens bigint,
  cache_write_tokens bigint
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT
    u.task,
    u.provider,
    u.model,
    count(*)::bigint AS calls,
    coalesce(sum(u.input_tokens), 0)::bigint AS input_tokens,
    coalesce(sum(u.output_tokens), 0)::bigint AS output_tokens,
    coalesce(sum(u.cache_read_tokens), 0)::bigint AS cache_read_tokens,
    coalesce(sum(u.cache_write_tokens), 0)::bigint AS cache_write_tokens
  FROM public.ai_usage u
  WHERE u.created_at >= p_since
  GROUP BY u.task, u.provider, u.model;
$$;

CREATE OR REPLACE FUNCTION public.ai_usage_top_users(
  p_since timestamptz,
  p_limit integer DEFAULT 25
)
RETURNS TABLE (
  user_id uuid,
  company_id uuid,
  provider text,
  model text,
  calls bigint,
  input_tokens bigint,
  output_tokens bigint,
  cache_read_tokens bigint,
  cache_write_tokens bigint
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH top_ids AS (
    SELECT u.user_id
    FROM public.ai_usage u
    WHERE u.created_at >= p_since
      AND u.user_id IS NOT NULL
    GROUP BY u.user_id
    ORDER BY sum(u.input_tokens + u.output_tokens) DESC, count(*) DESC
    LIMIT greatest(1, least(coalesce(p_limit, 25), 100))
  )
  SELECT
    u.user_id,
    u.company_id,
    u.provider,
    u.model,
    count(*)::bigint AS calls,
    coalesce(sum(u.input_tokens), 0)::bigint AS input_tokens,
    coalesce(sum(u.output_tokens), 0)::bigint AS output_tokens,
    coalesce(sum(u.cache_read_tokens), 0)::bigint AS cache_read_tokens,
    coalesce(sum(u.cache_write_tokens), 0)::bigint AS cache_write_tokens
  FROM public.ai_usage u
  INNER JOIN top_ids t ON t.user_id = u.user_id
  WHERE u.created_at >= p_since
  GROUP BY u.user_id, u.company_id, u.provider, u.model;
$$;

REVOKE ALL ON FUNCTION public.ai_usage_period_summary(timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_usage_period_summary(timestamptz, timestamptz) TO service_role;

REVOKE ALL ON FUNCTION public.ai_usage_by_task(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_usage_by_task(timestamptz) TO service_role;

REVOKE ALL ON FUNCTION public.ai_usage_top_users(timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_usage_top_users(timestamptz, integer) TO service_role;

COMMIT;
