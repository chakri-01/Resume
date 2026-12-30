-- ============================================================================
-- ResumeHealth V2 — Supabase schema, Row Level Security and policies
-- Run this once in Supabase → SQL Editor (or `supabase db push`).
-- Every table is protected so a user can only read/write their own rows.
-- `portfolios` is the only table with public read access (public portfolio pages).
-- ============================================================================

-- ---------- 1. Profiles (one row per auth user) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  headline text not null default '',
  target_role text not null default '',
  location text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- Create a profile row automatically when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 2. Workspace items (resumes, cover letters, saved jobs, applications, interview & skill progress) ----------
create table if not exists public.workspace_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('resume', 'cover_letter', 'saved_job', 'application', 'interview', 'skill_progress', 'profile')),
  title text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workspace_items_user_kind_idx
  on public.workspace_items (user_id, kind, updated_at desc);

alter table public.workspace_items enable row level security;

drop policy if exists "workspace_items_select_own" on public.workspace_items;
create policy "workspace_items_select_own" on public.workspace_items
  for select using (auth.uid() = user_id);

drop policy if exists "workspace_items_insert_own" on public.workspace_items;
create policy "workspace_items_insert_own" on public.workspace_items
  for insert with check (auth.uid() = user_id);

drop policy if exists "workspace_items_update_own" on public.workspace_items;
create policy "workspace_items_update_own" on public.workspace_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "workspace_items_delete_own" on public.workspace_items;
create policy "workspace_items_delete_own" on public.workspace_items
  for delete using (auth.uid() = user_id);

-- Keep updated_at fresh.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists workspace_items_touch on public.workspace_items;
create trigger workspace_items_touch
  before update on public.workspace_items
  for each row execute function public.touch_updated_at();

-- ---------- 3. Public portfolios (shareable links: /portfolio.html?s=<slug>) ----------
create table if not exists public.portfolios (
  slug text primary key,
  user_id uuid references auth.users(id) on delete set null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.portfolios enable row level security;

-- Anyone (including anonymous visitors) can read a published portfolio by slug.
drop policy if exists "portfolios_public_read" on public.portfolios;
create policy "portfolios_public_read" on public.portfolios
  for select using (true);

-- Anyone can publish a portfolio; it is attributed to the user when signed in.
drop policy if exists "portfolios_public_insert" on public.portfolios;
create policy "portfolios_public_insert" on public.portfolios
  for insert with check (user_id is null or user_id = auth.uid());

-- Only the owner can update or delete a portfolio.
drop policy if exists "portfolios_owner_update" on public.portfolios;
create policy "portfolios_owner_update" on public.portfolios
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "portfolios_owner_delete" on public.portfolios;
create policy "portfolios_owner_delete" on public.portfolios
  for delete using (auth.uid() = user_id);

-- ---------- 4. Optional: lock down direct client inserts into portfolios to keep slugs tidy ----------
-- (Not required. The app validates data and generates slugs server-side.)
