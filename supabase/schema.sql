create extension if not exists pgcrypto;

create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  email text not null unique,
  display_name text,
  created_at timestamptz not null default timezone('utc', now())
);

create or replace function public.sync_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_email text := coalesce(new.email, new.raw_user_meta_data ->> 'email', concat(new.id::text, '@placeholder.local'));
  resolved_display_name text := coalesce(
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name'
  );
begin
  update public.users
  set auth_user_id = new.id,
      email = resolved_email,
      display_name = coalesce(resolved_display_name, display_name)
  where auth_user_id = new.id or email = resolved_email;

  if not found then
    insert into public.users (auth_user_id, email, display_name)
    values (new.id, resolved_email, resolved_display_name);
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.sync_auth_user();

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
after update of email, raw_user_meta_data on auth.users
for each row execute function public.sync_auth_user();

create table if not exists memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null default 'member',
  created_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, user_id)
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  slug text not null,
  name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, slug)
);

create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  project_id uuid references projects(id) on delete set null,
  name text not null,
  key_prefix text not null,
  key_hash text not null unique,
  created_at timestamptz not null default timezone('utc', now()),
  last_used_at timestamptz
);

create table if not exists providers (
  id text primary key,
  label text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists provider_models (
  id uuid primary key default gen_random_uuid(),
  provider_id text not null references providers(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (provider_id, name)
);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  provider_id text not null references providers(id) on delete restrict,
  user_id uuid not null references users(id) on delete cascade,
  source text not null,
  session_external_id text not null,
  trace_id text,
  model text not null,
  metadata jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default timezone('utc', now()),
  ended_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, project_id, provider_id, source, session_external_id)
);

create table if not exists events_raw (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  external_id text,
  idempotency_key text not null unique,
  source text not null,
  payload jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default timezone('utc', now())
);

create table if not exists events_normalized (
  id uuid primary key default gen_random_uuid(),
  raw_event_id uuid not null unique references events_raw(id) on delete cascade,
  organization_id uuid not null references organizations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  provider_id text not null references providers(id) on delete restrict,
  external_id text,
  trace_id text,
  source text not null,
  event_type text not null,
  model text not null,
  prompt text,
  response text,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  cost_usd double precision not null default 0,
  latency_ms double precision not null default 0,
  error_message text,
  tool_name text,
  tool_input text,
  tool_output text,
  metadata jsonb not null default '{}'::jsonb,
  is_reconciled boolean not null default false,
  reconciliation_source text,
  reconciliation_version integer not null default 1,
  occurred_at timestamptz not null default timezone('utc', now()),
  received_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists usage_rollups_hourly (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  provider_id text not null references providers(id) on delete restrict,
  bucket_start timestamptz not null,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  cost_usd double precision not null default 0,
  error_count integer not null default 0,
  average_latency_ms double precision not null default 0,
  unique (organization_id, project_id, provider_id, bucket_start)
);

create table if not exists usage_rollups_daily (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  provider_id text not null references providers(id) on delete restrict,
  bucket_start timestamptz not null,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  cost_usd double precision not null default 0,
  error_count integer not null default 0,
  average_latency_ms double precision not null default 0,
  unique (organization_id, project_id, provider_id, bucket_start)
);

create table if not exists budgets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  monthly_budget_usd double precision not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, project_id)
);

create table if not exists budget_snapshots (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references budgets(id) on delete cascade,
  snapshot_at timestamptz not null default timezone('utc', now()),
  spend_usd double precision not null default 0
);

create index if not exists ix_memberships_organization_id on memberships (organization_id);
create index if not exists ix_memberships_user_id on memberships (user_id);
create index if not exists ix_projects_organization_id on projects (organization_id);
create index if not exists ix_api_keys_organization_id on api_keys (organization_id);
create index if not exists ix_api_keys_project_id on api_keys (project_id);
create index if not exists ix_sessions_organization_id on sessions (organization_id);
create index if not exists ix_sessions_project_id on sessions (project_id);
create index if not exists ix_sessions_provider_id on sessions (provider_id);
create index if not exists ix_sessions_session_external_id on sessions (session_external_id);
create index if not exists ix_events_raw_organization_id on events_raw (organization_id);
create index if not exists ix_events_raw_project_id on events_raw (project_id);
create index if not exists ix_events_raw_session_id on events_raw (session_id);
create index if not exists ix_events_normalized_organization_id on events_normalized (organization_id);
create index if not exists ix_events_normalized_project_id on events_normalized (project_id);
create index if not exists ix_events_normalized_session_id on events_normalized (session_id);
create index if not exists ix_events_normalized_provider_id on events_normalized (provider_id);
create index if not exists ix_events_normalized_occurred_at on events_normalized (occurred_at);
create index if not exists ix_budget_snapshots_budget_id on budget_snapshots (budget_id);
create index if not exists ix_budget_snapshots_snapshot_at on budget_snapshots (snapshot_at);
