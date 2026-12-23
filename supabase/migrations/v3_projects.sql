-- PLAN ARC V3 Phase 3 Migration
-- Run in Supabase Dashboard -> SQL Editor.
-- Strict Row Level Security (RLS): users can ONLY read/write their own data.

-- 1. Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  budget integer not null default 0 check (budget >= 0),
  created_at timestamptz not null default now()
);

alter table public.projects enable row level security;

drop policy if exists "projects_owner_select" on public.projects;
create policy "projects_owner_select" on public.projects
  for select using (auth.uid() = user_id);
drop policy if exists "projects_owner_insert" on public.projects;
create policy "projects_owner_insert" on public.projects
  for insert with check (auth.uid() = user_id);
drop policy if exists "projects_owner_update" on public.projects;
create policy "projects_owner_update" on public.projects
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "projects_owner_delete" on public.projects;
create policy "projects_owner_delete" on public.projects
  for delete using (auth.uid() = user_id);

-- 2. Project Stages
create table if not exists public.project_stages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  sort_order integer not null default 0
);

alter table public.project_stages enable row level security;

drop policy if exists "stages_owner_all" on public.project_stages;
create policy "stages_owner_all" on public.project_stages
  for all using (
    exists (
      select 1 from public.projects p
      where p.id = project_stages.project_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_stages.project_id and p.user_id = auth.uid()
    )
  );

-- 3. Project Diary & Expenses (with optional private photo path)
create table if not exists public.project_entries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  note text not null check (char_length(note) between 1 and 500),
  expense_amount integer not null default 0 check (expense_amount >= 0),
  photo_path text,
  created_at timestamptz not null default now()
);

alter table public.project_entries enable row level security;

drop policy if exists "entries_owner_all" on public.project_entries;
create policy "entries_owner_all" on public.project_entries
  for all using (
    exists (
      select 1 from public.projects p
      where p.id = project_entries.project_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_entries.project_id and p.user_id = auth.uid()
    )
  );

-- 4. Private storage bucket for project photos (<userId>/<projectId>/<filename>)
insert into storage.buckets (id, name, public)
values ('project-photos', 'project-photos', false)
on conflict (id) do nothing;

drop policy if exists "project_photos_owner_select" on storage.objects;
create policy "project_photos_owner_select" on storage.objects
  for select using (
    bucket_id = 'project-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "project_photos_owner_insert" on storage.objects;
create policy "project_photos_owner_insert" on storage.objects
  for insert with check (
    bucket_id = 'project-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "project_photos_owner_delete" on storage.objects;
create policy "project_photos_owner_delete" on storage.objects
  for delete using (
    bucket_id = 'project-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 5. Digital Agreements (fixed template, accepted by both then locked)
create table if not exists public.agreements (
  id uuid primary key default gen_random_uuid(),
  request_id bigint not null unique references public.requests(id) on delete cascade,
  terms_text text not null check (char_length(terms_text) between 10 and 2000),
  amount_rupees integer not null default 0 check (amount_rupees >= 0),
  user_accepted boolean not null default false,
  provider_accepted boolean not null default false,
  locked boolean not null default false,
  paid_confirmed boolean not null default false,
  received_confirmed boolean not null default false,
  status text not null default 'active' check (status in ('active', 'disputed')),
  created_at timestamptz not null default now()
);

alter table public.agreements enable row level security;

drop policy if exists "agreements_participants_select" on public.agreements;
create policy "agreements_participants_select" on public.agreements
  for select using (
    exists (
      select 1 from public.requests r
      where r.id = agreements.request_id
        and (r.user_id = auth.uid() or r.provider_id = auth.uid())
    )
  );
drop policy if exists "agreements_participants_insert" on public.agreements;
create policy "agreements_participants_insert" on public.agreements
  for insert with check (
    exists (
      select 1 from public.requests r
      where r.id = agreements.request_id
        and (r.user_id = auth.uid() or r.provider_id = auth.uid())
    )
  );
drop policy if exists "agreements_participants_update" on public.agreements;
create policy "agreements_participants_update" on public.agreements
  for update using (
    exists (
      select 1 from public.requests r
      where r.id = agreements.request_id
        and (r.user_id = auth.uid() or r.provider_id = auth.uid())
    )
  );

-- 6. No-show reports
create table if not exists public.no_show_reports (
  id uuid primary key default gen_random_uuid(),
  request_id bigint not null references public.requests(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 300),
  created_at timestamptz not null default now(),
  unique (request_id, reporter_id)
);

alter table public.no_show_reports enable row level security;

drop policy if exists "noshow_owner_select" on public.no_show_reports;
create policy "noshow_owner_select" on public.no_show_reports
  for select using (auth.uid() = reporter_id);
drop policy if exists "noshow_owner_insert" on public.no_show_reports;
create policy "noshow_owner_insert" on public.no_show_reports
  for insert with check (
    auth.uid() = reporter_id
    and exists (
      select 1 from public.requests r
      where r.id = no_show_reports.request_id
        and (r.user_id = auth.uid() or r.provider_id = auth.uid())
    )
  );
