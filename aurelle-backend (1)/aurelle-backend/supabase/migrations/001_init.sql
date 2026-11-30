create table public.requests(
  ref text primary key, created_at timestamptz not null default now(),
  status text not null default 'Submitted',
  occasion text, package text, preferences text, names text,
  event_date date, event_time text, venue text, language text, wording text,
  delivery_date date, customer_name text, email text, whatsapp text,
  photos text[] not null default '{}',
  price text, deadline date, notes text, consent_at timestamptz default now());
create table public.payments(
  id bigserial primary key, ref text references public.requests(ref) on delete cascade,
  amount numeric not null, method text, paid_on date default current_date);
alter table public.requests enable row level security;
alter table public.payments enable row level security;
-- No public policies: visitors cannot read anything. Only the admin account can.
create policy admin_requests on public.requests for all to authenticated
  using ((auth.jwt()->>'email')='raghadghalib55@gmail.com') with check ((auth.jwt()->>'email')='raghadghalib55@gmail.com');
create policy admin_payments on public.payments for all to authenticated
  using ((auth.jwt()->>'email')='raghadghalib55@gmail.com') with check ((auth.jwt()->>'email')='raghadghalib55@gmail.com');
insert into storage.buckets(id,name,public) values('dress-photos','dress-photos',false) on conflict do nothing;
create policy admin_photos on storage.objects for select to authenticated
  using (bucket_id='dress-photos' and (auth.jwt()->>'email')='raghadghalib55@gmail.com');
