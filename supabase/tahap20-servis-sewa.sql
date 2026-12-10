-- Benih tahap 20: Buku thrift, servis & sewa (modul dashboard untuk thrift shop, repair café, bengkel servis, dan sewa barang).
-- Setiap member bisa mengelola bukunya sendiri: order servis/perbaikan, barang sewaan dan peminjamannya, serta barang
-- thrift (preloved) dari donasi, beli, atau titipan. Semua data hanya bisa dibaca dan diubah oleh pemiliknya.
-- Tidak ada uang yang lewat Benih: ini hanya buku catatan usaha itu sendiri.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Servis dan perbaikan ─────────────
create table if not exists public.srv_repairs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  received date not null,
  customer text not null check (char_length(btrim(customer)) between 1 and 120),
  phone text not null default '' check (char_length(phone) <= 30),
  item text not null check (char_length(btrim(item)) between 1 and 160),
  category text not null default 'lainnya' check (category in ('elektronik', 'pakaian', 'sepatu_tas', 'sepeda', 'perabot', 'gawai', 'lainnya')),
  problem text not null default '' check (char_length(problem) <= 500),
  status text not null default 'diterima' check (status in ('diterima', 'dikerjakan', 'selesai', 'diambil', 'batal')),
  estimate int not null default 0 check (estimate between 0 and 2000000000),
  price int not null default 0 check (price between 0 and 2000000000), -- 0 boleh untuk repair café gratis
  paid boolean not null default false,
  done_date date,
  picked_date date,
  warranty_days int not null default 0 check (warranty_days between 0 and 3650),
  weight_kg numeric(8, 2) not null default 0 check (weight_kg between 0 and 100000), -- berat barang yang terselamatkan dari sampah
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  check (done_date is null or done_date >= received),
  check (picked_date is null or picked_date >= received)
);

-- ───────────── Sewa barang ─────────────
create table if not exists public.srv_rent_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  quantity int not null default 1 check (quantity between 0 and 100000),
  daily_rate int not null default 0 check (daily_rate between 0 and 2000000000),
  deposit int not null default 0 check (deposit between 0 and 2000000000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

create table if not exists public.srv_rentals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.srv_rent_items (id) on delete restrict,
  customer text not null check (char_length(btrim(customer)) between 1 and 120),
  phone text not null default '' check (char_length(phone) <= 30),
  quantity int not null default 1 check (quantity between 1 and 100000),
  start_date date not null,
  due_date date not null,
  returned_date date,
  total int not null default 0 check (total between 0 and 2000000000),
  deposit int not null default 0 check (deposit between 0 and 2000000000),
  deposit_back boolean not null default false,
  paid boolean not null default false,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check (due_date >= start_date and due_date - start_date <= 366),
  check (returned_date is null or returned_date >= start_date)
);

-- ───────────── Thrift (barang preloved) ─────────────
create table if not exists public.srv_thrift (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date_in date not null,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  category text not null default 'pakaian' check (category in ('pakaian', 'sepatu_tas', 'buku', 'perabot', 'elektronik', 'mainan', 'lainnya')),
  source text not null default 'donasi' check (source in ('donasi', 'beli', 'titip')),
  consignor text not null default '' check (char_length(consignor) <= 120), -- penitip, untuk barang titipan
  cost int not null default 0 check (cost between 0 and 2000000000),        -- harga beli, atau bagian penitip bila titip
  price int not null default 0 check (price between 0 and 2000000000),      -- harga jual yang dipasang
  weight_kg numeric(8, 2) not null default 0 check (weight_kg between 0 and 100000),
  status text not null default 'tersedia' check (status in ('tersedia', 'terjual', 'disalurkan')),
  sold_date date,
  sold_price int check (sold_price between 0 and 2000000000),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check (sold_date is null or sold_date >= date_in),
  check (status <> 'terjual' or (sold_date is not null and sold_price is not null))
);

create index if not exists srv_repairs_owner_idx on public.srv_repairs (owner_id, received desc);
create index if not exists srv_repairs_status_idx on public.srv_repairs (owner_id, status);
create index if not exists srv_rent_items_owner_idx on public.srv_rent_items (owner_id, name);
create index if not exists srv_rentals_owner_idx on public.srv_rentals (owner_id, start_date desc);
create index if not exists srv_rentals_item_idx on public.srv_rentals (item_id);
create index if not exists srv_thrift_owner_idx on public.srv_thrift (owner_id, date_in desc);
create index if not exists srv_thrift_status_idx on public.srv_thrift (owner_id, status, sold_date);

-- ───────────── Keamanan baris: hanya pemilik ─────────────
alter table public.srv_repairs enable row level security;
alter table public.srv_rent_items enable row level security;
alter table public.srv_rentals enable row level security;
alter table public.srv_thrift enable row level security;

drop policy if exists "pemilik servis" on public.srv_repairs;
create policy "pemilik servis" on public.srv_repairs for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik barang sewa" on public.srv_rent_items;
create policy "pemilik barang sewa" on public.srv_rent_items for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik penyewaan" on public.srv_rentals;
create policy "pemilik penyewaan" on public.srv_rentals for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.srv_rent_items i where i.id = item_id and i.owner_id = auth.uid()));
drop policy if exists "pemilik thrift" on public.srv_thrift;
create policy "pemilik thrift" on public.srv_thrift for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

revoke all on public.srv_repairs, public.srv_rent_items, public.srv_rentals, public.srv_thrift from anon;
grant select, insert, update, delete on public.srv_repairs, public.srv_rent_items, public.srv_rentals, public.srv_thrift to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.srv_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'srv_rent_items' then 2000 else 200000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['srv_repairs', 'srv_rent_items', 'srv_rentals', 'srv_thrift'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_limit', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.srv_limit_guard()', t || '_limit', t);
  end loop;
end $$;

-- ───────────── Tanggal wajar: sejak 2000, paling jauh setahun ke depan (sewa bisa dipesan duluan) ─────────────
create or replace function public.srv_date_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  d date;
begin
  d := (to_jsonb(new) ->> (case tg_table_name when 'srv_repairs' then 'received' when 'srv_rentals' then 'start_date' else 'date_in' end))::date;
  if d < date '2000-01-01' or d > current_date + 366 then raise exception 'Tanggal tidak valid' using hint = 'kopDate'; end if;
  return new;
end $$;

drop trigger if exists srv_repairs_date on public.srv_repairs;
create trigger srv_repairs_date before insert or update on public.srv_repairs for each row execute function public.srv_date_guard();
drop trigger if exists srv_rentals_date on public.srv_rentals;
create trigger srv_rentals_date before insert or update on public.srv_rentals for each row execute function public.srv_date_guard();
drop trigger if exists srv_thrift_date on public.srv_thrift;
create trigger srv_thrift_date before insert or update on public.srv_thrift for each row execute function public.srv_date_guard();

-- ───────────── Sewa tidak boleh melebihi jumlah barang pada tanggal yang bertumpuk ─────────────
create or replace function public.srv_rental_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  total int;
  used bigint;
  new_end date := coalesce(new.returned_date, greatest(new.due_date, least(current_date, new.start_date + 366)));
begin
  -- pengembalian saja tidak perlu dicek ulang
  if tg_op = 'UPDATE' and new.item_id = old.item_id and new.quantity <= old.quantity
     and new.start_date >= old.start_date and new.returned_date is not null then
    return new;
  end if;
  select quantity into total from public.srv_rent_items where id = new.item_id for update;
  -- jumlah tertinggi yang sedang disewa pada satu hari di dalam rentang sewa baru
  select coalesce(max(s.used), 0) into used from (
    select d::date as day, sum(r.quantity) as used
    from generate_series(new.start_date, new_end, interval '1 day') d
    join public.srv_rentals r on r.item_id = new.item_id and r.id is distinct from new.id
      and r.start_date <= d::date and coalesce(r.returned_date, greatest(r.due_date, current_date)) >= d::date
    group by d
  ) s;
  if used + new.quantity > coalesce(total, 0) then
    raise exception 'Barang yang tersedia di tanggal itu tinggal %', greatest(coalesce(total, 0) - used, 0) using hint = 'srvStock';
  end if;
  return new;
end $$;

drop trigger if exists srv_rentals_guard on public.srv_rentals;
create trigger srv_rentals_guard before insert or update on public.srv_rentals for each row execute function public.srv_rental_guard();

notify pgrst, 'reload schema';
