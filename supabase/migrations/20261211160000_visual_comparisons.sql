-- Visual comparison requests. Phase 1 stores the validated Figma frame and website URL.
-- Later phases fill queued, running, completed, failed, and cancelled.

create table if not exists public.visual_comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  figma_url text not null,
  file_key text not null,
  node_id text not null,
  website_url text not null,
  viewports text[] not null,
  status text not null default 'saved' check (status in ('saved', 'queued', 'running', 'completed', 'failed', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint visual_comparisons_viewports_check check (
    cardinality(viewports) between 1 and 3
    and viewports <@ array['desktop', 'tablet', 'mobile']::text[]
  )
);

create index if not exists visual_comparisons_user_id_idx on public.visual_comparisons (user_id, created_at desc);

alter table public.visual_comparisons enable row level security;

create policy visual_comparisons_own on public.visual_comparisons for all
using (auth.uid() = user_id) with check (auth.uid() = user_id);
