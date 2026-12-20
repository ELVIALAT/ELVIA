-- Centro de Control de Mailings y Automatizaciones (Fase 1 + Fase 2)
-- Seguridad estricta:
--   - Tablas de configuración y bitácora operativa de plataforma.
--   - Acceso exclusivo vía service_role desde /api/admin/mailings/* y /api/admin/cron/run-mailings.
--   - Todos los mailings periódicos nacen apagados (is_enabled = false) hasta activación explícita.

CREATE TABLE IF NOT EXISTS public.email_automation_settings (
  key text PRIMARY KEY
    CHECK (key ~ '^[a-z0-9_]{3,64}$'),
  audience text NOT NULL
    CHECK (audience IN ('participant', 'hr', 'internal')),
  category text NOT NULL
    CHECK (category IN ('lifecycle', 'engagement', 'digest', 'alert', 'critical')),
  title_es text NOT NULL
    CHECK (char_length(btrim(title_es)) BETWEEN 3 AND 120),
  description_es text NOT NULL
    CHECK (char_length(btrim(description_es)) BETWEEN 3 AND 400),
  is_enabled boolean NOT NULL DEFAULT false,
  locked_required boolean NOT NULL DEFAULT false,
  cadence_type text NOT NULL
    CHECK (cadence_type IN ('event', 'daily', 'weekly')),
  send_day_of_week smallint
    CHECK (send_day_of_week IS NULL OR send_day_of_week BETWEEN 0 AND 6),
  send_hour_utc smallint NOT NULL DEFAULT 14
    CHECK (send_hour_utc BETWEEN 0 AND 23),
  updated_by uuid REFERENCES public.administrators(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_email_automation_settings_updated_at
  BEFORE UPDATE ON public.email_automation_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.company_email_overrides (
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  automation_key text NOT NULL REFERENCES public.email_automation_settings(key) ON DELETE CASCADE,
  is_enabled boolean NOT NULL,
  updated_by uuid REFERENCES public.administrators(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, automation_key)
);

CREATE INDEX IF NOT EXISTS idx_company_email_overrides_key
  ON public.company_email_overrides (automation_key);

CREATE TABLE IF NOT EXISTS public.email_dispatch_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_key text NOT NULL REFERENCES public.email_automation_settings(key) ON DELETE CASCADE,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  trigger_source text NOT NULL
    CHECK (trigger_source IN ('cron', 'manual', 'test')),
  dry_run boolean NOT NULL DEFAULT false,
  evaluated_count integer NOT NULL DEFAULT 0 CHECK (evaluated_count >= 0),
  sent_count integer NOT NULL DEFAULT 0 CHECK (sent_count >= 0),
  skipped_count integer NOT NULL DEFAULT 0 CHECK (skipped_count >= 0),
  error_count integer NOT NULL DEFAULT 0 CHECK (error_count >= 0),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  executed_by uuid REFERENCES public.administrators(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_dispatch_runs_key_created
  ON public.email_dispatch_runs (automation_key, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_dispatch_runs_created
  ON public.email_dispatch_runs (created_at DESC);

-- ── RLS y permisos mínimos (exclusivo service_role) ──────────────────────────
ALTER TABLE public.email_automation_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_email_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_dispatch_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.email_automation_settings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.company_email_overrides FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.email_dispatch_runs FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.email_automation_settings TO service_role;
GRANT ALL ON public.company_email_overrides TO service_role;
GRANT ALL ON public.email_dispatch_runs TO service_role;

-- ── Semilla inicial: 7 participante + 2 RR. HH. (OFF) + 2 críticos (ON fijos) ─
INSERT INTO public.email_automation_settings (
  key, audience, category, title_es, description_es,
  is_enabled, locked_required, cadence_type, send_day_of_week, send_hour_utc
)
VALUES
  (
    'activation_reminders', 'participant', 'lifecycle',
    'Recordatorios de activación',
    'Recuerda activar la licencia gestionada 3 días y 1 día antes de vencer el plazo de activación.',
    false, false, 'daily', NULL, 14
  ),
  (
    'onboarding_day1', 'participant', 'lifecycle',
    'Onboarding Día +1',
    'Seguimiento amable 24 h después de activar si el avance en Autoconocimiento es menor al 30%.',
    false, false, 'daily', NULL, 14
  ),
  (
    'onboarding_day3', 'participant', 'lifecycle',
    'Onboarding Día +3',
    'Impulso al tercer día si el avance en Autoconocimiento sigue debajo del 60% para desbloquear CV Harvard.',
    false, false, 'daily', NULL, 14
  ),
  (
    'recap_day7', 'participant', 'engagement',
    'Recap de primera semana (Día +7)',
    'Resumen de logros de la primera semana (progreso, CV, vacantes y entrevistas) sin costo de IA.',
    false, false, 'daily', NULL, 14
  ),
  (
    'participant_weekly_digest', 'participant', 'digest',
    'Resumen semanal de enfoque y brechas',
    'Envía los bloques semanales de horario y el estado de las brechas prioritarias de Competencias 2.0 (respeta opt-out en Perfil).',
    false, false, 'weekly', 1, 14
  ),
  (
    'participant_inactivity_14d', 'participant', 'engagement',
    'Reactivación por inactividad (14 días)',
    'Correo empático cuando un participante con licencia activa cumple 14 días sin actividad reciente.',
    false, false, 'daily', NULL, 14
  ),
  (
    'participant_license_ending_15d', 'participant', 'lifecycle',
    'Aviso de cierre de licencia (15 días antes)',
    'Checklist para descargar CV Harvard, Guía Salarial y reporte PDF antes de que venza la licencia.',
    false, false, 'daily', NULL, 14
  ),
  (
    'hr_weekly_executive_digest', 'hr', 'digest',
    'Resumen ejecutivo semanal RR. HH.',
    'Métricas 100% agregadas y anónimas para responsables HR (cupos, adopción, recolocaciones y tickets).',
    false, false, 'weekly', 1, 14
  ),
  (
    'hr_license_expiry_alert', 'hr', 'alert',
    'Alerta RR. HH.: licencias por vencer (48 h)',
    'Notifica a RR. HH. cuando existen invitaciones pendientes a 48 h o menos de vencer su plazo de activación.',
    false, false, 'daily', NULL, 14
  ),
  (
    'transactional_auth_mfa', 'internal', 'critical',
    'Seguridad, 2FA y recuperación de acceso',
    'Códigos de verificación MFA, OTP y recuperación de contraseña. Permanecen siempre activos por seguridad.',
    true, true, 'event', NULL, 0
  ),
  (
    'transactional_invites_support', 'internal', 'critical',
    'Invitaciones, soporte y diplomas',
    'Envío de invitaciones corporativas, bienvenida HR, respuestas de tickets, alertas FinOps y Diploma PDF de recolocación.',
    true, true, 'event', NULL, 0
  )
ON CONFLICT (key) DO NOTHING;
