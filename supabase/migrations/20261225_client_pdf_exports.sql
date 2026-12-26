-- LED WallPro: Private Client Spec PDF Archive & Email Notification Schema
-- Run in Supabase SQL Editor (Dashboard -> SQL Editor -> New query).

-- 1. Optional admin role column on public.profiles (safe if column already exists)
alter table public.profiles
  add column if not exists role text not null default 'user';

-- 2. Helper function checking Connect Media Solutions owner/admin privileges server-side
create or replace function public.is_cms_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and lower(coalesce(p.role, '')) in ('admin', 'owner')
  )
  or lower(coalesce(auth.jwt() ->> 'email', '')) in (
    'info@connectmediasolutions.in',
    'rajat.mahendra4u@gmail.com'
  );
$$;

-- 3. Metadata table for archived Client Spec PDF exports
create table if not exists public.client_pdf_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  room_config_id uuid null references public.led_room_configs (id) on delete set null,
  project_name text not null,
  client_name text not null default 'Walk-in Client',
  storage_path text not null unique,
  total_cabinets integer not null default 0,
  total_pixels bigint not null default 0,
  estimated_subtotal numeric(14, 2) not null default 0,
  emailed_status text not null default 'pending'
    check (emailed_status in ('pending', 'queued', 'emailed', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_client_pdf_exports_created_at
  on public.client_pdf_exports (created_at desc);

create index if not exists idx_client_pdf_exports_user_id
  on public.client_pdf_exports (user_id);

alter table public.client_pdf_exports enable row level security;

-- Authenticated users can insert only their own export metadata under their uid prefix
drop policy if exists "Users can insert own pdf exports" on public.client_pdf_exports;
create policy "Users can insert own pdf exports"
  on public.client_pdf_exports
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and storage_path like (auth.uid()::text || '/%')
  );

-- Authenticated users can read their own rows; CMS owner/admin can read all rows
drop policy if exists "Users read own or admin reads all pdf exports" on public.client_pdf_exports;
create policy "Users read own or admin reads all pdf exports"
  on public.client_pdf_exports
  for select
  to authenticated
  using (auth.uid() = user_id or public.is_cms_admin());

-- 4. Private Storage bucket `client-spec-pdfs` (15 MB max, PDF MIME type only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'client-spec-pdfs',
  'client-spec-pdfs',
  false,
  15728640,
  array['application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = 15728640,
    allowed_mime_types = array['application/pdf'];

-- Storage RLS: users can upload PDFs strictly under `<auth.uid()>/...`
drop policy if exists "Users upload own client spec pdfs" on storage.objects;
create policy "Users upload own client spec pdfs"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'client-spec-pdfs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage RLS: users can read own PDFs; CMS owner/admin can read all archived PDFs
drop policy if exists "Users or admin read client spec pdfs" on storage.objects;
create policy "Users or admin read client spec pdfs"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'client-spec-pdfs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_cms_admin()
    )
  );
