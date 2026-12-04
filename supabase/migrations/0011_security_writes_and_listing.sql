-- Narrow what a signed-in client can write and list. Run after 0010.

-- Profiles: the displayed e-mail is owned by Auth (see handle_user_email_change).
revoke update on public.profiles from anon, authenticated;
grant update (full_name, avatar_url, preferred_language, notify_messages, notify_general)
  on public.profiles to authenticated;

-- Messages: timestamps and read receipts are set by the database only.
revoke insert on public.messages from anon, authenticated;
grant insert (conversation_id, sender_id, content) on public.messages to authenticated;

-- Sign-up metadata is client controlled, so it no longer sets the avatar.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, university_email)
  values (new.id, coalesce(btrim(new.raw_user_meta_data ->> 'full_name'), ''), new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Image links written by clients must point into the writer's own Storage folder,
-- so a post or avatar cannot embed a tracking URL. The SQL editor and seed.sql
-- (no auth.uid()) are not restricted.
-- shortcut: accepts any *.supabase.co project; pin your project ref here if needed.
create or replace function public.check_own_image_url()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_url text := to_jsonb(new) ->> tg_argv[0];
  v_old text := case when tg_op = 'UPDATE' then to_jsonb(old) ->> tg_argv[0] end;
begin
  if (select auth.uid()) is null or v_url is null or v_url is not distinct from v_old then
    return new;
  end if;
  if v_url !~ ('^(https://[a-z0-9-]+\.supabase\.co|http://(localhost|127\.0\.0\.1):[0-9]+)/storage/v1/object/public/'
      || tg_argv[1] || '/' || (select auth.uid())::text || '/[^/?#]+$') then
    raise exception 'Image must be uploaded through the app';
  end if;
  return new;
end;
$$;

drop trigger if exists found_items_check_image on public.found_items;
create trigger found_items_check_image
  before insert or update on public.found_items
  for each row execute function public.check_own_image_url('image_url', 'found-items');

drop trigger if exists profiles_check_avatar on public.profiles;
create trigger profiles_check_avatar
  before update on public.profiles
  for each row execute function public.check_own_image_url('avatar_url', 'avatars');

-- Public buckets serve their public URLs without a SELECT policy. The policy only
-- controls the Storage API (list/remove), so limit it to the owner's folder.
drop policy if exists "found_items_images_public_read" on storage.objects;
drop policy if exists "found_items_images_select_own" on storage.objects;
create policy "found_items_images_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'found-items' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars_public_read" on storage.objects;
drop policy if exists "avatars_select_own" on storage.objects;
create policy "avatars_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
