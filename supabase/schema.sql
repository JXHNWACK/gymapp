-- Cadence Fitness (UK) — Supabase Schema & Row Level Security
-- Run this in your Supabase SQL Editor when connecting cloud accounts for friends.

create extension if not exists "pgcrypto";

-- 1. Invite allowlist (keep sign-ups private to your friend group!)
create table if not exists public.invite_allowlist (
  email text primary key,
  invited_by text default 'owner',
  created_at timestamptz not null default now()
);

-- 2. User profiles (1 row per auth user)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  goal text not null default 'cut' check (goal in ('cut', 'maintain', 'lean_bulk')),
  sex text not null default 'male',
  age integer not null default 27,
  height_cm integer not null default 180,
  current_weight_kg numeric(5,2) not null default 80,
  target_weight_kg numeric(5,2) not null default 76,
  activity text not null default 'moderate',
  unit text not null default 'kg' check (unit in ('kg', 'lb')),
  training_day_carb_shift_g integer not null default 25,
  daily_water_goal_ml integer not null default 2800,
  manual_targets jsonb,
  approval_status text not null default 'pending' check (approval_status in ('approved', 'pending', 'denied')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper: check if the calling user is approved (or owner/admin)
create or replace function public.is_approved_user()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and approval_status = 'approved'
  );
$$;

create or replace function public.is_admin_user()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin = true
  );
$$;

-- 2b. Friends Group Chat ("Squad") — approved members only
create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text not null,
  avatar_initials text not null,
  accent_hex text not null default '#10b981',
  text text not null,
  shared_card jsonb,
  reactions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 3. Shared friend-group food cache (faster UK lookup + saves external API calls)
create table if not exists public.shared_foods (
  id text primary key,
  created_by uuid references auth.users(id) on delete set null,
  name text not null,
  brand text,
  category text not null,
  source text not null,
  serving_label text not null,
  serving_grams integer not null default 100,
  barcode text,
  macros jsonb not null,
  created_at timestamptz not null default now()
);

-- 4. Per-user meal diary logs
create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  slot text not null check (slot in ('breakfast', 'lunch', 'dinner', 'snack', 'drinks')),
  name text not null,
  brand text,
  source text not null,
  servings numeric(6,2) not null default 1,
  serving_label text not null,
  macros jsonb not null,
  photo_path text, -- path inside private meal-photos bucket
  notes text,
  logged_at timestamptz not null default now()
);

-- 5. Per-user workout plan (weekly split)
create table if not exists public.workout_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_json jsonb not null,
  updated_at timestamptz not null default now()
);

-- 6. Per-user gym & weights diary
create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_date date not null,
  title text not null,
  duration_min integer not null default 0,
  exercises jsonb not null,
  total_volume_kg numeric(10,2) not null default 0,
  pr_count integer not null default 0,
  notes text,
  finished_at timestamptz not null default now()
);

-- 7. Per-user body weight trend
create table if not exists public.body_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  weight_kg numeric(5,2) not null,
  unique (user_id, log_date)
);

-- Enable Row Level Security everywhere
alter table public.invite_allowlist enable row level security;
alter table public.profiles enable row level security;
alter table public.shared_foods enable row level security;
alter table public.meal_logs enable row level security;
alter table public.workout_plans enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.body_weights enable row level security;
alter table public.group_messages enable row level security;

-- Policies: strict per-user isolation + owner approval workflow
create policy "Users view own profile or admin views all" on public.profiles
  for select using (auth.uid() = id or public.is_admin_user());

create policy "Users insert own pending profile" on public.profiles
  for insert with check (auth.uid() = id and approval_status = 'pending' and is_admin = false);

create policy "Users update own profile fields" on public.profiles
  for update using (auth.uid() = id or public.is_admin_user())
  with check (
    public.is_admin_user()
    or (auth.uid() = id and approval_status = (select p.approval_status from public.profiles p where p.id = auth.uid()) and is_admin = false)
  );

create policy "Approved users read group chat" on public.group_messages
  for select using (public.is_approved_user());

create policy "Approved users post group chat" on public.group_messages
  for insert with check (public.is_approved_user() and auth.uid() = user_id);

create policy "Approved users react in group chat" on public.group_messages
  for update using (public.is_approved_user());

-- Enable Realtime on group_messages so messages appear instantaneously across phones
alter publication supabase_realtime add table public.group_messages;

create policy "Users manage own meal logs" on public.meal_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own workout plan" on public.workout_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own sessions" on public.workout_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own weights" on public.body_weights
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Authenticated users read shared foods" on public.shared_foods
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users add shared foods" on public.shared_foods
  for insert with check (auth.role() = 'authenticated' and auth.uid() = created_by);

-- Private storage bucket for meal photos
insert into storage.buckets (id, name, public)
values ('meal-photos', 'meal-photos', false)
on conflict (id) do nothing;

create policy "Users upload own meal photos" on storage.objects
  for insert with check (
    bucket_id = 'meal-photos' and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users view own meal photos" on storage.objects
  for select using (
    bucket_id = 'meal-photos' and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users delete own meal photos" on storage.objects
  for delete using (
    bucket_id = 'meal-photos' and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Owner bootstrap (run once after signing in with your own email):
-- update public.profiles set is_admin = true, approval_status = 'approved' where email = 'you@example.co.uk';
