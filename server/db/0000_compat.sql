-- Runs once, before supabase/migrations. Gives plain PostgreSQL the few objects
-- those files expect, so they apply unchanged and their RLS rules keep working.

do $$
declare
  v_role text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = v_role) then
      execute format('create role %I nologin', v_role);
    end if;
  end loop;
end $$;

create schema auth;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  encrypted_password text not null,
  email_confirmed_at timestamptz,
  raw_user_meta_data jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- Login sessions and the e-mail links. Only SHA-256 hashes of the tokens are stored.
create table auth.sessions (
  token_hash text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null
);

create table auth.tokens (
  token_hash text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('confirm', 'reset')),
  expires_at timestamptz not null
);

-- The server sets app.user_id for one transaction before running a user's query.
create function auth.uid()
returns uuid
language sql
stable
as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

grant usage on schema auth to anon, authenticated, service_role;

-- 0003 and 0011 declare buckets and policies here. Files live on disk instead.
create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text,
  name text,
  owner uuid
);
alter table storage.objects enable row level security;
create function storage.foldername(name text)
returns text[]
language sql
immutable
as $$ select (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;

-- 0004 adds tables to this publication. Nothing subscribes: the app polls.
create publication supabase_realtime;
