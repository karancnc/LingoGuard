-- LingoGuard AI schema
-- Apply in the Supabase SQL editor or with the Supabase CLI.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  website_name text,
  base_url text not null,
  source_language text not null default 'en',
  target_languages text[] not null default '{}',
  sitemap_url text,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed', 'cancelled')),
  total_pages integer not null default 0,
  pages_completed integer not null default 0,
  total_issues integer not null default 0,
  quality_score integer,
  started_at timestamptz,
  completed_at timestamptz,
  error_message text,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.scanned_pages (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references public.scans (id) on delete cascade,
  url text not null,
  language text not null,
  title text,
  status text not null default 'ok' check (status in ('ok', 'failed')),
  screenshot_url text,
  extracted_content jsonb,
  viewport text not null default 'desktop',
  created_at timestamptz not null default now()
);

create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references public.scans (id) on delete cascade,
  page_id uuid references public.scanned_pages (id) on delete set null,
  category text not null,
  severity text not null check (severity in ('critical', 'high', 'medium', 'low')),
  status text not null default 'open' check (status in ('open', 'in_review', 'fixed', 'ignored')),
  language text,
  element_selector text,
  source_text text,
  target_text text,
  title text not null,
  description text not null,
  evidence jsonb not null default '{}'::jsonb,
  screenshot_url text,
  ai_recommendation text,
  confidence numeric,
  created_at timestamptz not null default now()
);

create table if not exists public.scan_reports (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references public.scans (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  file_url text not null,
  format text not null default 'pdf' check (format in ('csv', 'pdf')),
  created_at timestamptz not null default now()
);

create index if not exists projects_user_id_idx on public.projects (user_id);
create index if not exists scans_user_id_idx on public.scans (user_id, created_at desc);
create index if not exists scans_status_idx on public.scans (status, created_at);
create index if not exists scanned_pages_scan_id_idx on public.scanned_pages (scan_id);
create index if not exists issues_scan_id_idx on public.issues (scan_id);
create index if not exists issues_status_idx on public.issues (status);
create index if not exists scan_reports_user_id_idx on public.scan_reports (user_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email)
  on conflict (id) do update set full_name = excluded.full_name, email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.scans enable row level security;
alter table public.scanned_pages enable row level security;
alter table public.issues enable row level security;
alter table public.scan_reports enable row level security;

create policy profiles_select_own on public.profiles for select using (auth.uid() = id);
create policy profiles_update_own on public.profiles for update using (auth.uid() = id);
create policy profiles_insert_own on public.profiles for insert with check (auth.uid() = id);

create policy projects_own on public.projects for all
using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy scans_own on public.scans for all
using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy pages_own on public.scanned_pages for all
using (exists (select 1 from public.scans s where s.id = scan_id and s.user_id = auth.uid()))
with check (exists (select 1 from public.scans s where s.id = scan_id and s.user_id = auth.uid()));

create policy issues_own on public.issues for all
using (exists (select 1 from public.scans s where s.id = scan_id and s.user_id = auth.uid()))
with check (exists (select 1 from public.scans s where s.id = scan_id and s.user_id = auth.uid()));

create policy reports_own on public.scan_reports for all
using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('scan-screenshots', 'scan-screenshots', false)
on conflict (id) do nothing;

create policy screenshots_owner_read on storage.objects for select
using (bucket_id = 'scan-screenshots' and auth.uid()::text = (storage.foldername(name))[1]);

create policy screenshots_owner_insert on storage.objects for insert
with check (bucket_id = 'scan-screenshots' and auth.uid()::text = (storage.foldername(name))[1]);
