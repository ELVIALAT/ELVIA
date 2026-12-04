begin;
create table public.company_feedback (
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies on delete cascade,
 user_id uuid not null references auth.users on delete cascade, audience text not null check (audience in ('hr','participant')),
 period date not null, score integer not null check(score between 1 and 5),
 outcome text check(outcome in ('searching','placed','other')), created_at timestamptz not null default now(),
 unique(company_id,user_id,period)
);
create table public.company_support_tickets (
 id uuid primary key, company_id uuid not null references public.companies on delete cascade,
 subject text not null, status text not null default 'open' check(status in ('open','working','resolved')),
 created_at timestamptz not null default now(), notified_at timestamptz, attended_at timestamptz, resolved_at timestamptz
);
create table public.company_followups (
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies on delete cascade,
 author_id uuid references public.administrators, note text not null, due_on date, created_at timestamptz not null default now()
);
create index company_ticket_date on public.company_support_tickets(company_id,created_at);
create index company_followup_date on public.company_followups(company_id,created_at);
alter table public.company_feedback enable row level security;
alter table public.company_support_tickets enable row level security;
alter table public.company_followups enable row level security;
create view public.company_module_progress with (security_invoker=true) as
select p.company_id, p.id user_id,
 (case when jsonb_typeof(p.job_search_profile#>'{autoconocimiento,hard_skills}')='array'
 then case when jsonb_array_length(p.job_search_profile#>'{autoconocimiento,hard_skills}')>=2 then 53 else 0 end else 0 end +
 case when jsonb_typeof(p.job_search_profile#>'{autoconocimiento,soft_skills}')='array'
 then case when jsonb_array_length(p.job_search_profile#>'{autoconocimiento,soft_skills}')>=2 then 47 else 0 end else 0 end) as autoconocimiento,
 case when p.job_search_profile#>>'{optimizer,cv_generado}'='true' or exists
 (select from public.cv_results cv where cv.company_id=p.company_id and cv.user_id=p.id) then 100 else 0 end cv,
 case when exists(select from public.linkedin_analyses li where li.company_id=p.company_id and li.user_id=p.id) then 100 else 0 end linkedin
from public.profiles p where exists(select from public.company_allowlist a
 where a.company_id=p.company_id and a.activated_user_id=p.id and a.activated_at is not null);
create view public.company_feedback_summary with (security_invoker=true) as
select company_id,period,audience,count(*) responses,round(avg(score),1) score,
count(*) filter(where outcome='searching') searching,count(*) filter(where outcome='placed') placed,
count(outcome) outcome_responses from public.company_feedback group by company_id,period,audience;
revoke all on public.company_module_progress,public.company_feedback_summary,public.company_feedback,public.company_support_tickets,public.company_followups from public,anon,authenticated;
grant select on public.company_module_progress,public.company_feedback_summary to service_role;
grant select,insert,update on public.company_support_tickets,public.company_followups,public.company_feedback to service_role;
commit;
