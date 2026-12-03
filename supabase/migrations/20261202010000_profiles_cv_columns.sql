-- Columnas de referencia de CV maestro en profiles (usadas por CVDesdeCero, CVOptimizer y cron de purga).
alter table public.profiles
  add column if not exists cv_path text,
  add column if not exists cv_filename text;
