-- Initial Supabase Postgres schema for SubToken (LLM Cost Optimizer)
-- RLS is enabled on all tables in public; access is restricted to service_role server routes
-- so lead PII (email, company) and rate-limit/spend-cap counters are never exposed to anon clients.

create extension if not exists "pgcrypto";

-- Publicly shareable workload reports (contains zero PII; email/company live only in leads)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  workload_lines jsonb not null,
  report_summary jsonb not null,
  current_monthly_cost numeric(12, 4) not null,
  optimized_monthly_cost numeric(12, 4) not null,
  annual_savings numeric(12, 4) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_slug on public.reports (slug);
create index if not exists idx_reports_created_at on public.reports (created_at desc);

alter table public.reports enable row level security;

-- Lead capture submissions tied to a saved report (strictly private; service_role only)
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  email text not null,
  company_name text,
  role text,
  monthly_spend_band text,
  alert_only boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_leads_report_id on public.leads (report_id);
create index if not exists idx_leads_email on public.leads (email);

alter table public.leads enable row level security;

-- Hard daily LLM spend cap ledger (tracks UTC daily spend to enforce <= $5/day limit)
create table if not exists public.usage_guards (
  date_utc date primary key,
  estimated_spend_usd numeric(10, 6) not null default 0,
  request_count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.usage_guards enable row level security;

-- Per-IP sliding-window rate limiting buckets for /api/intake and /api/leads
create table if not exists public.rate_limits (
  bucket_key text primary key,
  request_count integer not null default 0,
  window_start timestamptz not null default now()
);

create index if not exists idx_rate_limits_window_start on public.rate_limits (window_start);

alter table public.rate_limits enable row level security;
