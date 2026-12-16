-- Ensure Supabase's service_role has table privileges for server-side API routes
-- while keeping anon and authenticated roles locked out of direct REST access.

grant usage on schema public to service_role;

grant select, insert, update, delete on table public.reports to service_role;
grant select, insert, update, delete on table public.leads to service_role;
grant select, insert, update, delete on table public.usage_guards to service_role;
grant select, insert, update, delete on table public.rate_limits to service_role;

revoke all on table public.reports from anon, authenticated;
revoke all on table public.leads from anon, authenticated;
revoke all on table public.usage_guards from anon, authenticated;
revoke all on table public.rate_limits from anon, authenticated;
