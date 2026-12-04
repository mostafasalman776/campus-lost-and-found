-- A conversation may only be opened about an active, publicly visible item.
-- The Contact button already hides returned items; enforce it server-side too.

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
  where f.id = p_found_item_id
    and f.status = 'Active';

  if v_finder_id is null then
    raise exception 'Found item not found or no longer available';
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
