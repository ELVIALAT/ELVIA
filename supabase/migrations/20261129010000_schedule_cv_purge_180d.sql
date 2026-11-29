-- ============================================================================
-- MIGRATION 20261129-01: Programación automática diaria de purga de CVs (180d)
--
-- La función public.purge_expired_cv_results() se creó en la migración 019,
-- pero el schedule en pg_cron estaba comentado. Esta migración programa la
-- ejecución diaria idempotente a las 03:00 UTC siempre que pg_cron esté
-- habilitado en la instancia Supabase.
-- ============================================================================

DO $$
DECLARE
  v_job_id BIGINT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Idempotencia: reemplazar si ya existía un job con el mismo nombre.
    SELECT jobid INTO v_job_id
      FROM cron.job
     WHERE jobname = 'purge-expired-cv-results'
     LIMIT 1;

    IF v_job_id IS NOT NULL THEN
      PERFORM cron.unschedule(v_job_id);
    END IF;

    PERFORM cron.schedule(
      'purge-expired-cv-results',
      '0 3 * * *',
      $job$SELECT public.purge_expired_cv_results();$job$
    );

    RAISE NOTICE 'pg_cron job "purge-expired-cv-results" programado diariamente a las 03:00 UTC.';
  ELSE
    RAISE WARNING 'pg_cron no disponible en esta instancia; usar endpoint /api/admin/cron/purge-expired-cvs.';
  END IF;
END $$;
