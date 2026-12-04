-- =====================================================================
-- 009_delete_requests.sql — let the admin permanently delete a request
-- (for example test orders). Requires 005_integrity.sql (public.is_admin()).
-- Run it whole in Supabase > SQL Editor; it is a single transaction.
--
-- Direct DELETE on public.requests stays revoked (005). Deleting goes
-- through admin_delete_request(), which checks is_admin() and removes the
-- request together with its payments and history (ON DELETE CASCADE).
-- It returns the request's dress-photo paths so the dashboard can remove
-- those files from the private "dress-photos" bucket.
-- =====================================================================
begin;

create or replace function public.admin_delete_request(p_ref text)
returns text[] language plpgsql security definer set search_path = ''
as $$
declare
  v_photos text[];
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.requests where ref = p_ref returning photos into v_photos;
  if not found then
    raise exception 'request % not found', p_ref using errcode = 'P0002';
  end if;
  return coalesce(v_photos, '{}');
end $$;
revoke all on function public.admin_delete_request(text) from public, anon;
grant execute on function public.admin_delete_request(text) to authenticated;

-- The admin may delete files in the private dress-photos bucket (used after deleting a request).
drop policy if exists admin_photos_delete on storage.objects;
create policy admin_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'dress-photos' and public.is_admin());

commit;
notify pgrst, 'reload schema';
