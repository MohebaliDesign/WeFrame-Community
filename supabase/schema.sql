-- Run once in Supabase: SQL editor > New query > paste > Run.
create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  first text not null, last text not null,
  words text[] not null,
  opener text not null default '', bio text not null default '', city text not null default '',
  weekend text[] not null default '{}', likes text[] not null default '{}',
  link text not null default '',
  song text not null default '', song_title text not null default '', song_cover text,
  tone text not null default 'color', tape text not null default 'cream',
  newcomer boolean, -- comes for the first time; only the host is told
  photo text not null,
  token_hash text not null
);

alter table public.guests add column if not exists newcomer boolean;

create table if not exists public.album (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  photo text not null,
  caption text not null default '',
  place integer not null default 0,
  sign boolean not null default false
);

-- Only the site's server may touch these tables. With row level security on and no policies,
-- the public keys of the project can neither read nor write them.
alter table public.guests enable row level security;
alter table public.album enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 3000000, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
