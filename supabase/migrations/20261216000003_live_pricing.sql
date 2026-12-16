-- Live model pricing table synced from OpenRouter public JSON feed + verified provider sources.
-- Keeps runtime cost calculation up to date without slow per-request scraping.

create table if not exists public.model_pricing (
  model_id text primary key,
  input_per_1m numeric(12, 6) not null,
  output_per_1m numeric(12, 6) not null,
  cache_read_per_1m numeric(12, 6),
  cache_write_per_1m numeric(12, 6),
  batch_discount numeric(5, 4),
  rate_status text not null default 'verified',
  source_name text not null,
  source_url text not null,
  synced_at timestamptz not null default now()
);

alter table public.model_pricing enable row level security;

grant select, insert, update, delete on table public.model_pricing to service_role;
revoke all on table public.model_pricing from anon, authenticated;
