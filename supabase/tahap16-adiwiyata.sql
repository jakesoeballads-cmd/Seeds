-- Benih tahap 16: Buku sekolah Adiwiyata (modul dashboard untuk sekolah Adiwiyata dan calon Adiwiyata).
-- Setiap member bisa mengelola bukunya sendiri: tim dan kader lingkungan, kegiatan Gerakan PBLHS,
-- catatan rutin (sampah, kompos, tanaman, biopori, listrik, air), sekolah imbas, dan rekap tahunan
-- untuk berkas penilaian Adiwiyata. Semua data hanya bisa dibaca dan diubah oleh pemiliknya.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Tim dan kader lingkungan ─────────────
create table if not exists public.adw_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  role text not null default 'siswa' check (role in ('kepala_sekolah', 'guru', 'tendik', 'siswa', 'orang_tua', 'mitra')),
  class_name text not null default '' check (char_length(class_name) <= 40), -- kelas atau jabatan
  kader boolean not null default false, -- kader lingkungan
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ───────────── Kegiatan Gerakan PBLHS ─────────────
create table if not exists public.adw_activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  component text not null default 'perawatan' check (component in ('perawatan', 'pemanfaatan', 'kreatif')),
  topic text not null default 'sampah' check (topic in ('sampah', 'air', 'energi', 'tanaman', 'sanitasi', 'kantin', 'lainnya')),
  participants int not null default 0 check (participants between 0 and 100000),
  in_lesson boolean not null default false, -- terintegrasi dalam pembelajaran
  partner text not null default '' check (char_length(partner) <= 160), -- mitra atau sekolah imbas yang terlibat
  description text not null default '' check (char_length(description) <= 1000),
  evidence_url text not null default '' check (char_length(evidence_url) <= 500 and (evidence_url = '' or evidence_url ~* '^https?://')), -- tautan bukti foto/dokumen
  created_at timestamptz not null default now()
);

-- ───────────── Catatan rutin (angka) ─────────────
create table if not exists public.adw_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('sampah_organik', 'sampah_anorganik', 'kompos', 'tanaman', 'biopori', 'listrik', 'air')),
  quantity numeric(12, 2) not null check (quantity >= 0 and quantity <= 10000000),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Sekolah imbas (sekolah yang dibina) ─────────────
create table if not exists public.adw_schools (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  npsn text not null default '' check (char_length(npsn) <= 20),
  city text not null default '' check (char_length(city) <= 80),
  since date,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists adw_members_owner_idx on public.adw_members (owner_id, name);
create index if not exists adw_activities_owner_idx on public.adw_activities (owner_id, date desc);
create index if not exists adw_records_owner_idx on public.adw_records (owner_id, date desc);
create index if not exists adw_schools_owner_idx on public.adw_schools (owner_id, name);

-- ───────────── Keamanan baris: hanya pemilik ─────────────
alter table public.adw_members enable row level security;
alter table public.adw_activities enable row level security;
alter table public.adw_records enable row level security;
alter table public.adw_schools enable row level security;

drop policy if exists "pemilik tim adiwiyata" on public.adw_members;
create policy "pemilik tim adiwiyata" on public.adw_members for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik kegiatan adiwiyata" on public.adw_activities;
create policy "pemilik kegiatan adiwiyata" on public.adw_activities for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik catatan adiwiyata" on public.adw_records;
create policy "pemilik catatan adiwiyata" on public.adw_records for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik sekolah imbas" on public.adw_schools;
create policy "pemilik sekolah imbas" on public.adw_schools for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

revoke all on public.adw_members, public.adw_activities, public.adw_records, public.adw_schools from anon;
grant select, insert, update, delete on public.adw_members, public.adw_activities, public.adw_records, public.adw_schools to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.adw_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'adw_members' then 5000 when 'adw_activities' then 5000 when 'adw_records' then 20000 else 500 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

drop trigger if exists adw_members_limit on public.adw_members;
create trigger adw_members_limit before insert on public.adw_members for each row execute function public.adw_limit_guard();
drop trigger if exists adw_activities_limit on public.adw_activities;
create trigger adw_activities_limit before insert on public.adw_activities for each row execute function public.adw_limit_guard();
drop trigger if exists adw_records_limit on public.adw_records;
create trigger adw_records_limit before insert on public.adw_records for each row execute function public.adw_limit_guard();
drop trigger if exists adw_schools_limit on public.adw_schools;
create trigger adw_schools_limit before insert on public.adw_schools for each row execute function public.adw_limit_guard();

notify pgrst, 'reload schema';
