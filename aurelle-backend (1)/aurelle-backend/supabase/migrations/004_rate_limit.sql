-- Apply with Supabase SQL Editor before deploying the updated Edge Function.
-- Only service_role may execute the rate limiter.
create table if not exists public.request_rate_limits (
  key_hash text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);
alter table public.request_rate_limits enable row level security;
revoke all on table public.request_rate_limits from public, anon, authenticated;

create or replace function public.rate_limit_submit(p_key text, p_limit integer default 5)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare current_hits integer;
begin
  if p_key !~ '^[0-9a-f]{64}$' or p_limit < 1 or p_limit > 20 then
    return false;
  end if;
  insert into public.request_rate_limits as r (key_hash, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key_hash) do update
    set hits = case when r.window_start < now() - interval '1 hour' then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - interval '1 hour' then now() else r.window_start end
  returning hits into current_hits;
  return current_hits <= p_limit;
end;
$$;
revoke all on function public.rate_limit_submit(text,integer) from public, anon, authenticated;
grant execute on function public.rate_limit_submit(text,integer) to service_role;
-- Periodically remove rows older than two days.
