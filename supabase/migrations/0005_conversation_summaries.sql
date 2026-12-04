-- One round-trip for the Chat list: conversations + last message + unread count.
create or replace function public.get_conversation_summaries()
returns table (
  id uuid,
  found_item_id uuid,
  student_id uuid,
  finder_id uuid,
  created_at timestamptz,
  last_message_content text,
  last_message_created_at timestamptz,
  last_message_sender_id uuid,
  unread_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.found_item_id,
    c.student_id,
    c.finder_id,
    c.created_at,
    (
      select m.content from public.messages m
      where m.conversation_id = c.id
      order by m.created_at desc, m.id desc
      limit 1
    ) as last_message_content,
    (
      select m.created_at from public.messages m
      where m.conversation_id = c.id
      order by m.created_at desc, m.id desc
      limit 1
    ) as last_message_created_at,
    (
      select m.sender_id from public.messages m
      where m.conversation_id = c.id
      order by m.created_at desc, m.id desc
      limit 1
    ) as last_message_sender_id,
    (
      select count(*)::integer from public.messages m
      where m.conversation_id = c.id
        and m.is_read = false
        and m.sender_id <> auth.uid()
    ) as unread_count
  from public.conversations c
  where auth.uid() is not null
    and auth.uid() in (c.student_id, c.finder_id)
  order by greatest(
    c.created_at,
    coalesce((select max(created_at) from public.messages m where m.conversation_id = c.id), c.created_at)
  ) desc
$$;

revoke all on function public.get_conversation_summaries() from public, anon;
grant execute on function public.get_conversation_summaries() to authenticated;
