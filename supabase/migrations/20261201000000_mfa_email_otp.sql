-- MFA por código de correo (alternativa a TOTP) para administradores HR de tenants con require_mfa.
--
-- Diseño:
--   * Una fila por desafío. El código NUNCA se guarda en claro (HMAC-SHA256 con pepper del servidor).
--   * `session_id` liga la verificación a la sesión de Supabase concreta (claim `session_id` del JWT):
--     cerrar sesión / iniciar otra sesión exige verificar de nuevo.
--   * Solo accesible vía service_role desde el backend (RLS activa SIN policies = denegado a
--     anon/authenticated). Jamás exponer esta tabla al cliente.
--   * Retención corta: filas expiradas se purgan (ver función purge_expired_mfa_email_otp).

create table if not exists public.mfa_email_otp (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  session_id    text not null,
  code_hash     text not null,
  attempts      integer not null default 0,
  expires_at    timestamptz not null,
  verified_at   timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists mfa_email_otp_user_session_idx
  on public.mfa_email_otp (user_id, session_id, created_at desc);

alter table public.mfa_email_otp enable row level security;
-- Sin policies a propósito: solo service_role (backend) puede leer/escribir.
revoke all on public.mfa_email_otp from anon, authenticated;

create or replace function public.purge_expired_mfa_email_otp()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  delete from public.mfa_email_otp where created_at < now() - interval '2 days';
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.purge_expired_mfa_email_otp() from public, anon, authenticated;
