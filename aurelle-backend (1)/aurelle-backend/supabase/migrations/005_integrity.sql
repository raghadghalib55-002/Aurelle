-- =====================================================================
-- 005_integrity.sql — admin identity, financial integrity, status
-- lifecycle and audit trail.
--
-- BEFORE RUNNING: replace  __ADMIN_EMAIL__  below (one place) with the
-- admin's login email. The script aborts (and changes nothing) if no
-- matching auth user exists, so the admin can never be locked out.
--
-- Run the whole file at once in Supabase > SQL Editor. It is one
-- transaction: either everything applies or nothing does.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 1. Admin identity by user id (not by the e-mail claim)
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on table public.admins from public, anon, authenticated;

insert into public.admins (user_id)
select id from auth.users where lower(email) = lower('__ADMIN_EMAIL__')
on conflict do nothing;

do $$
begin
  if not exists (select 1 from public.admins) then
    raise exception 'No admin found: replace __ADMIN_EMAIL__ in 005_integrity.sql with the admin login email.';
  end if;
end $$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
  -- After enrolling MFA for the admin, require it by replacing the line above with:
  -- select exists (select 1 from public.admins a where a.user_id = auth.uid())
  --        and coalesce(auth.jwt()->>'aal', '') = 'aal2';
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

drop policy if exists admin_requests on public.requests;
drop policy if exists admin_payments on public.payments;
drop policy if exists admin_photos   on storage.objects;

create policy admin_requests on public.requests for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy admin_payments on public.payments for select to authenticated
  using (public.is_admin());
create policy admin_photos on storage.objects for select to authenticated
  using (bucket_id = 'dress-photos' and public.is_admin());

-- ---------------------------------------------------------------------
-- 2. Requests: numeric price + currency, valid statuses
-- ---------------------------------------------------------------------
-- Keep any non-numeric price text by moving it into notes before converting.
update public.requests
   set notes = concat_ws(' | ', nullif(notes, ''), 'Previous price text: ' || price)
 where price is not null and trim(price) <> ''
   and trim(price) !~ '^\d+(\.\d{1,2})?$';

alter table public.requests
  alter column price type numeric(10,2)
  using case when trim(price) ~ '^\d+(\.\d{1,2})?$' then trim(price)::numeric else null end;

alter table public.requests
  add column if not exists currency text not null default 'JOD',
  add constraint requests_price_nonneg check (price is null or price >= 0),
  add constraint requests_status_valid check (status in (
    'Submitted','Under Review','Awaiting Payment','In Design','Preview Sent',
    'Revision Requested','Approved','Delivered','Declined','Cancelled','On Hold'));

-- ---------------------------------------------------------------------
-- 3. Payments: append-only ledger with refunds and idempotency
-- ---------------------------------------------------------------------
alter table public.payments
  alter column ref set not null,
  add column if not exists kind            text not null default 'payment',
  add column if not exists currency        text not null default 'JOD',
  add column if not exists created_at      timestamptz not null default now(),
  add column if not exists created_by      uuid default auth.uid(),
  add column if not exists idempotency_key uuid unique,
  add constraint payments_amount_positive check (amount > 0),
  add constraint payments_kind_valid check (kind in ('payment','refund'));

-- ---------------------------------------------------------------------
-- 4. Audit trail
-- ---------------------------------------------------------------------
create table if not exists public.request_events (
  id          bigserial primary key,
  ref         text not null references public.requests(ref) on delete cascade,
  at          timestamptz not null default now(),
  actor       uuid default auth.uid(),
  kind        text not null,          -- status | price | deadline | notes | payment | refund
  from_value  text,
  to_value    text
);
alter table public.request_events enable row level security;
create policy admin_events on public.request_events for select to authenticated
  using (public.is_admin());

create or replace function public.log_request_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.request_events(ref, kind, from_value, to_value) values (new.ref, 'status', old.status, new.status);
  end if;
  if new.price is distinct from old.price then
    insert into public.request_events(ref, kind, from_value, to_value) values (new.ref, 'price', old.price::text, new.price::text);
  end if;
  if new.deadline is distinct from old.deadline then
    insert into public.request_events(ref, kind, from_value, to_value) values (new.ref, 'deadline', old.deadline::text, new.deadline::text);
  end if;
  if new.notes is distinct from old.notes then
    insert into public.request_events(ref, kind, from_value, to_value) values (new.ref, 'notes', null, null);
  end if;
  return new;
end $$;

drop trigger if exists requests_audit on public.requests;
create trigger requests_audit after update on public.requests
  for each row execute function public.log_request_change();

-- ---------------------------------------------------------------------
-- 5. Status lifecycle rules (enforced in the database)
-- ---------------------------------------------------------------------
-- Security invoker: RLS applies, so only the admin sees real totals.
create or replace function public.paid_total(p_ref text)
returns numeric language sql stable set search_path = ''
as $$
  select coalesce(sum(case when kind = 'refund' then -amount else amount end), 0)
  from public.payments where ref = p_ref;
$$;
revoke all on function public.paid_total(text) from public;
grant execute on function public.paid_total(text) to authenticated;

create or replace function public.check_status_transition()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  allowed text[];
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  allowed := case old.status
    when 'Submitted'          then array['Under Review','Awaiting Payment','Declined','Cancelled','On Hold']
    when 'Under Review'       then array['Awaiting Payment','Declined','Cancelled','On Hold']
    when 'Awaiting Payment'   then array['In Design','Under Review','Cancelled','On Hold']
    when 'In Design'          then array['Preview Sent','Cancelled','On Hold']
    when 'Preview Sent'       then array['Revision Requested','Approved','Cancelled','On Hold']
    when 'Revision Requested' then array['Preview Sent','Cancelled','On Hold']
    when 'Approved'           then array['Delivered','Revision Requested','On Hold']
    when 'On Hold'            then array['Under Review','Awaiting Payment','In Design','Preview Sent','Revision Requested','Approved','Cancelled']
    when 'Declined'           then array['Under Review']
    when 'Cancelled'          then array['Under Review']
    else array[]::text[]      -- Delivered is final
  end;
  if not (new.status = any(allowed)) then
    raise exception 'Status change % -> % is not allowed', old.status, new.status using errcode = 'P0001';
  end if;
  if new.status = 'In Design' and public.paid_total(new.ref) <= 0 then
    raise exception 'Record a payment before moving to In Design' using errcode = 'P0001';
  end if;
  if new.status = 'Delivered' and (new.price is null or public.paid_total(new.ref) < new.price) then
    raise exception 'Cannot deliver: agreed price not fully paid' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists requests_status_rules on public.requests;
create trigger requests_status_rules before update of status on public.requests
  for each row execute function public.check_status_transition();

-- ---------------------------------------------------------------------
-- 6. Atomic payment recording (payment + status + audit in one transaction)
-- ---------------------------------------------------------------------
create or replace function public.record_payment(
  p_ref text, p_amount numeric, p_method text, p_paid_on date,
  p_key uuid, p_kind text default 'payment')
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  r        public.requests%rowtype;
  v_id     bigint;
  v_paid   numeric;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_kind not in ('payment','refund') then raise exception 'Invalid kind' using errcode = 'P0001'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 then raise exception 'Invalid amount' using errcode = 'P0001'; end if;
  if p_key is null then raise exception 'Missing idempotency key' using errcode = 'P0001'; end if;

  select * into r from public.requests where ref = p_ref for update;
  if not found then raise exception 'Request not found' using errcode = 'P0001'; end if;

  if p_kind = 'refund' and p_amount > public.paid_total(p_ref) then
    raise exception 'Refund exceeds amount paid' using errcode = 'P0001';
  end if;

  insert into public.payments (ref, amount, method, paid_on, kind, currency, idempotency_key)
  values (p_ref, round(p_amount, 2), left(coalesce(nullif(trim(p_method), ''), '—'), 60),
          coalesce(p_paid_on, current_date), p_kind, r.currency, p_key)
  on conflict (idempotency_key) do nothing
  returning id into v_id;

  if v_id is not null then
    insert into public.request_events(ref, kind, from_value, to_value)
    values (p_ref, p_kind, null, round(p_amount, 2)::text || ' ' || r.currency);
    if p_kind = 'payment' and r.status = 'Awaiting Payment' then
      update public.requests set status = 'In Design' where ref = p_ref;
    end if;
  end if;

  v_paid := public.paid_total(p_ref);
  return json_build_object('duplicate', v_id is null, 'paid', v_paid,
    'status', (select status from public.requests where ref = p_ref));
end $$;
revoke all on function public.record_payment(text, numeric, text, date, uuid, text) from public;
grant execute on function public.record_payment(text, numeric, text, date, uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Least-privilege grants for the browser (admin) role
-- ---------------------------------------------------------------------
revoke insert, update, delete on public.requests from authenticated;
grant select on public.requests to authenticated;
grant update (status, price, currency, deadline, notes) on public.requests to authenticated;

revoke insert, update, delete on public.payments from authenticated;  -- only via record_payment()
grant select on public.payments to authenticated;
grant select on public.request_events to authenticated;

-- ---------------------------------------------------------------------
-- 8. Public tracking: same fields, price returned as text with currency
-- ---------------------------------------------------------------------
drop function if exists public.track_request(text);
create function public.track_request(p_ref text)
returns table(ref text, status text, occasion text, package text, created_on date,
              event_date date, deadline date, price text)
language sql stable security definer set search_path = ''
as $$
  select r.ref, r.status, r.occasion, r.package, r.created_at::date,
         r.event_date, r.deadline,
         case when r.price is null then null else r.price::text || ' ' || r.currency end
  from public.requests r
  where r.ref = upper(trim(left(p_ref, 40)));
$$;
revoke all on function public.track_request(text) from public;
grant execute on function public.track_request(text) to anon, authenticated;

commit;
notify pgrst, 'reload schema';
