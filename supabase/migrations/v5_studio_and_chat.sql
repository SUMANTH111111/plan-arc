-- PLAN ARC V5: 3D Studio private saves + separate daily AI limit for chat
-- Run once in Supabase Dashboard -> SQL Editor.

-- 1. Private 3D Studio projects (owner only)
create table if not exists public.studio_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  model_json jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.studio_projects enable row level security;

create policy "studio_owner_select" on public.studio_projects
  for select using (auth.uid() = user_id);
create policy "studio_owner_insert" on public.studio_projects
  for insert with check (auth.uid() = user_id);
create policy "studio_owner_update" on public.studio_projects
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "studio_owner_delete" on public.studio_projects
  for delete using (auth.uid() = user_id);

-- 2. Separate daily chat usage table (does not touch existing ai_usage PK)
create table if not exists public.ai_chat_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default current_date,
  call_count integer not null default 0,
  primary key (user_id, usage_date)
);

alter table public.ai_chat_usage enable row level security;
