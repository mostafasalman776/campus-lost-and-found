-- Campus Lost & Found — Realtime publications.
-- RLS policies above are applied to Realtime events for authenticated users.

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.conversations;
exception
  when duplicate_object then null;
end $$;

-- Required so UPDATE/DELETE events carry the full old row.
alter table public.messages replica identity full;
alter table public.conversations replica identity full;
