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
  kind text not null check (kind in ('resume', 'cover_letter', 'saved_job', 'saved_internship', 'application', 'interview', 'skill_progress', 'profile')),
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

-- ============================================================================
-- 5. Verified Opportunities platform (additive, safe to re-run on an existing DB)
--    Jobs, internships, official sources, verification history, reports,
--    sync logs, saved listings and the application tracker.
--    Public catalog tables are read-only for clients; every write goes through
--    the serverless API with the service-role key. Nothing here is ever deleted
--    by the sync job — expired/rejected/suspended are status changes only.
-- ============================================================================

-- Allow 'saved_internship' workspace items on existing databases (no data loss).
alter table public.workspace_items drop constraint if exists workspace_items_kind_check;
alter table public.workspace_items
  add constraint workspace_items_kind_check
  check (kind in ('resume', 'cover_letter', 'saved_job', 'saved_internship', 'application', 'interview', 'skill_progress', 'profile'));

-- ---------- 5.1 Official / company / government sources (seeded by /api/sync, managed by admins) ----------
create table if not exists public.job_sources (
  key text primary key,
  name text not null,
  short text not null default '',
  category text not null check (category in ('government', 'company', 'feed')),
  country text not null default '',
  kinds text[] not null default array['jobs']::text[],
  url text not null,
  domains text[] not null default array[]::text[],
  mode text not null default 'portal' check (mode in ('portal', 'api')),
  note text not null default '',
  active boolean not null default true,
  last_checked_at timestamptz,
  last_status jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists job_sources_active_idx on public.job_sources (active, category);

alter table public.job_sources enable row level security;

drop policy if exists "job_sources_public_read" on public.job_sources;
create policy "job_sources_public_read" on public.job_sources
  for select using (active = true);

drop trigger if exists job_sources_touch on public.job_sources;
create trigger job_sources_touch before update on public.job_sources
  for each row execute function public.touch_updated_at();

-- ---------- 5.2 Job listings ----------
create table if not exists public.job_listings (
  id uuid primary key default gen_random_uuid(),
  external_key text not null unique,
  source text not null,
  source_key text not null default '',
  source_name text not null default '',
  title text not null,
  company text not null,
  company_website text not null default '',
  logo text not null default '',
  apply_url text not null,
  location text not null default '',
  remote boolean not null default false,
  work_mode text not null default 'unspecified' check (work_mode in ('remote', 'hybrid', 'onsite', 'unspecified')),
  job_type text not null default '',
  employment_type text not null default '',
  category text not null default '',
  tags jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  description text not null default '',
  salary text not null default '',
  experience text not null default 'mid' check (experience in ('internship', 'fresher', 'mid', 'experienced')),
  eligibility text not null default '',
  experience_years text not null default '',
  deadline timestamptz,
  published_at timestamptz not null default now(),
  first_seen_at timestamptz not null default now(),
  last_checked_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  verification_status text not null default 'PENDING' check (verification_status in ('VERIFIED', 'PENDING', 'REJECTED')),
  verification jsonb not null default '{}'::jsonb,
  status text not null default 'active' check (status in ('active', 'pending', 'expired', 'rejected', 'closed')),
  expired_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists job_listings_status_idx on public.job_listings (status, published_at desc);
create index if not exists job_listings_source_idx on public.job_listings (source_key);
create index if not exists job_listings_deadline_idx on public.job_listings (deadline) where deadline is not null;
create index if not exists job_listings_verification_idx on public.job_listings (verification_status);
create index if not exists job_listings_company_idx on public.job_listings (company);

alter table public.job_listings enable row level security;

drop policy if exists "job_listings_public_read" on public.job_listings;
create policy "job_listings_public_read" on public.job_listings
  for select using (status = 'active');

drop trigger if exists job_listings_touch on public.job_listings;
create trigger job_listings_touch before update on public.job_listings
  for each row execute function public.touch_updated_at();

-- ---------- 5.3 Internship listings (separate portal, separate verification) ----------
create table if not exists public.internship_listings (
  id uuid primary key default gen_random_uuid(),
  external_key text not null unique,
  source text not null,
  source_key text not null default '',
  source_name text not null default '',
  title text not null,
  company text not null,
  company_website text not null default '',
  logo text not null default '',
  apply_url text not null,
  location text not null default '',
  remote boolean not null default false,
  work_mode text not null default 'unspecified' check (work_mode in ('remote', 'hybrid', 'onsite', 'unspecified')),
  job_type text not null default '',
  employment_type text not null default 'Internship',
  category text not null default '',
  tags jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  description text not null default '',
  salary text not null default '',
  stipend text not null default '',
  duration text not null default '',
  experience text not null default 'internship' check (experience in ('internship', 'fresher', 'mid', 'experienced')),
  eligibility text not null default '',
  experience_years text not null default '',
  deadline timestamptz,
  published_at timestamptz not null default now(),
  first_seen_at timestamptz not null default now(),
  last_checked_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  verification_status text not null default 'PENDING' check (verification_status in ('VERIFIED', 'PENDING', 'REJECTED')),
  verification jsonb not null default '{}'::jsonb,
  status text not null default 'active' check (status in ('active', 'pending', 'expired', 'rejected', 'closed')),
  expired_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists internship_listings_status_idx on public.internship_listings (status, published_at desc);
create index if not exists internship_listings_source_idx on public.internship_listings (source_key);
create index if not exists internship_listings_deadline_idx on public.internship_listings (deadline) where deadline is not null;
create index if not exists internship_listings_verification_idx on public.internship_listings (verification_status);
create index if not exists internship_listings_company_idx on public.internship_listings (company);

alter table public.internship_listings enable row level security;

drop policy if exists "internship_listings_public_read" on public.internship_listings;
create policy "internship_listings_public_read" on public.internship_listings
  for select using (status = 'active');

drop trigger if exists internship_listings_touch on public.internship_listings;
create trigger internship_listings_touch before update on public.internship_listings
  for each row execute function public.touch_updated_at();

-- ---------- 5.4 Verification history (append-only; written by /api/sync and /api/admin) ----------
create table if not exists public.verification_logs (
  id uuid primary key default gen_random_uuid(),
  listing_kind text not null default 'job' check (listing_kind in ('job', 'internship')),
  listing_external_key text not null default '',
  source text not null default '',
  status text not null check (status in ('VERIFIED', 'PENDING', 'REJECTED')),
  reasons jsonb not null default '[]'::jsonb,
  checks jsonb not null default '[]'::jsonb,
  action text not null default 'sync',
  checked_at timestamptz not null default now()
);

create index if not exists verification_logs_listing_idx on public.verification_logs (listing_kind, listing_external_key, checked_at desc);
create index if not exists verification_logs_checked_idx on public.verification_logs (checked_at desc);

alter table public.verification_logs enable row level security;
-- No client policies: service-role only. Admins read through /api/admin.

-- ---------- 5.5 User reports about listings ----------
create table if not exists public.job_reports (
  id uuid primary key default gen_random_uuid(),
  listing_kind text not null default 'job' check (listing_kind in ('job', 'internship')),
  listing_external_key text not null default '',
  listing_title text not null default '',
  company text not null default '',
  listing_url text not null default '',
  source text not null default '',
  reason text not null check (reason in ('payment_request', 'fake_listing', 'misleading', 'expired', 'incorrect_details', 'other')),
  details text not null default '',
  reporter_email text,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  admin_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists job_reports_status_idx on public.job_reports (status, created_at desc);
create index if not exists job_reports_listing_idx on public.job_reports (listing_external_key);

alter table public.job_reports enable row level security;
-- No client policies: reports are inserted only by the serverless API (service role).

drop trigger if exists job_reports_touch on public.job_reports;
create trigger job_reports_touch before update on public.job_reports
  for each row execute function public.touch_updated_at();

-- ---------- 5.6 Scheduled sync / link-check logs ----------
create table if not exists public.source_sync_logs (
  id uuid primary key default gen_random_uuid(),
  run_id text not null default '',
  source_key text not null default '',
  source_name text not null default '',
  kind text not null default 'feed' check (kind in ('feed', 'portal')),
  ok boolean not null default false,
  http_status integer,
  items_count integer not null default 0,
  active_count integer not null default 0,
  rejected_count integer not null default 0,
  expired_count integer not null default 0,
  error text not null default '',
  details jsonb not null default '{}'::jsonb,
  duration_ms integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists source_sync_logs_created_idx on public.source_sync_logs (created_at desc);
create index if not exists source_sync_logs_source_idx on public.source_sync_logs (source_key, created_at desc);

alter table public.source_sync_logs enable row level security;
-- Service-role only.

-- ---------- 5.7 Saved jobs & saved internships (per-user, RLS) ----------
create table if not exists public.saved_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_external_key text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, listing_external_key)
);

create index if not exists saved_jobs_user_idx on public.saved_jobs (user_id, created_at desc);
alter table public.saved_jobs enable row level security;

drop policy if exists "saved_jobs_select_own" on public.saved_jobs;
create policy "saved_jobs_select_own" on public.saved_jobs for select using (auth.uid() = user_id);
drop policy if exists "saved_jobs_insert_own" on public.saved_jobs;
create policy "saved_jobs_insert_own" on public.saved_jobs for insert with check (auth.uid() = user_id);
drop policy if exists "saved_jobs_update_own" on public.saved_jobs;
create policy "saved_jobs_update_own" on public.saved_jobs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "saved_jobs_delete_own" on public.saved_jobs;
create policy "saved_jobs_delete_own" on public.saved_jobs for delete using (auth.uid() = user_id);

create table if not exists public.saved_internships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_external_key text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, listing_external_key)
);

create index if not exists saved_internships_user_idx on public.saved_internships (user_id, created_at desc);
alter table public.saved_internships enable row level security;

drop policy if exists "saved_internships_select_own" on public.saved_internships;
create policy "saved_internships_select_own" on public.saved_internships for select using (auth.uid() = user_id);
drop policy if exists "saved_internships_insert_own" on public.saved_internships;
create policy "saved_internships_insert_own" on public.saved_internships for insert with check (auth.uid() = user_id);
drop policy if exists "saved_internships_update_own" on public.saved_internships;
create policy "saved_internships_update_own" on public.saved_internships for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "saved_internships_delete_own" on public.saved_internships;
create policy "saved_internships_delete_own" on public.saved_internships for delete using (auth.uid() = user_id);

-- ---------- 5.8 Application tracker (per-user, RLS) ----------
create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_external_key text not null default '',
  kind text not null default 'job' check (kind in ('job', 'internship')),
  title text not null default '',
  company text not null default '',
  apply_url text not null default '',
  status text not null default 'Saved' check (status in ('Saved', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected')),
  applied_at date,
  deadline date,
  location text not null default '',
  notes text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists job_applications_user_idx on public.job_applications (user_id, status, updated_at desc);
alter table public.job_applications enable row level security;

drop policy if exists "job_applications_select_own" on public.job_applications;
create policy "job_applications_select_own" on public.job_applications for select using (auth.uid() = user_id);
drop policy if exists "job_applications_insert_own" on public.job_applications;
create policy "job_applications_insert_own" on public.job_applications for insert with check (auth.uid() = user_id);
drop policy if exists "job_applications_update_own" on public.job_applications;
create policy "job_applications_update_own" on public.job_applications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "job_applications_delete_own" on public.job_applications;
create policy "job_applications_delete_own" on public.job_applications for delete using (auth.uid() = user_id);

drop trigger if exists job_applications_touch on public.job_applications;
create trigger job_applications_touch before update on public.job_applications
  for each row execute function public.touch_updated_at();

-- ---------- 5.9 Admin review audit log (append-only; service-role only) ----------
create table if not exists public.admin_reviews (
  id uuid primary key default gen_random_uuid(),
  listing_kind text not null default 'job',
  listing_external_key text not null default '',
  decision text not null check (decision in ('approve', 'reject', 'expire', 'add', 'update', 'report_update', 'sync')),
  reason text not null default '',
  notes text not null default '',
  reviewer text not null default 'admin',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_reviews_created_idx on public.admin_reviews (created_at desc);
create index if not exists admin_reviews_listing_idx on public.admin_reviews (listing_kind, listing_external_key, created_at desc);

alter table public.admin_reviews enable row level security;
-- Service-role only; every admin write is recorded here.

-- Note: the official-source catalog is seeded into `job_sources` by /api/sync
-- (and can be extended from the admin dashboard). The code catalog in
-- api/_sources.js stays the allowlist of record for link checks.
