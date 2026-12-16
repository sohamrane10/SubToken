-- Atomic, race-free Postgres functions for daily LLM spend cap and per-IP rate limiting.
-- Runs as SECURITY INVOKER; executable strictly by service_role.

create or replace function public.atomic_reserve_daily_spend(
  p_date date,
  p_reserve numeric,
  p_cap numeric
)
returns table(allowed boolean, daily_spend numeric)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_spend numeric;
begin
  insert into public.usage_guards (date_utc, estimated_spend_usd, request_count, updated_at)
  values (p_date, 0, 0, now())
  on conflict (date_utc) do nothing;

  update public.usage_guards
  set
    estimated_spend_usd = estimated_spend_usd + p_reserve,
    request_count = request_count + 1,
    updated_at = now()
  where date_utc = p_date
    and estimated_spend_usd + p_reserve <= p_cap
  returning estimated_spend_usd into v_spend;

  if found then
    return query select true, v_spend;
  else
    select estimated_spend_usd into v_spend
    from public.usage_guards
    where date_utc = p_date;
    return query select false, coalesce(v_spend, 0);
  end if;
end;
$$;

create or replace function public.atomic_reconcile_daily_spend(
  p_date date,
  p_delta numeric
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.usage_guards
  set
    estimated_spend_usd = greatest(0, estimated_spend_usd + p_delta),
    updated_at = now()
  where date_utc = p_date;
end;
$$;

create or replace function public.atomic_check_rate_limit(
  p_bucket text,
  p_max integer,
  p_window_seconds integer
)
returns table(allowed boolean, remaining integer, retry_after_seconds integer)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_count integer;
  v_window_start timestamptz;
begin
  insert into public.rate_limits (bucket_key, request_count, window_start)
  values (p_bucket, 0, v_now)
  on conflict (bucket_key) do nothing;

  select request_count, window_start
  into v_count, v_window_start
  from public.rate_limits
  where bucket_key = p_bucket
  for update;

  if v_window_start < v_now - make_interval(secs => p_window_seconds) then
    update public.rate_limits
    set request_count = 1, window_start = v_now
    where bucket_key = p_bucket;
    return query select true, greatest(0, p_max - 1), 0;
  elsif v_count < p_max then
    update public.rate_limits
    set request_count = v_count + 1
    where bucket_key = p_bucket;
    return query select true, greatest(0, p_max - (v_count + 1)), 0;
  else
    return query select
      false,
      0,
      greatest(
        1,
        ceil(extract(epoch from (v_window_start + make_interval(secs => p_window_seconds) - v_now)))::integer
      );
  end if;
end;
$$;

revoke all on function public.atomic_reserve_daily_spend(date, numeric, numeric) from public, anon, authenticated;
revoke all on function public.atomic_reconcile_daily_spend(date, numeric) from public, anon, authenticated;
revoke all on function public.atomic_check_rate_limit(text, integer, integer) from public, anon, authenticated;

grant execute on function public.atomic_reserve_daily_spend(date, numeric, numeric) to service_role;
grant execute on function public.atomic_reconcile_daily_spend(date, numeric) to service_role;
grant execute on function public.atomic_check_rate_limit(text, integer, integer) to service_role;
