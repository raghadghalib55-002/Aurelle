-- =====================================================================
-- 010_occasions.sql — occasion types managed from the admin dashboard
-- (add, rename, hide, reorder, delete). Requires 005_integrity.sql
-- (public.is_admin()) and 006_portfolio.sql. Run it whole in
-- Supabase > SQL Editor; it is a single transaction.
--
-- * Requests keep the occasion *name* as plain text (requests.occasion), so
--   renaming or deleting an occasion never changes existing requests.
-- * Portfolio pieces now store the occasion name (text) instead of a number
--   0–4. Renaming an occasion renames it on the portfolio pieces too.
-- * Redeploy the submit-request Edge Function afterwards so new occasions are
--   accepted by name (until then new occasions are saved as "Other").
-- =====================================================================
begin;

create table if not exists public.occasions (
  id          uuid primary key default gen_random_uuid(),
  name_en     text not null check (length(btrim(name_en)) between 1 and 60),
  name_ar     text not null default '' check (length(name_ar) <= 60),
  active      boolean not null default true,     -- false = not offered in the order form
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists occasions_name_en_key on public.occasions (lower(btrim(name_en)));
alter table public.occasions enable row level security;

-- Everyone can read every occasion (hidden ones are still needed to label
-- older portfolio pieces); only the admin writes.
drop policy if exists occasions_public_read on public.occasions;
drop policy if exists occasions_admin_all on public.occasions;
create policy occasions_public_read on public.occasions for select to anon, authenticated using (true);
create policy occasions_admin_all on public.occasions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.occasions from anon, authenticated;
grant select on public.occasions to anon, authenticated;
grant insert, update, delete on public.occasions to authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists occasions_touch on public.occasions;
create trigger occasions_touch before update on public.occasions
  for each row execute function public.touch_updated_at();

-- Seed the five original occasions once.
insert into public.occasions (name_en, name_ar, sort_order)
select * from (values
  ('Engagement', 'خطوبة', 1),
  ('Katb Kitab', 'كتب كتاب', 2),
  ('Wedding', 'زفاف', 3),
  ('Save the Date', 'احجز التاريخ', 4),
  ('Other', 'أخرى', 5)
) as v(name_en, name_ar, sort_order)
where not exists (select 1 from public.occasions);

-- Portfolio: occasion number (0–4) -> occasion name.
do $$
begin
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'portfolio_items' and column_name = 'occasion') <> 'text' then
    alter table public.portfolio_items drop constraint if exists portfolio_items_occasion_check;
    alter table public.portfolio_items alter column occasion drop default;
    alter table public.portfolio_items alter column occasion type text
      using (array['Engagement', 'Katb Kitab', 'Wedding', 'Save the Date', 'Other'])[occasion + 1];
    alter table public.portfolio_items alter column occasion set default 'Wedding';
    alter table public.portfolio_items add constraint portfolio_items_occasion_len
      check (length(btrim(occasion)) between 1 and 60);
  end if;
end $$;

-- Renaming an occasion renames it on the portfolio pieces that use it.
create or replace function public.occasions_rename()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.name_en is distinct from old.name_en then
    update public.portfolio_items set occasion = new.name_en where occasion = old.name_en;
  end if;
  return new;
end $$;
revoke all on function public.occasions_rename() from public, anon, authenticated;
drop trigger if exists occasions_rename on public.occasions;
create trigger occasions_rename after update of name_en on public.occasions
  for each row execute function public.occasions_rename();

commit;
notify pgrst, 'reload schema';
