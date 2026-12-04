-- Supabase blocks direct DELETE statements against storage.objects, so
-- delete_my_account() can only remove database rows and the auth user.
-- The client removes the user's avatars and found-item images first via the
-- Storage API (see profileService.deleteAccount).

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
