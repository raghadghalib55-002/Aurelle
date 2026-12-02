-- =====================================================================
-- 008_packages_and_contact.sql — managed from the admin dashboard:
--   * packages: add, rename, describe, price, hide, reorder, delete
--   * site_contact: the public contact details (email, WhatsApp, ...)
-- Requires 005_integrity.sql (public.is_admin()) and 007_package_prices.sql
-- (existing prices are copied over). Run it whole in Supabase > SQL Editor.
--
-- Requests keep the package *name* as plain text (requests.package), so
-- renaming or deleting a package never changes or breaks existing requests.
-- =====================================================================
begin;

create table if not exists public.packages (
  id          uuid primary key default gen_random_uuid(),
  name_en     text not null check (length(btrim(name_en)) between 1 and 60),
  name_ar     text not null default '' check (length(name_ar) <= 60),
  desc_en     text not null default '' check (length(desc_en) <= 300),
  desc_ar     text not null default '' check (length(desc_ar) <= 300),
  price       numeric(10,2) check (price is null or price >= 0),  -- null = "confirmed after review"
  currency    text not null default 'JOD' check (currency ~ '^[A-Z]{3}$'),
  active      boolean not null default true,                    -- false = hidden from the website
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists packages_name_en_key on public.packages (lower(btrim(name_en)));
alter table public.packages enable row level security;

-- Visitors see active packages only; the admin sees and edits everything.
drop policy if exists packages_public_read on public.packages;
drop policy if exists packages_admin_all on public.packages;
create policy packages_public_read on public.packages for select to anon, authenticated
  using (active);
create policy packages_admin_all on public.packages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.packages from anon, authenticated;
grant select on public.packages to anon, authenticated;
grant insert, update, delete on public.packages to authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists packages_touch on public.packages;
create trigger packages_touch before update on public.packages
  for each row execute function public.touch_updated_at();

-- Seed the three original packages once, carrying over any prices already set in 007.
insert into public.packages (name_en, name_ar, desc_en, desc_ar, sort_order, price, currency)
select v.name_en, v.name_ar, v.desc_en, v.desc_ar, v.sort_order, pp.price, coalesce(pp.currency, 'JOD')
from (values
  ('Signature', 'سيغنتشر', 'Static digital invitation', 'دعوة رقمية ثابتة', 1),
  ('Animated',  'متحرّكة', 'Invitation with subtle motion', 'دعوة بحركة هادئة', 2),
  ('Suite',     'سويت',    'Invitation plus companion pieces', 'دعوة مع قطع مكمّلة', 3)
) as v(name_en, name_ar, desc_en, desc_ar, sort_order)
left join public.package_prices pp on pp.package = v.name_en
where not exists (select 1 from public.packages);

-- ---------------------------------------------------------------------
-- Contact details shown on the website (one row, id = 1). Empty = hidden.
-- ---------------------------------------------------------------------
create table if not exists public.site_contact (
  id          smallint primary key default 1 check (id = 1),
  email       text not null default '' check (email = '' or (length(email) <= 120 and email ~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$')),
  whatsapp    text not null default '' check (whatsapp ~ '^(\+?[0-9]{8,15})?$'),     -- digits, optional leading +
  phone       text not null default '' check (phone ~ '^(\+?[0-9]{6,15})?$'),
  instagram   text not null default '' check (instagram ~ '^([A-Za-z0-9._]{1,30})?$'), -- handle without @
  location_en text not null default '' check (length(location_en) <= 120),
  location_ar text not null default '' check (length(location_ar) <= 120),
  hours_en    text not null default '' check (length(hours_en) <= 160),
  hours_ar    text not null default '' check (length(hours_ar) <= 160),
  updated_at  timestamptz not null default now()
);
alter table public.site_contact enable row level security;

drop policy if exists site_contact_public_read on public.site_contact;
drop policy if exists site_contact_admin_update on public.site_contact;
create policy site_contact_public_read on public.site_contact for select to anon, authenticated
  using (true);
create policy site_contact_admin_update on public.site_contact for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.site_contact from anon, authenticated;
grant select on public.site_contact to anon, authenticated;
grant update (email, whatsapp, phone, instagram, location_en, location_ar, hours_en, hours_ar)
  on public.site_contact to authenticated;

drop trigger if exists site_contact_touch on public.site_contact;
create trigger site_contact_touch before update on public.site_contact
  for each row execute function public.touch_updated_at();

insert into public.site_contact (id) values (1) on conflict (id) do nothing;

commit;
notify pgrst, 'reload schema';
