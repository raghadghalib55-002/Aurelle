-- =====================================================================
-- 006_portfolio.sql — portfolio items managed from the admin dashboard.
-- Requires 005_integrity.sql (uses public.is_admin()). Run it whole in
-- Supabase > SQL Editor; it is a single transaction.
-- =====================================================================
begin;

create table if not exists public.portfolio_items (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  occasion        smallint not null default 2 check (occasion between 0 and 4),
  title_en        text not null check (length(title_en) between 1 and 80),
  title_ar        text not null default '' check (length(title_ar) <= 80),
  story_en        text not null default '' check (length(story_en) <= 1200),
  story_ar        text not null default '' check (length(story_ar) <= 1200),
  -- Either a file in the public "portfolio" bucket, or a built-in site image (images/...).
  invitation_path text not null check (invitation_path ~ '^(images/[a-z0-9._-]+|[a-z0-9-]+/[a-z0-9-]+\.(jpg|png|webp))$'),
  dress_path      text check (dress_path is null or dress_path ~ '^(images/[a-z0-9._-]+|[a-z0-9-]+/[a-z0-9-]+\.(jpg|png|webp))$'),
  published       boolean not null default true,
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
alter table public.portfolio_items enable row level security;

-- Visitors see published items only; the admin sees and edits everything.
drop policy if exists portfolio_public_read on public.portfolio_items;
drop policy if exists portfolio_admin_all on public.portfolio_items;
create policy portfolio_public_read on public.portfolio_items for select to anon, authenticated
  using (published);
create policy portfolio_admin_all on public.portfolio_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.portfolio_items from anon, authenticated;
grant select on public.portfolio_items to anon, authenticated;
grant insert, update, delete on public.portfolio_items to authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists portfolio_touch on public.portfolio_items;
create trigger portfolio_touch before update on public.portfolio_items
  for each row execute function public.touch_updated_at();

-- Public image bucket (separate from the PRIVATE dress-photos bucket).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists portfolio_admin_insert on storage.objects;
drop policy if exists portfolio_admin_update on storage.objects;
drop policy if exists portfolio_admin_delete on storage.objects;
create policy portfolio_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'portfolio' and public.is_admin());
create policy portfolio_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'portfolio' and public.is_admin());
create policy portfolio_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'portfolio' and public.is_admin());

-- Seed with the three pieces that are currently built into the site.
insert into public.portfolio_items (slug, occasion, title_en, title_ar, story_en, story_ar, invitation_path, dress_path, sort_order) values
 ('pink', 2, 'Sequin Bloom', 'وردة التطريز',
  'A beaded rose bodice in blush, coral and teal became the border of a wedding invitation — the same sequin texture, the same palette, set around calligraphy in deep plum.',
  'صدرية مطرّزة بوردة من الترتر بدرجات الوردي والمرجاني والتركواز تحوّلت إلى إطار لدعوة زفاف بنفس الملمس واللوحة اللونية.',
  'images/invitation-pink.jpg', 'images/dress-pink.jpg', 1),
 ('navy', 1, 'Midnight Sequins', 'ترتر منتصف الليل',
  'A navy corset gown with feathered sequin embroidery inspired a Katb Kitab invitation in silver monogram on midnight satin.',
  'فستان كحلي بتطريز ريش من الترتر ألهم دعوة كتب كتاب بمونوغرام فضي على ساتان كحلي.',
  'images/invitation-navy.jpg', 'images/dress-navy.jpg', 2),
 ('ivory', 0, 'Ivory Lace Border', 'حدود الدانتيل العاجي',
  'An ivory satin abaya trimmed with beaded floral lace was translated into a tonal engagement invitation with a gold calligraphic monogram.',
  'عباءة ساتان عاجية بدانتيل مطرّز تُرجمت إلى دعوة خطوبة بألوان متناسقة ومونوغرام ذهبي.',
  'images/invitation-ivory.jpg', 'images/dress-ivory.jpg', 3)
on conflict (slug) do nothing;

commit;
notify pgrst, 'reload schema';
