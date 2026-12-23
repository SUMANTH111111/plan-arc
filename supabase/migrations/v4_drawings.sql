-- PLAN ARC V4: Get Buildable Drawings (private PDFs + strict RLS)
-- Run once in Supabase Dashboard -> SQL Editor.

create table if not exists public.plan_drawings (
  id uuid primary key default gen_random_uuid(),
  request_id bigint not null unique references public.requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_id uuid not null references auth.users(id) on delete cascade,
  house_model_json jsonb not null,
  pdf_path text,
  created_at timestamptz not null default now()
);

alter table public.plan_drawings enable row level security;

-- Helper: true when logged-in user is admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Only that user, that architect, and admin can read
drop policy if exists "drawings_select_participants_or_admin" on public.plan_drawings;
create policy "drawings_select_participants_or_admin" on public.plan_drawings
  for select using (
    auth.uid() = user_id
    or auth.uid() = provider_id
    or public.is_admin()
  );

-- Only the home builder (user) can create a drawing request for their own plan
drop policy if exists "drawings_insert_user" on public.plan_drawings;
create policy "drawings_insert_user" on public.plan_drawings
  for insert with check (auth.uid() = user_id);

-- Only the assigned architect can update pdf_path
drop policy if exists "drawings_update_architect" on public.plan_drawings;
create policy "drawings_update_architect" on public.plan_drawings
  for update using (auth.uid() = provider_id)
  with check (auth.uid() = provider_id);

-- Private storage bucket: buildable-drawings (<requestId>/<filename>.pdf)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('buildable-drawings', 'buildable-drawings', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

-- Only that user, that architect, and admin can read PDFs in buildable-drawings
drop policy if exists "drawings_bucket_select" on storage.objects;
create policy "drawings_bucket_select" on storage.objects
  for select using (
    bucket_id = 'buildable-drawings'
    and (
      public.is_admin()
      or exists (
        select 1 from public.plan_drawings d
        where d.request_id::text = (storage.foldername(name))[1]
          and (d.user_id = auth.uid() or d.provider_id = auth.uid())
      )
    )
  );

-- Only the assigned architect can upload PDFs to <requestId>/...
drop policy if exists "drawings_bucket_insert" on storage.objects;
create policy "drawings_bucket_insert" on storage.objects
  for insert with check (
    bucket_id = 'buildable-drawings'
    and exists (
      select 1 from public.plan_drawings d
      where d.request_id::text = (storage.foldername(name))[1]
        and d.provider_id = auth.uid()
    )
  );

-- Only the assigned architect can delete/replace their uploaded PDF
drop policy if exists "drawings_bucket_delete" on storage.objects;
create policy "drawings_bucket_delete" on storage.objects
  for delete using (
    bucket_id = 'buildable-drawings'
    and exists (
      select 1 from public.plan_drawings d
      where d.request_id::text = (storage.foldername(name))[1]
        and d.provider_id = auth.uid()
    )
  );
