-- Tahap 12: foto kegiatan dan foto profil hanya boleh berasal dari storage Supabase Benih sendiri.
-- Tanpa ini, orang bisa memasang URL gambar dari server luar yang mencatat IP setiap pengunjung.
-- Host di bawah adalah proyek Supabase produksi; ganti bila menjalankan di proyek lain.
-- Aman dijalankan ulang.

create or replace function public.is_benih_storage_url(url text, bucket text)
returns boolean language sql immutable as $$
  select url like 'https://rwhttjtiedphczdyimyi.supabase.co/storage/v1/object/public/' || bucket || '/%'
    and url !~ '[\s"''<>]'
$$;

create or replace function public.benih_photos_ok(photos text[])
returns boolean language sql immutable as $$
  select coalesce(bool_and(public.is_benih_storage_url(p, 'activity-photos')), true) from unnest(photos) p
$$;

alter table public.activities drop constraint if exists activities_photos_source_check;
alter table public.activities add constraint activities_photos_source_check
  check (public.benih_photos_ok(photos));

alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check
  check (avatar_url is null or public.is_benih_storage_url(avatar_url, 'avatars'));
