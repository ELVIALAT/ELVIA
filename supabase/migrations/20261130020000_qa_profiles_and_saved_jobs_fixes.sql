-- Hardening QA E2E (P0-1 y P0-4):
-- 1. Garantiza que public.profiles tenga todas las columnas usadas por ProyectoLaboral/Perfil
--    (evita PGRST204 "Could not find the 'pais' column of 'profiles' in the schema cache").
-- 2. Garantiza UNIQUE (user_id, job_key) en public.saved_jobs para ON CONFLICT al guardar
--    vacantes remotas en el Pipeline (evita Postgres 42P10).

BEGIN;

-- 1. Columnas idempotentes en public.profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS nombre TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS nombre2 TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS apellido2 TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pais TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ciudad TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS edad INTEGER;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS indicativo1 TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS telefono1 TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS indicativo2 TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS telefono2 TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_secundario TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS salario_esperado TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS prestaciones JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pais_prestaciones TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS prestaciones_detalle JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bono_activo BOOLEAN DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bono_tipo TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bono_esquema TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bono_frecuencia TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bono_pct TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bono_num_salarios TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bono_monto TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS variable_monto TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS prestaciones_otros TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS experiencia_anos INTEGER;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS nivel_cargo TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS area TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS industrias_deseadas JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS idiomas JSONB DEFAULT '[]'::jsonb;

-- 2. Deduplicar public.saved_jobs por (user_id, job_key) y añadir constraint UNIQUE
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'saved_jobs'
  ) THEN
    WITH ranked AS (
      SELECT
        id,
        ROW_NUMBER() OVER (
          PARTITION BY user_id, job_key
          ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
        ) AS rn
      FROM public.saved_jobs
      WHERE user_id IS NOT NULL AND job_key IS NOT NULL
    )
    DELETE FROM public.saved_jobs
    WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conrelid = 'public.saved_jobs'::regclass
        AND conname = 'saved_jobs_user_job_key_unique'
    ) THEN
      ALTER TABLE public.saved_jobs
        ADD CONSTRAINT saved_jobs_user_job_key_unique UNIQUE (user_id, job_key);
    END IF;
  END IF;
END;
$$;

COMMIT;
