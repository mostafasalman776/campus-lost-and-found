-- Uploads are served by our own server, so image links are now relative paths
-- into the writer's own folder (0011 only accepted Supabase Storage URLs).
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
  if v_url !~ ('^/uploads/' || tg_argv[1] || '/' || (select auth.uid())::text || '/[a-z0-9-]+\.(jpg|png|webp)$') then
    raise exception 'Image must be uploaded through the app';
  end if;
  return new;
end;
$$;
