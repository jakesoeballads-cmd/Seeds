-- Benih tahap 17: Buku kampung iklim (modul dashboard untuk lokasi Program Kampung Iklim / ProKlim).
-- Setiap member bisa mengelola bukunya sendiri: kelompok warga penggerak, aksi adaptasi dan mitigasi
-- per komponen ProKlim, capaian angka (pohon, biopori, sumur resapan, sampah, energi, ...), dan rekap
-- tahunan untuk pengajuan ProKlim. Semua data hanya bisa dibaca dan diubah oleh pemiliknya.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Kelompok warga penggerak ─────────────
create table if not exists public.pk_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null default 'lainnya' check (kind in ('kelompok_tani', 'bank_sampah', 'pkk', 'karang_taruna', 'kelompok_wanita_tani', 'lembaga_adat', 'lainnya')),
  leader text not null default '' check (char_length(leader) <= 120),
  phone text not null default '' check (char_length(phone) <= 30),
  members int not null default 0 check (members between 0 and 100000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Aksi adaptasi dan mitigasi ─────────────
create table if not exists public.pk_actions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  component text not null check (component in (
    'banjir_kekeringan_longsor', 'ketahanan_pangan', 'pesisir', 'penyakit_iklim',
    'sampah_limbah', 'energi', 'pertanian_rendah_emisi', 'tutupan_vegetasi', 'kebakaran_lahan',
    'kelembagaan'
  )),
  location text not null default '' check (char_length(location) <= 120), -- RT/RW atau dusun
  group_id uuid references public.pk_groups (id) on delete set null,
  participants int not null default 0 check (participants between 0 and 100000),
  funding text not null default '' check (char_length(funding) <= 120), -- swadaya, dana desa, CSR, ...
  description text not null default '' check (char_length(description) <= 1000),
  evidence_url text not null default '' check (char_length(evidence_url) <= 500 and (evidence_url = '' or evidence_url ~* '^https?://')),
  created_at timestamptz not null default now()
);

-- ───────────── Capaian angka ─────────────
create table if not exists public.pk_outputs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  indicator text not null check (indicator in (
    'pohon', 'biopori', 'sumur_resapan', 'sampah_dikelola', 'kompos', 'pekarangan',
    'panel_surya', 'biogas', 'ipal', 'tandon_air'
  )),
  quantity numeric(12, 2) not null check (quantity >= 0 and quantity <= 10000000),
  location text not null default '' check (char_length(location) <= 120),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists pk_groups_owner_idx on public.pk_groups (owner_id, name);
create index if not exists pk_actions_owner_idx on public.pk_actions (owner_id, date desc);
create index if not exists pk_actions_group_idx on public.pk_actions (group_id);
create index if not exists pk_outputs_owner_idx on public.pk_outputs (owner_id, date desc);

-- ───────────── Keamanan baris: hanya pemilik ─────────────
alter table public.pk_groups enable row level security;
alter table public.pk_actions enable row level security;
alter table public.pk_outputs enable row level security;

drop policy if exists "pemilik kelompok proklim" on public.pk_groups;
create policy "pemilik kelompok proklim" on public.pk_groups for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
-- Kelompok pada aksi harus milik sendiri (foreign key tidak memeriksa RLS).
drop policy if exists "pemilik aksi proklim" on public.pk_actions;
create policy "pemilik aksi proklim" on public.pk_actions for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (group_id is null or exists (select 1 from public.pk_groups g where g.id = group_id and g.owner_id = auth.uid())));
drop policy if exists "pemilik capaian proklim" on public.pk_outputs;
create policy "pemilik capaian proklim" on public.pk_outputs for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

revoke all on public.pk_groups, public.pk_actions, public.pk_outputs from anon;
grant select, insert, update, delete on public.pk_groups, public.pk_actions, public.pk_outputs to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.pk_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'pk_groups' then 500 when 'pk_actions' then 5000 else 20000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

drop trigger if exists pk_groups_limit on public.pk_groups;
create trigger pk_groups_limit before insert on public.pk_groups for each row execute function public.pk_limit_guard();
drop trigger if exists pk_actions_limit on public.pk_actions;
create trigger pk_actions_limit before insert on public.pk_actions for each row execute function public.pk_limit_guard();
drop trigger if exists pk_outputs_limit on public.pk_outputs;
create trigger pk_outputs_limit before insert on public.pk_outputs for each row execute function public.pk_limit_guard();

notify pgrst, 'reload schema';
