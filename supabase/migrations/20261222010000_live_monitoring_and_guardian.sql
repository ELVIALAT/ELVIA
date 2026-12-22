-- Live Monitoring ("Monitoreo en Vivo"), Telegram Alerts & L1 Guardian
-- Strict multi-tenant & privacy rules:
-- - Zero raw PII stored in platform_error_events (only SHA-256 user_hash + scrubbed message/route).
-- - Access restricted exclusively to service_role (RLS enabled, zero anon/authenticated policies).

CREATE TABLE IF NOT EXISTS public.platform_error_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL CHECK (source IN ('client', 'server', 'guardian')),
  severity text NOT NULL DEFAULT 'error' CHECK (severity IN ('warn', 'error', 'critical')),
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  user_hash text,
  route text NOT NULL,
  http_status integer,
  error_code text,
  message text NOT NULL,
  fingerprint text NOT NULL,
  occurrences integer NOT NULL DEFAULT 1,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'mitigated', 'resolved')),
  auto_action_taken text,
  ai_diagnosis text,
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_platform_error_events_open_fp
  ON public.platform_error_events (fingerprint)
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS idx_platform_error_events_last_seen
  ON public.platform_error_events (last_seen_at DESC);

CREATE INDEX IF NOT EXISTS idx_platform_error_events_company
  ON public.platform_error_events (company_id, last_seen_at DESC)
  WHERE company_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.guardian_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger_type text NOT NULL DEFAULT 'cron' CHECK (trigger_type IN ('cron', 'manual')),
  status text NOT NULL CHECK (status IN ('ok', 'degraded', 'mitigated', 'error')),
  checks jsonb NOT NULL DEFAULT '{}'::jsonb,
  actions_taken jsonb NOT NULL DEFAULT '[]'::jsonb,
  telegram_notified boolean NOT NULL DEFAULT false,
  duration_ms integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_guardian_runs_created
  ON public.guardian_runs (created_at DESC);

-- Índices para acelerar consultas de puntos calientes en /admin -> Monitoreo
CREATE INDEX IF NOT EXISTS idx_user_events_created_at
  ON public.user_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_events_user_created
  ON public.user_events (user_id, created_at DESC);

-- RLS cerrado: exclusivamente service_role
ALTER TABLE public.platform_error_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardian_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.platform_error_events FROM anon, authenticated;
REVOKE ALL ON TABLE public.guardian_runs FROM anon, authenticated;
