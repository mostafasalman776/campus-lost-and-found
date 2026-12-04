-- Campus Lost & Found — privileged database functions.
-- These functions are the ONLY supported way to create conversations,
-- mark messages as read, read other profiles' public fields and delete an account.

-- Public fields of another student (never exposes e-mail or preferences).
create or replace function public.get_public_profiles(p_ids uuid[])
returns table (id uuid, full_name text, avatar_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.avatar_url
  from public.profiles p
  where auth.uid() is not null
    and p.id = any (p_ids)
$$;

-- Called by the Contact button. Reuses an existing conversation for the same
-- item/owner pair, prevents self-contact and validates that the item exists.
create or replace function public.open_conversation(p_found_item_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid := auth.uid();
  v_finder_id uuid;
  v_conversation_id uuid;
begin
  if v_student_id is null then
    raise exception 'Authentication required';
  end if;

  select f.user_id into v_finder_id
  from public.found_items f
  where f.id = p_found_item_id;

  if v_finder_id is null then
    raise exception 'Found item not found';
  end if;

  if v_finder_id = v_student_id then
    raise exception 'You cannot contact yourself about your own item';
  end if;

  select c.id into v_conversation_id
  from public.conversations c
  where c.found_item_id = p_found_item_id
    and c.student_id = v_student_id;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  insert into public.conversations (found_item_id, student_id, finder_id)
  values (p_found_item_id, v_student_id, v_finder_id)
  returning id into v_conversation_id;

  return v_conversation_id;
end;
$$;

-- Marks incoming messages in one conversation as read for the current user.
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id
      and auth.uid() in (c.student_id, c.finder_id)
  ) then
    raise exception 'Conversation not found';
  end if;

  update public.messages m
  set is_read = true
  where m.conversation_id = p_conversation_id
    and m.sender_id <> auth.uid()
    and m.is_read = false;

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

-- Unread count for the current user (used by the Chat navigation badge).
create or replace function public.get_unread_message_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.messages m
  join public.conversations c on c.id = m.conversation_id
  where auth.uid() is not null
    and m.is_read = false
    and m.sender_id <> auth.uid()
    and auth.uid() in (c.student_id, c.finder_id)
$$;

-- Deletes all data owned by the current account (posts, conversations,
-- messages, uploaded files, profile and the auth user itself).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Supabase blocks direct DELETE statements against storage.objects. The
  -- client removes the user's objects through the Storage API before calling
  -- this function.
  delete from public.messages
  where sender_id = v_user_id
     or conversation_id in (
       select id from public.conversations
       where student_id = v_user_id or finder_id = v_user_id
     );

  delete from public.conversations
  where student_id = v_user_id or finder_id = v_user_id;

  delete from public.found_items where user_id = v_user_id;
  delete from public.profiles where id = v_user_id;
  delete from auth.users where id = v_user_id;
end;
$$;

revoke all on function public.get_public_profiles(uuid[]) from public, anon;
revoke all on function public.open_conversation(uuid) from public, anon;
revoke all on function public.mark_conversation_read(uuid) from public, anon;
revoke all on function public.get_unread_message_count() from public, anon;
revoke all on function public.delete_my_account() from public, anon;

grant execute on function public.get_public_profiles(uuid[]) to authenticated;
grant execute on function public.open_conversation(uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.get_unread_message_count() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
