-- Public order lookup by reference number.
-- Visitors still cannot read the tables; this function returns only
-- non-personal fields for the one request whose ref matches exactly.
drop function if exists public.track_request(text);
create function public.track_request(p_ref text)
returns table(ref text, status text, occasion text, package text, created_on date,
              event_date date, deadline date, price text)
language sql stable security definer set search_path = public as $$
  select r.ref, r.status, r.occasion, r.package, r.created_at::date,
         r.event_date, r.deadline, r.price
  from public.requests r
  where r.ref = upper(trim(p_ref));
$$;
revoke all on function public.track_request(text) from public;
grant execute on function public.track_request(text) to anon, authenticated;
notify pgrst, 'reload schema';
