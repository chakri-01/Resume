-- ============================================================================
-- ResumeHealth Coding Platform (V3.1) — Learn / Practice / DSA / Compiler / Dashboard
-- Additive migration. Safe to run after schema.sql. Does not drop existing data.
-- Content tables: public read for published rows, service-role writes.
-- User tables: owner-only RLS.
-- ============================================================================

-- 6.1 Language catalogue + compiler engine configuration --------------------
create table if not exists public.programming_languages (
  id text primary key,
  name text not null,
  ext text not null default 'txt',
  judge0_language_id int,
  runnable text not null default 'server' check (runnable in ('local','server','both')),
  compiler_version text,
  enabled boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.compiler_languages (
  id bigserial primary key,
  language_id text references public.programming_languages(id) on delete cascade,
  engine text not null default 'judge0',
  engine_language_id text,
  cpu_limit_seconds numeric(4,1) not null default 3,
  memory_limit_kb int not null default 262144,
  enabled boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 6.2 Courses / lessons ------------------------------------------------------
create table if not exists public.programming_courses (
  id text primary key,
  language_id text references public.programming_languages(id),
  title text not null,
  description text not null default '',
  level text not null default 'Beginner',
  version int not null default 1,
  published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.programming_lessons (
  id text primary key,
  course_id text references public.programming_courses(id) on delete cascade,
  topic_key text not null,
  title text not null,
  content jsonb not null default '{}'::jsonb,
  code_sample text not null default '',
  sort_order int not null default 0,
  version int not null default 1,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists programming_lessons_course_idx on public.programming_lessons (course_id, sort_order);

-- 6.3 Problems + DSA + test cases -------------------------------------------
create table if not exists public.programming_problems (
  id text primary key,
  slug text unique,
  track text not null default 'practice' check (track in ('practice','dsa','challenge','interview')),
  title text not null,
  language_id text references public.programming_languages(id),
  languages text[] not null default '{}',
  topic text not null default '',
  dsa_topic_id text,
  difficulty text not null default 'Beginner' check (difficulty in ('Beginner','Easy','Medium','Hard','Advanced','Expert')),
  description text not null default '',
  real_world text not null default '',
  input_format text not null default '',
  output_format text not null default '',
  constraints text not null default '',
  sample_input text not null default '',
  sample_output text not null default '',
  sample_explanation text not null default '',
  hints jsonb not null default '[]'::jsonb,
  editorial jsonb not null default '[]'::jsonb,
  solutions jsonb not null default '{}'::jsonb,
  starter_code jsonb not null default '{}'::jsonb,
  complexity_time text not null default '',
  complexity_space text not null default '',
  tags text[] not null default '{}',
  quality_status text not null default 'draft' check (quality_status in ('draft','review','verified','rejected')),
  duplicate_of text,
  version int not null default 1,
  published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists coding_problems_track_idx on public.programming_problems (track, published, difficulty);
create index if not exists coding_problems_topic_idx on public.programming_problems (topic);
create index if not exists coding_problems_dsa_idx on public.programming_problems (dsa_topic_id);
create index if not exists coding_problems_search_idx
  on public.programming_problems using gin (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || array_to_string(tags, ' ')));

create table if not exists public.dsa_topics (
  id text primary key,
  order_index int not null,
  name text not null,
  level text not null default 'Core',
  content jsonb not null default '{}'::jsonb,
  version int not null default 1,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dsa_problems (
  dsa_topic_id text references public.dsa_topics(id) on delete cascade,
  problem_id text references public.programming_problems(id) on delete cascade,
  relevance int not null default 0,
  primary key (dsa_topic_id, problem_id)
);

create table if not exists public.test_cases (
  id bigserial primary key,
  problem_id text not null references public.programming_problems(id) on delete cascade,
  name text not null default '',
  input jsonb not null default '{}'::jsonb,
  expected jsonb,
  is_hidden boolean not null default false,
  weight numeric(5,2) not null default 1,
  order_index int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists test_cases_problem_idx on public.test_cases (problem_id, order_index);

-- 6.4 Submissions / progress / bookmarks (owner-only) -----------------------
create table if not exists public.code_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  problem_id text references public.programming_problems(id) on delete set null,
  language_id text,
  code text not null default '',
  status text not null check (status in ('Accepted','Wrong Answer','Compilation Error','Runtime Error','Time Limit Exceeded','Memory Limit Exceeded','Pending')),
  passed int not null default 0,
  total int not null default 0,
  execution_ms int,
  memory_kb int,
  source text not null default 'web',
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists code_submissions_user_idx on public.code_submissions (user_id, created_at desc);
create index if not exists code_submissions_problem_idx on public.code_submissions (problem_id, created_at desc);

create table if not exists public.learning_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null check (scope in ('lesson','problem','dsa_topic','challenge')),
  ref_id text not null,
  status text not null default 'in_progress' check (status in ('in_progress','completed','solved','starred')),
  score int,
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, scope, ref_id)
);
create index if not exists learning_progress_user_idx on public.learning_progress (user_id, updated_at desc);

create table if not exists public.user_bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('problem','lesson','dsa_topic','study_material','project')),
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

-- 6.5 Study materials / challenges / interview questions --------------------
create table if not exists public.study_materials (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'notes' check (category in ('notes','dsa','cheatsheet','interview','project','quiz','revision')),
  language_id text references public.programming_languages(id),
  topic text not null default '',
  difficulty text not null default 'Beginner',
  summary text not null default '',
  content_md text not null default '',
  file_url text,
  tags text[] not null default '{}',
  version int not null default 1,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists study_materials_idx on public.study_materials (category, language_id, published);

create table if not exists public.coding_challenges (
  id text primary key,
  kind text not null default 'daily' check (kind in ('daily','weekly','timed','mock_test','company','topic')),
  title text not null,
  problem_ids text[] not null default '{}',
  company text,
  starts_at timestamptz,
  ends_at timestamptz,
  duration_minutes int,
  config jsonb not null default '{}'::jsonb,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.interview_questions (
  id uuid primary key default gen_random_uuid(),
  track text not null default 'general' check (track in ('dsa','programming','java','python','c_cpp','sql','oop','database','os','network','se','mock')),
  question text not null,
  answer_md text not null default '',
  difficulty text not null default 'Medium',
  tags text[] not null default '{}',
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists interview_questions_track_idx on public.interview_questions (track, published);

-- 6.6 RLS --------------------------------------------------------------------
alter table public.programming_languages enable row level security;
alter table public.programming_courses enable row level security;
alter table public.programming_lessons enable row level security;
alter table public.programming_problems enable row level security;
alter table public.dsa_topics enable row level security;
alter table public.dsa_problems enable row level security;
alter table public.test_cases enable row level security;
alter table public.study_materials enable row level security;
alter table public.coding_challenges enable row level security;
alter table public.interview_questions enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where policyname = 'coding_languages_read') then
    create policy coding_languages_read on public.programming_languages for select using (enabled = true);
    create policy coding_courses_read on public.programming_courses for select using (published = true);
    create policy coding_lessons_read on public.programming_lessons for select using (published = true);
    create policy coding_problems_read on public.programming_problems for select using (published = true);
    create policy coding_dsa_read on public.dsa_topics for select using (published = true);
    create policy coding_dsa_map_read on public.dsa_problems for select using (true);
    create policy coding_tests_read on public.test_cases for select using (true);
    create policy coding_materials_read on public.study_materials for select using (published = true);
    create policy coding_challenges_read on public.coding_challenges for select using (published = true);
    create policy coding_iq_read on public.interview_questions for select using (published = true);
  end if;
end $$;

alter table public.code_submissions enable row level security;
alter table public.learning_progress enable row level security;
alter table public.user_bookmarks enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where policyname = 'coding_submissions_owner') then
    create policy coding_submissions_owner on public.code_submissions for all
      using (auth.uid() = user_id) with check (auth.uid() = user_id);
    create policy coding_progress_owner on public.learning_progress for all
      using (auth.uid() = user_id) with check (auth.uid() = user_id);
    create policy coding_bookmarks_owner on public.user_bookmarks for all
      using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;
