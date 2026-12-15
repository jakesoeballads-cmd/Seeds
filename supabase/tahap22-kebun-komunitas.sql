-- Benih tahap 22: Buku kebun komunitas (modul dashboard untuk kebun komunitas dan urban farming).
-- Setiap member bisa mengelola bukunya sendiri: bedeng/kavling dan penggarapnya, catatan tanam, panen per komoditas
-- dan ke mana hasilnya (dibagi, dijual, didonasikan), serta perawatan (siram, pupuk, kompos, gotong royong).
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Anggota / penggarap ─────────────
create table if not exists public.kb_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  phone text not null default '' check (char_length(phone) <= 30),
  joined date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ───────────── Bedeng / kavling ─────────────
create table if not exists public.kb_plots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80), -- misalnya: Bedeng A1, Vertikultur, Kolam lele
  kind text not null default 'bersama' check (kind in ('bersama', 'kavling', 'pembibitan', 'kolam', 'kompos')),
  area_m2 numeric(8, 2) not null default 0 check (area_m2 between 0 and 1000000),
  member_id uuid references public.kb_members (id) on delete set null, -- penggarap kavling
  active boolean not null default true,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Tanam ─────────────
create table if not exists public.kb_plantings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plot_id uuid references public.kb_plots (id) on delete set null,
  crop text not null check (char_length(btrim(crop)) between 1 and 80),
  date date not null,
  quantity numeric(10, 2) not null default 0 check (quantity between 0 and 10000000),
  unit text not null default 'bibit' check (unit in ('bibit', 'gram_benih', 'batang', 'polybag', 'ekor')),
  expected_harvest date,
  status text not null default 'tumbuh' check (status in ('tumbuh', 'panen', 'selesai', 'gagal')),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check (expected_harvest is null or expected_harvest >= date)
);

-- ───────────── Panen ─────────────
create table if not exists public.kb_harvests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plot_id uuid references public.kb_plots (id) on delete set null,
  planting_id uuid references public.kb_plantings (id) on delete set null,
  crop text not null check (char_length(btrim(crop)) between 1 and 80),
  date date not null,
  kg numeric(10, 2) not null check (kg > 0 and kg <= 1000000),
  use text not null default 'dibagi' check (use in ('dibagi', 'dijual', 'donasi', 'konsumsi')),
  amount int not null default 0 check (amount between 0 and 2000000000), -- hasil penjualan, bila dijual
  recipient text not null default '' check (char_length(recipient) <= 120), -- penerima donasi atau pembeli
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Perawatan dan kegiatan ─────────────
create table if not exists public.kb_activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('siram', 'pupuk', 'kompos_masuk', 'kompos_jadi', 'semai', 'hama', 'gotong_royong', 'pelatihan', 'lainnya')),
  plot_id uuid references public.kb_plots (id) on delete set null,
  quantity numeric(10, 2) not null default 0 check (quantity between 0 and 10000000), -- kg sampah organik, kg kompos, liter air, dll.
  participants int not null default 0 check (participants between 0 and 100000),
  hours numeric(5, 2) not null default 0 check (hours between 0 and 240),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists kb_members_owner_idx on public.kb_members (owner_id, name);
create index if not exists kb_plots_owner_idx on public.kb_plots (owner_id, name);
create index if not exists kb_plots_member_idx on public.kb_plots (member_id);
create index if not exists kb_plantings_owner_idx on public.kb_plantings (owner_id, date desc);
create index if not exists kb_plantings_plot_idx on public.kb_plantings (plot_id);
create index if not exists kb_harvests_owner_idx on public.kb_harvests (owner_id, date desc);
create index if not exists kb_harvests_plot_idx on public.kb_harvests (plot_id);
create index if not exists kb_harvests_planting_idx on public.kb_harvests (planting_id);
create index if not exists kb_activities_owner_idx on public.kb_activities (owner_id, date desc);
create index if not exists kb_activities_plot_idx on public.kb_activities (plot_id);

-- ───────────── Keamanan baris: hanya pemilik, dan rujukan harus milik sendiri ─────────────
alter table public.kb_members enable row level security;
alter table public.kb_plots enable row level security;
alter table public.kb_plantings enable row level security;
alter table public.kb_harvests enable row level security;
alter table public.kb_activities enable row level security;

drop policy if exists "pemilik anggota kebun" on public.kb_members;
create policy "pemilik anggota kebun" on public.kb_members for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik bedeng" on public.kb_plots;
create policy "pemilik bedeng" on public.kb_plots for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (member_id is null or exists (select 1 from public.kb_members m where m.id = member_id and m.owner_id = auth.uid())));
drop policy if exists "pemilik tanam" on public.kb_plantings;
create policy "pemilik tanam" on public.kb_plantings for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (plot_id is null or exists (select 1 from public.kb_plots p where p.id = plot_id and p.owner_id = auth.uid())));
drop policy if exists "pemilik panen" on public.kb_harvests;
create policy "pemilik panen" on public.kb_harvests for all to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and (plot_id is null or exists (select 1 from public.kb_plots p where p.id = plot_id and p.owner_id = auth.uid()))
    and (planting_id is null or exists (select 1 from public.kb_plantings t where t.id = planting_id and t.owner_id = auth.uid()))
  );
drop policy if exists "pemilik perawatan kebun" on public.kb_activities;
create policy "pemilik perawatan kebun" on public.kb_activities for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (plot_id is null or exists (select 1 from public.kb_plots p where p.id = plot_id and p.owner_id = auth.uid())));

revoke all on public.kb_members, public.kb_plots, public.kb_plantings, public.kb_harvests, public.kb_activities from anon;
grant select, insert, update, delete on public.kb_members, public.kb_plots, public.kb_plantings, public.kb_harvests, public.kb_activities to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.kb_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'kb_members' then 5000 when 'kb_plots' then 2000 else 100000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

-- ───────────── Tanggal wajar: sejak 2000, paling jauh besok ─────────────
create or replace function public.kb_date_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.date < date '2000-01-01' or new.date > current_date + 1 then raise exception 'Tanggal tidak valid' using hint = 'kopDate'; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['kb_members', 'kb_plots', 'kb_plantings', 'kb_harvests', 'kb_activities'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_limit', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.kb_limit_guard()', t || '_limit', t);
  end loop;
  foreach t in array array['kb_plantings', 'kb_harvests', 'kb_activities'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_date', t);
    execute format('create trigger %I before insert or update of date on public.%I for each row execute function public.kb_date_guard()', t || '_date', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
