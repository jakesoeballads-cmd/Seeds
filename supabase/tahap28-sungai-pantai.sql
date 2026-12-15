-- Benih tahap 28: Buku sungai & pantai (modul dashboard untuk komunitas sungai dan pantai).
-- Setiap member bisa mengelola bukunya sendiri: lokasi (sungai, pantai, muara, danau, saluran), aksi bersih
-- (relawan, jam kerja, panjang area) dengan sampah per jenis dan tujuannya, serta pemantauan rutin
-- (warna air, bau, tingkat sampah, pH).
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Lokasi ─────────────
create table if not exists public.sg_sites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null default 'sungai' check (kind in ('sungai', 'pantai', 'muara', 'danau', 'saluran', 'lainnya')),
  area text not null default '' check (char_length(area) <= 160), -- desa / kecamatan
  length_m int not null default 0 check (length_m between 0 and 10000000), -- panjang ruas yang diampu
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Aksi bersih ─────────────
create table if not exists public.sg_cleanups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  site_id uuid not null references public.sg_sites (id) on delete restrict,
  date date not null,
  volunteers int not null default 0 check (volunteers between 0 and 1000000),
  hours numeric(6, 1) not null default 0 check (hours between 0 and 1000),
  length_m int not null default 0 check (length_m between 0 and 10000000), -- panjang yang dibersihkan
  partner text not null default '' check (char_length(partner) <= 160), -- mitra / sponsor
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Sampah per aksi: jenis, berat, tujuan ─────────────
create table if not exists public.sg_waste (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cleanup_id uuid not null references public.sg_cleanups (id) on delete cascade,
  category text not null check (category in ('plastik', 'botol', 'styrofoam', 'kaca', 'logam', 'kain', 'organik', 'residu', 'b3')),
  kg numeric(10, 2) not null check (kg > 0 and kg <= 10000000),
  fate text not null default 'tpa' check (fate in ('bank_sampah', 'daur_ulang', 'kompos', 'tpa')),
  created_at timestamptz not null default now()
);

-- ───────────── Pemantauan lokasi ─────────────
create table if not exists public.sg_checks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  site_id uuid not null references public.sg_sites (id) on delete cascade,
  date date not null,
  color text not null default 'jernih' check (color in ('jernih', 'keruh', 'coklat', 'hijau', 'hitam')),
  smell boolean not null default false,
  trash int not null default 0 check (trash between 0 and 3), -- 0 bersih, 1 sedikit, 2 banyak, 3 menumpuk
  ph numeric(3, 1) check (ph between 0 and 14),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists sg_sites_owner_idx on public.sg_sites (owner_id, name);
create index if not exists sg_cleanups_owner_idx on public.sg_cleanups (owner_id, date desc);
create index if not exists sg_cleanups_site_idx on public.sg_cleanups (site_id);
create index if not exists sg_waste_owner_idx on public.sg_waste (owner_id);
create index if not exists sg_waste_cleanup_idx on public.sg_waste (cleanup_id);
create index if not exists sg_checks_owner_idx on public.sg_checks (owner_id, date desc);
create index if not exists sg_checks_site_idx on public.sg_checks (site_id);

-- ───────────── Keamanan baris: hanya pemilik, dan rujukan harus milik sendiri ─────────────
alter table public.sg_sites enable row level security;
alter table public.sg_cleanups enable row level security;
alter table public.sg_waste enable row level security;
alter table public.sg_checks enable row level security;

drop policy if exists "pemilik lokasi sungai pantai" on public.sg_sites;
create policy "pemilik lokasi sungai pantai" on public.sg_sites for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik aksi bersih" on public.sg_cleanups;
create policy "pemilik aksi bersih" on public.sg_cleanups for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.sg_sites s where s.id = site_id and s.owner_id = auth.uid()));
drop policy if exists "pemilik sampah aksi" on public.sg_waste;
create policy "pemilik sampah aksi" on public.sg_waste for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.sg_cleanups c where c.id = cleanup_id and c.owner_id = auth.uid()));
drop policy if exists "pemilik pemantauan" on public.sg_checks;
create policy "pemilik pemantauan" on public.sg_checks for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.sg_sites s where s.id = site_id and s.owner_id = auth.uid()));

revoke all on public.sg_sites, public.sg_cleanups, public.sg_waste, public.sg_checks from anon;
grant select, insert, update, delete on public.sg_sites, public.sg_cleanups, public.sg_waste, public.sg_checks to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.sg_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'sg_sites' then 1000 when 'sg_cleanups' then 50000 else 200000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

-- ───────────── Tanggal wajar: sejak 2000, paling jauh besok ─────────────
create or replace function public.sg_date_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.date < date '2000-01-01' or new.date > current_date + 1 then raise exception 'Tanggal tidak valid' using hint = 'kopDate'; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['sg_sites', 'sg_cleanups', 'sg_waste', 'sg_checks'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_limit', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.sg_limit_guard()', t || '_limit', t);
  end loop;
  foreach t in array array['sg_cleanups', 'sg_checks'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_date', t);
    execute format('create trigger %I before insert or update of date on public.%I for each row execute function public.sg_date_guard()', t || '_date', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
