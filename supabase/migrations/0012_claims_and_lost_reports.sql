-- Lost reports, ownership claims and the Student Affairs admin role. Run after 0011.
-- Error codes raised here match src/features/claims/rules.ts.

-- Admin role. 0011 limits client updates on profiles to named columns and 0003
-- revoked client inserts, so is_admin can only be set from the SQL editor.
alter table public.profiles add column is_admin boolean not null default false;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false)
$$;

-- Lost reports share the table (and chat, soft delete, images) with found items.
-- For a lost report, location_found / date_found mean "last place" / "date lost".
-- Existing rows become found items without a question; they stay claimable and
-- the finder is asked for a question on the next edit.
alter table public.found_items
  add column kind text not null default 'found' constraint found_items_kind_check check (kind in ('found', 'lost')),
  add column verification_question text
    constraint found_items_question_check check (char_length(btrim(verification_question)) between 5 and 200),
  -- Write only: the trigger below moves the value to item_answers, so it is always null.
  add column verification_answer text;

alter table public.found_items alter column image_url drop not null;
alter table public.found_items
  add constraint found_items_photo_check check (kind = 'lost' or image_url is not null);

-- Answers live apart from the post so other students can never select them.
-- The key is deferred because the trigger writes the answer before the post row.
create table public.item_answers (
  item_id uuid primary key references public.found_items (id) on delete cascade deferrable initially deferred,
  answer text not null constraint item_answers_check check (char_length(btrim(answer)) between 1 and 200)
);

alter table public.item_answers enable row level security;
create policy "item_answers_select_owner_or_admin" on public.item_answers
  for select to authenticated using (
    (select public.is_admin())
    or exists (select 1 from public.found_items f where f.id = item_id and f.user_id = (select auth.uid()))
  );
revoke all on public.item_answers from anon, authenticated;
grant select on public.item_answers to authenticated;
grant all on public.item_answers to service_role;

create or replace function public.store_item_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_answer text := nullif(btrim(new.verification_answer), '');
  v_question_changed boolean := true;
begin
  new.verification_answer := null;

  -- An insert that reuses another post's id (upsert) must not touch its answer.
  if tg_op = 'INSERT' and exists (select 1 from public.found_items f where f.id = new.id) then
    if v_answer is not null then
      raise exception 'duplicate key value';
    end if;
    return new;
  end if;

  -- A new or changed question needs its answer. OLD only exists on update.
  if tg_op = 'UPDATE' then
    v_question_changed := new.verification_question is distinct from old.verification_question;
  end if;
  -- The SQL editor and seed.sql (no auth.uid()) may add posts without a question.
  if new.kind = 'found' and auth.uid() is not null and v_question_changed
    and (new.verification_question is null or v_answer is null) then
    raise exception 'question_required';
  end if;

  if v_answer is not null then
    insert into public.item_answers (item_id, answer) values (new.id, v_answer)
    on conflict (item_id) do update set answer = excluded.answer;
  end if;
  return new;
end;
$$;
revoke all on function public.store_item_answer() from public, anon, authenticated;

create trigger found_items_store_answer
  before insert or update on public.found_items
  for each row execute function public.store_item_answer();

-- Clients may not change a post's kind, nor return (or reopen) a found item
-- themselves. Not security definer on purpose: current_user is the client role
-- for direct writes and the function owner inside mark_item_returned().
create or replace function public.guard_item_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'Active' then
      raise exception 'not_admin';
    end if;
  elsif new.kind <> old.kind
    or (old.kind = 'found' and new.status <> old.status and new.status <> 'Deleted') then
    raise exception 'not_admin';
  end if;
  return new;
end;
$$;

create trigger found_items_guard_status
  before insert or update on public.found_items
  for each row execute function public.guard_item_status();

create table public.claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.found_items (id) on delete cascade,
  claimant_id uuid not null references public.profiles (id) on delete cascade,
  answer text not null constraint claims_answer_check check (char_length(btrim(answer)) between 1 and 500),
  status text not null default 'Pending' constraint claims_status_check check (status in ('Pending', 'Approved', 'Rejected')),
  created_at timestamptz not null default now(),
  constraint claims_item_claimant_unique unique (item_id, claimant_id)
);

create unique index claims_one_approved_per_item on public.claims (item_id) where status = 'Approved';
create index claims_claimant_idx on public.claims (claimant_id);
create index claims_status_idx on public.claims (status, created_at);

-- Read your own claims (or all of them as admin). All writes go through the functions below.
alter table public.claims enable row level security;
create policy "claims_select_own_or_admin" on public.claims
  for select to authenticated
  using (claimant_id = (select auth.uid()) or (select public.is_admin()));
revoke all on public.claims from anon, authenticated;
grant select on public.claims to authenticated;
grant all on public.claims to service_role;

create or replace function public.submit_claim(p_item_id uuid, p_answer text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_item public.found_items;
  v_claim_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- The row lock serialises claims, approvals and returns of one item.
  select * into v_item from public.found_items f where f.id = p_item_id for update;

  if v_item.id is null or v_item.kind <> 'found' or v_item.status <> 'Active' then
    raise exception 'claim_unavailable';
  end if;
  if v_item.user_id = v_user_id then
    raise exception 'claim_own';
  end if;
  if exists (select 1 from public.claims c where c.item_id = p_item_id and c.claimant_id = v_user_id) then
    raise exception 'claim_duplicate';
  end if;
  if exists (select 1 from public.claims c where c.item_id = p_item_id and c.status = 'Approved') then
    raise exception 'claim_taken';
  end if;
  if coalesce(btrim(p_answer), '') = '' then
    raise exception 'claim_empty';
  end if;

  insert into public.claims (item_id, claimant_id, answer)
  values (p_item_id, v_user_id, btrim(p_answer))
  returning id into v_claim_id;
  return v_claim_id;
end;
$$;

create or replace function public.review_claim(p_claim_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claim public.claims;
begin
  if not public.is_admin() then
    raise exception 'not_admin';
  end if;

  perform 1 from public.found_items f
  where f.id = (select c.item_id from public.claims c where c.id = p_claim_id)
  for update;

  select * into v_claim from public.claims c where c.id = p_claim_id;
  if v_claim.id is null or v_claim.status <> 'Pending' then
    raise exception 'not_pending';
  end if;
  if p_approve and exists (select 1 from public.claims c where c.item_id = v_claim.item_id and c.status = 'Approved') then
    raise exception 'claim_taken';
  end if;

  update public.claims
  set status = case when p_approve then 'Approved' else 'Rejected' end
  where id = p_claim_id;
end;
$$;

create or replace function public.mark_item_returned(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin';
  end if;
  if not exists (select 1 from public.claims c where c.item_id = p_item_id and c.status = 'Approved') then
    raise exception 'no_approved_claim';
  end if;

  update public.found_items
  set status = 'Returned'
  where id = p_item_id and kind = 'found' and status = 'Active';
  if not found then
    raise exception 'claim_unavailable';
  end if;
end;
$$;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.submit_claim(uuid, text) from public, anon;
revoke all on function public.review_claim(uuid, boolean) from public, anon;
revoke all on function public.mark_item_returned(uuid) from public, anon;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.submit_claim(uuid, text) to authenticated;
grant execute on function public.review_claim(uuid, boolean) to authenticated;
grant execute on function public.mark_item_returned(uuid) to authenticated;
