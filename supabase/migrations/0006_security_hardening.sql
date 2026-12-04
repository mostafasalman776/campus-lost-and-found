-- Campus Lost & Found — advisor-driven hardening.
-- Run after 0001-0005.

-- Trigger functions must never be callable over the Data API as SECURITY
-- DEFINER. Revoking EXECUTE does not stop their triggers from firing.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_email_change() from public, anon, authenticated;

-- Wrap auth.uid() in a scalar subquery so the JWT is read once per statement
-- instead of once per row (Supabase `auth_rls_initplan` advisor).
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "found_items_select_visible" on public.found_items;
create policy "found_items_select_visible" on public.found_items
  for select to authenticated using (status = 'Active' or user_id = (select auth.uid()));

drop policy if exists "found_items_insert_own" on public.found_items;
create policy "found_items_insert_own" on public.found_items
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "found_items_update_own" on public.found_items;
create policy "found_items_update_own" on public.found_items
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "found_items_delete_own" on public.found_items;
create policy "found_items_delete_own" on public.found_items
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "conversations_select_participant" on public.conversations;
create policy "conversations_select_participant" on public.conversations
  for select to authenticated using ((select auth.uid()) = student_id or (select auth.uid()) = finder_id);

drop policy if exists "messages_select_participant" on public.messages;
create policy "messages_select_participant" on public.messages
  for select to authenticated using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and (select auth.uid()) in (c.student_id, c.finder_id)
    )
  );

drop policy if exists "messages_insert_as_self" on public.messages;
create policy "messages_insert_as_self" on public.messages
  for insert to authenticated with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and (select auth.uid()) in (c.student_id, c.finder_id)
    )
  );
