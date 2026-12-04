-- Campus Lost & Found — core schema
-- Run in the Supabase SQL editor or with `supabase db push`.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  university_email text,
  avatar_url text,
  preferred_language text not null default 'en' constraint profiles_language_check check (preferred_language in ('en', 'ar')),
  notify_messages boolean not null default true,
  notify_general boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.found_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null constraint found_items_title_check check (char_length(btrim(title)) between 2 and 120),
  description text not null constraint found_items_description_check check (char_length(btrim(description)) between 10 and 2000),
  additional_details text constraint found_items_details_check check (char_length(additional_details) <= 1000),
  category text not null constraint found_items_category_check check (category in (
    'Electronics', 'Wallets & Money', 'Keys', 'Bags & Backpacks',
    'Books & Notebooks', 'Clothing', 'Accessories', 'Other'
  )),
  image_url text not null constraint found_items_image_check check (char_length(image_url) > 0),
  location_found text not null constraint found_items_location_check check (char_length(btrim(location_found)) between 2 and 120),
  date_found date not null constraint found_items_date_check check (date_found <= current_date + interval '1 day'),
  status text not null default 'Active' constraint found_items_status_check check (status in ('Active', 'Returned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  found_item_id uuid not null references public.found_items (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  finder_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint conversations_distinct_participants check (student_id <> finder_id),
  -- A student has at most one conversation per found item.
  constraint conversations_item_student_unique unique (found_item_id, student_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  content text not null constraint messages_content_check check (char_length(btrim(content)) between 1 and 2000),
  created_at timestamptz not null default now(),
  is_read boolean not null default false
);

create index found_items_created_at_idx on public.found_items (created_at desc);
create index found_items_user_id_idx on public.found_items (user_id);
create index found_items_category_idx on public.found_items (category);
create index found_items_location_idx on public.found_items (location_found);
create index found_items_status_created_idx on public.found_items (status, created_at desc);
create index conversations_student_idx on public.conversations (student_id, created_at desc);
create index conversations_finder_idx on public.conversations (finder_id, created_at desc);
create index conversations_item_idx on public.conversations (found_item_id);
create index messages_conversation_created_idx on public.messages (conversation_id, created_at);
create index messages_unread_idx on public.messages (sender_id, is_read);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, university_email, avatar_url)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), ''),
    new.email,
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set university_email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger found_items_set_updated_at
  before update on public.found_items
  for each row execute function public.set_updated_at();
