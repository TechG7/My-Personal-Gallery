-- Run this in Supabase Dashboard > SQL Editor.
-- Create a PRIVATE storage bucket named: gallery-media (or change config.js).

create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  album text not null default 'Unsorted',
  kind text not null check (kind in ('image','video')),
  visibility text not null default 'public' check (visibility in ('public','private')),
  storage_path text not null unique,
  public_url text,
  mime_type text,
  size_bytes bigint not null default 0,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.media enable row level security;

-- Public visitors can see public media metadata only.
drop policy if exists "Public can view public media" on public.media;
create policy "Public can view public media" on public.media
for select using (visibility = 'public');

-- Signed-in owner can see all their own rows, including private media.
drop policy if exists "Owner can view own media" on public.media;
create policy "Owner can view own media" on public.media
for select to authenticated using (owner_id = auth.uid());

drop policy if exists "Owner can insert own media" on public.media;
create policy "Owner can insert own media" on public.media
for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists "Owner can delete own media" on public.media;
create policy "Owner can delete own media" on public.media
for delete to authenticated using (owner_id = auth.uid());

-- Storage policies: each admin uploads into their own user-id folder.
drop policy if exists "Owner can upload gallery media" on storage.objects;
create policy "Owner can upload gallery media" on storage.objects
for insert to authenticated with check (bucket_id = 'gallery-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Public can view public gallery files" on storage.objects;
create policy "Public can view public gallery files" on storage.objects
for select to anon, authenticated using (
  bucket_id = 'gallery-media' and exists (
    select 1 from public.media
    where public.media.storage_path = storage.objects.name
      and public.media.visibility = 'public'
  )
);

drop policy if exists "Owner can view own gallery files" on storage.objects;
create policy "Owner can view own gallery files" on storage.objects
for select to authenticated using (
  bucket_id = 'gallery-media' and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Owner can delete own gallery files" on storage.objects;
create policy "Owner can delete own gallery files" on storage.objects
for delete to authenticated using (bucket_id = 'gallery-media' and (storage.foldername(name))[1] = auth.uid()::text);
