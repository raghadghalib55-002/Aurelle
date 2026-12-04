-- =====================================================================
-- 007_package_prices.sql — package prices set from the admin dashboard.
-- Requires 005_integrity.sql (uses public.is_admin()). Run it whole in
-- Supabase > SQL Editor; it is a single transaction.
-- =====================================================================
begin;

create table if not exists public.package_prices (
  package    text primary key check (package in ('Signature', 'Animated', 'Suite')),
  price      numeric(10,2) check (price is null or price >= 0),  -- null = "confirmed after review"
  currency   text not null default 'JOD' check (currency ~ '^[A-Z]{3}$'),
  updated_at timestamptz not null default now()
);
alter table public.package_prices enable row level security;

-- Everyone can read the prices (they are shown on the website); only the admin can change them.
drop policy if exists package_prices_public_read on public.package_prices;
drop policy if exists package_prices_admin_update on public.package_prices;
create policy package_prices_public_read on public.package_prices for select to anon, authenticated
  using (true);
create policy package_prices_admin_update on public.package_prices for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.package_prices from anon, authenticated;
grant select on public.package_prices to anon, authenticated;
grant update (price, currency) on public.package_prices to authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists package_prices_touch on public.package_prices;
create trigger package_prices_touch before update on public.package_prices
  for each row execute function public.touch_updated_at();

insert into public.package_prices (package) values ('Signature'), ('Animated'), ('Suite')
on conflict (package) do nothing;

commit;
notify pgrst, 'reload schema';
