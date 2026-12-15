-- Benih tahap 23: Buku tani organik (modul dashboard untuk petani dan kelompok tani organik).
-- Catatan yang biasa diminta saat inspeksi PAMOR/PGS atau LSO organik: lahan dan status konversinya, sertifikat,
-- semua input (pupuk, pestisida nabati, benih) dan asalnya, panen per kode lot, dan penjualan per lot
-- sehingga setiap kiloan bisa dilacak dari lahan sampai pembeli.
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Lahan ─────────────
create table if not exists public.og_lands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80), -- misalnya: Sawah Pak Darto, Kebun atas
  area_m2 numeric(12, 2) not null default 0 check (area_m2 between 0 and 100000000),
  status text not null default 'konversi' check (status in ('konversi', 'organik', 'non_organik')),
  conversion_start date, -- mulai masa konversi (tanpa bahan kimia sintetis)
  location text not null default '' check (char_length(location) <= 160),
  active boolean not null default true,
  note text not null default '' check (char_length(note) <= 300), -- batas/pagar hidup, sumber air, dll.
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Sertifikat ─────────────
create table if not exists public.og_certs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  scheme text not null default 'pamor' check (scheme in ('pamor', 'lso', 'internasional', 'lainnya')),
  body text not null default '' check (char_length(body) <= 120), -- lembaga penerbit
  number text not null default '' check (char_length(number) <= 80),
  issued date,
  expires date,
  scope text not null default '' check (char_length(scope) <= 300), -- lahan/komoditas yang dicakup
  created_at timestamptz not null default now(),
  check (expires is null or issued is null or expires >= issued)
);

-- ───────────── Input (pupuk, pestisida nabati, benih, dll.) ─────────────
create table if not exists public.og_inputs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  land_id uuid references public.og_lands (id) on delete set null,
  kind text not null check (kind in ('pupuk', 'pestisida', 'benih', 'pembenah', 'lainnya')),
  product text not null check (char_length(btrim(product)) between 1 and 120),
  source text not null default 'buat_sendiri' check (source in ('buat_sendiri', 'beli')),
  supplier text not null default '' check (char_length(supplier) <= 120),
  quantity numeric(12, 2) not null default 0 check (quantity between 0 and 100000000),
  unit text not null default 'kg' check (unit in ('kg', 'liter', 'gram', 'ml', 'karung', 'pcs')),
  allowed boolean not null default true, -- sesuai standar organik (SNI 6729)
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Panen per lot ─────────────
create table if not exists public.og_lots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code text not null check (char_length(btrim(code)) between 1 and 40),
  land_id uuid references public.og_lands (id) on delete set null,
  crop text not null check (char_length(btrim(crop)) between 1 and 80),
  date date not null,
  kg numeric(12, 2) not null check (kg > 0 and kg <= 100000000),
  grade text not null default '' check (char_length(grade) <= 40),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (owner_id, code)
);

-- ───────────── Penjualan / penyaluran per lot ─────────────
create table if not exists public.og_sales (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lot_id uuid not null references public.og_lots (id) on delete restrict, -- lot yang sudah terjual tidak bisa dihapus
  date date not null,
  buyer text not null default '' check (char_length(buyer) <= 120),
  channel text not null default 'langsung' check (channel in ('toko', 'pasar', 'langsung', 'online', 'lainnya')),
  kg numeric(12, 2) not null check (kg > 0 and kg <= 100000000),
  amount bigint not null default 0 check (amount between 0 and 100000000000),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists og_lands_owner_idx on public.og_lands (owner_id, name);
create index if not exists og_certs_owner_idx on public.og_certs (owner_id, expires);
create index if not exists og_inputs_owner_idx on public.og_inputs (owner_id, date desc);
create index if not exists og_inputs_land_idx on public.og_inputs (land_id);
create index if not exists og_lots_owner_idx on public.og_lots (owner_id, date desc);
create index if not exists og_lots_land_idx on public.og_lots (land_id);
create index if not exists og_sales_owner_idx on public.og_sales (owner_id, date desc);
create index if not exists og_sales_lot_idx on public.og_sales (lot_id);

-- ───────────── Keamanan baris: hanya pemilik, dan rujukan harus milik sendiri ─────────────
alter table public.og_lands enable row level security;
alter table public.og_certs enable row level security;
alter table public.og_inputs enable row level security;
alter table public.og_lots enable row level security;
alter table public.og_sales enable row level security;

drop policy if exists "pemilik lahan organik" on public.og_lands;
create policy "pemilik lahan organik" on public.og_lands for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik sertifikat organik" on public.og_certs;
create policy "pemilik sertifikat organik" on public.og_certs for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik input organik" on public.og_inputs;
create policy "pemilik input organik" on public.og_inputs for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (land_id is null or exists (select 1 from public.og_lands l where l.id = land_id and l.owner_id = auth.uid())));
drop policy if exists "pemilik lot organik" on public.og_lots;
create policy "pemilik lot organik" on public.og_lots for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (land_id is null or exists (select 1 from public.og_lands l where l.id = land_id and l.owner_id = auth.uid())));
drop policy if exists "pemilik penjualan organik" on public.og_sales;
create policy "pemilik penjualan organik" on public.og_sales for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.og_lots x where x.id = lot_id and x.owner_id = auth.uid()));

revoke all on public.og_lands, public.og_certs, public.og_inputs, public.og_lots, public.og_sales from anon;
grant select, insert, update, delete on public.og_lands, public.og_certs, public.og_inputs, public.og_lots, public.og_sales to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.og_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'og_lands' then 2000 when 'og_certs' then 500 else 100000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

-- ───────────── Tanggal wajar: sejak 2000, paling jauh besok ─────────────
create or replace function public.og_date_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.date < date '2000-01-01' or new.date > current_date + 1 then raise exception 'Tanggal tidak valid' using hint = 'kopDate'; end if;
  return new;
end $$;

-- ───────────── Penjualan tidak boleh melebihi berat lot, dan tidak sebelum tanggal panen ─────────────
create or replace function public.og_sale_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  lot public.og_lots;
  sold numeric;
begin
  select * into lot from public.og_lots where id = new.lot_id for update;
  if not found then return new; end if; -- rujukan dicek oleh foreign key dan RLS
  if new.date < lot.date then raise exception 'Tanggal jual sebelum panen' using hint = 'ogSaleDate'; end if;
  select coalesce(sum(kg), 0) into sold from public.og_sales where lot_id = new.lot_id and id <> new.id;
  if sold + new.kg > lot.kg then raise exception 'Melebihi sisa lot' using hint = 'ogOversell'; end if;
  return new;
end $$;

-- Berat lot tidak boleh diturunkan di bawah yang sudah terjual.
create or replace function public.og_lot_guard()
returns trigger language plpgsql set search_path = public as $$
declare sold numeric;
begin
  select coalesce(sum(kg), 0) into sold from public.og_sales where lot_id = new.id;
  if new.kg < sold then raise exception 'Berat lot di bawah yang terjual' using hint = 'ogOversell'; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['og_lands', 'og_certs', 'og_inputs', 'og_lots', 'og_sales'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_limit', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.og_limit_guard()', t || '_limit', t);
  end loop;
  foreach t in array array['og_inputs', 'og_lots', 'og_sales'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_date', t);
    execute format('create trigger %I before insert or update of date on public.%I for each row execute function public.og_date_guard()', t || '_date', t);
  end loop;
end $$;

drop trigger if exists og_sales_check on public.og_sales;
create trigger og_sales_check before insert or update of lot_id, kg, date on public.og_sales for each row execute function public.og_sale_guard();
drop trigger if exists og_lots_check on public.og_lots;
create trigger og_lots_check before update of kg on public.og_lots for each row execute function public.og_lot_guard();

notify pgrst, 'reload schema';
