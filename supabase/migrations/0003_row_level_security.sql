-- Campus Lost & Found — row level security.
-- Authorization is enforced here, never only in the frontend.

alter table public.profiles enable row level security;
alter table public.found_items enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

-- Profiles: a user sees and updates only their own row. Other students'
-- display names/avatars are exposed through get_public_profiles() only.
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = auth.uid());

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Found items: published posts are visible to authenticated students;
-- drafts do not exist, and owners can always see their returned items.
create policy "found_items_select_visible" on public.found_items
  for select to authenticated
  using (status = 'Active' or user_id = auth.uid());

create policy "found_items_insert_own" on public.found_items
  for insert to authenticated
  with check (user_id = auth.uid());

create policy "found_items_update_own" on public.found_items
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "found_items_delete_own" on public.found_items
  for delete to authenticated
  using (user_id = auth.uid());

-- Conversations: readable by participants only. There is deliberately NO
-- insert policy: rows can only be created by open_conversation().
create policy "conversations_select_participant" on public.conversations
  for select to authenticated
  using (auth.uid() = student_id or auth.uid() = finder_id);

-- Messages: participants only, and the sender must be the current user.
-- Marking as read is done by mark_conversation_read() (no update policy).
create policy "messages_select_participant" on public.messages
  for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and auth.uid() in (c.student_id, c.finder_id)
    )
  );

create policy "messages_insert_as_self" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and auth.uid() in (c.student_id, c.finder_id)
    )
  );

-- No direct writes to privileged tables from clients.
revoke insert, update, delete on public.conversations from anon, authenticated;
revoke update, delete on public.messages from anon, authenticated;
revoke insert, delete on public.profiles from anon, authenticated;

-- Explicit Data API grants. Required on projects that opted out of the legacy
-- default grants, and harmless on projects that still have them.
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.found_items to authenticated;
grant select on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
grant all on public.profiles, public.found_items, public.conversations, public.messages to service_role;

-- Public read of item images, but writes/deletes only on your own folder.
-- Storage file size and MIME restrictions are configured on the buckets.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('found-items', 'found-items', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']::text[]),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']::text[])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "found_items_images_public_read" on storage.objects
  for select to public
  using (bucket_id = 'found-items');

create policy "found_items_images_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'found-items'
    and owner = auth.uid()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "found_items_images_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'found-items'
    and owner = auth.uid()
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'found-items'
    and owner = auth.uid()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "found_items_images_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'found-items'
    and owner = auth.uid()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_public_read" on storage.objects
  for select to public
  using (bucket_id = 'avatars');

create policy "avatars_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and owner = auth.uid()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and owner = auth.uid()
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and owner = auth.uid()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and owner = auth.uid()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
