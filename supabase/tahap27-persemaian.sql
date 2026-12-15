-- Benih tahap 27: Buku persemaian (modul dashboard untuk persemaian dan pembibitan pohon).
-- Setiap member bisa mengelola bukunya sendiri: jenis bibit (harga, umur siap tanam), batch semai
-- (jumlah disemai, berapa yang hidup saat dicek, kapan siap salur), dan bibit keluar: dijual, didonasikan,
-- ditanam sendiri, atau mati. Stok per batch dijaga di database agar tidak minus.
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Jenis bibit ─────────────
create table if not exists public.ps_species (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  latin text not null default '' check (char_length(latin) <= 120),
  kind text not null default 'kayu' check (kind in ('kayu', 'buah', 'mpts', 'mangrove', 'bambu', 'hias', 'lainnya')),
  price int not null default 0 check (price between 0 and 100000000), -- rupiah per bibit, 0 = tidak dijual
  days_ready int not null default 90 check (days_ready between 1 and 2000), -- umur siap tanam (hari sejak semai)
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Batch semai ─────────────
create table if not exists public.ps_batches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  species_id uuid not null references public.ps_species (id) on delete restrict,
  code text not null check (char_length(btrim(code)) between 1 and 40),
  sown date not null,
  method text not null default 'biji' check (method in ('biji', 'stek', 'cangkok', 'sambung', 'cabutan', 'lainnya')),
  sown_qty int not null check (sown_qty between 1 and 10000000), -- benih/stek/cabutan yang disemai
  alive int check (alive between 0 and 10000000), -- yang hidup/berkecambah saat dicek; null = belum dicek
  checked_on date,
  ready_on date, -- tanggal ditandai siap salur
  place text not null default '' check (char_length(place) <= 80), -- bedeng atau blok
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (owner_id, code),
  check (alive is null or alive <= sown_qty),
  check ((alive is null) = (checked_on is null))
);

-- ───────────── Bibit keluar: dijual, didonasikan, ditanam sendiri, atau mati ─────────────
create table if not exists public.ps_moves (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  batch_id uuid not null references public.ps_batches (id) on delete restrict,
  date date not null,
  kind text not null check (kind in ('jual', 'donasi', 'tanam', 'mati')),
  qty int not null check (qty between 1 and 10000000),
  price int not null default 0 check (price between 0 and 100000000), -- rupiah per bibit, hanya untuk jual
  party text not null default '' check (char_length(party) <= 120), -- pembeli atau penerima
  place text not null default '' check (char_length(place) <= 160), -- lokasi tanam
  cause text not null default '' check (cause in ('', 'kering', 'hama', 'penyakit', 'cuaca', 'lainnya')),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check (kind = 'jual' or price = 0),
  check (kind = 'mati' or cause = '')
);

create index if not exists ps_species_owner_idx on public.ps_species (owner_id, name);
create index if not exists ps_batches_owner_idx on public.ps_batches (owner_id, sown desc);
create index if not exists ps_batches_species_idx on public.ps_batches (species_id);
create index if not exists ps_moves_owner_idx on public.ps_moves (owner_id, date desc);
create index if not exists ps_moves_batch_idx on public.ps_moves (batch_id);

-- ───────────── Keamanan baris: hanya pemilik, dan rujukan harus milik sendiri ─────────────
alter table public.ps_species enable row level security;
alter table public.ps_batches enable row level security;
alter table public.ps_moves enable row level security;

drop policy if exists "pemilik jenis bibit" on public.ps_species;
create policy "pemilik jenis bibit" on public.ps_species for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik batch semai" on public.ps_batches;
create policy "pemilik batch semai" on public.ps_batches for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.ps_species s where s.id = species_id and s.owner_id = auth.uid()));
drop policy if exists "pemilik bibit keluar" on public.ps_moves;
create policy "pemilik bibit keluar" on public.ps_moves for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.ps_batches b where b.id = batch_id and b.owner_id = auth.uid()));

revoke all on public.ps_species, public.ps_batches, public.ps_moves from anon;
grant select, insert, update, delete on public.ps_species, public.ps_batches, public.ps_moves to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.ps_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'ps_species' then 2000 when 'ps_batches' then 50000 else 200000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

-- ───────────── Tanggal wajar: sejak 2000, paling jauh besok; cek, siap, dan keluar tidak sebelum semai ─────────────
create or replace function public.ps_batch_date_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.sown < date '2000-01-01' or new.sown > current_date + 1
     or (new.checked_on is not null and (new.checked_on < new.sown or new.checked_on > current_date + 1))
     or (new.ready_on is not null and (new.ready_on < new.sown or new.ready_on > current_date + 1)) then
    raise exception 'Tanggal tidak valid' using hint = 'kopDate';
  end if;
  if exists (select 1 from public.ps_moves m where m.batch_id = new.id and m.date < new.sown) then
    raise exception 'Tanggal sebelum semai' using hint = 'psBeforeSown';
  end if;
  return new;
end $$;

create or replace function public.ps_move_date_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.date < date '2000-01-01' or new.date > current_date + 1 then raise exception 'Tanggal tidak valid' using hint = 'kopDate'; end if;
  if exists (select 1 from public.ps_batches b where b.id = new.batch_id and new.date < b.sown) then
    raise exception 'Tanggal sebelum semai' using hint = 'psBeforeSown';
  end if;
  return new;
end $$;

drop function if exists public.ps_date_guard() cascade;

-- ───────────── Stok per batch (hidup − keluar) tidak boleh minus ─────────────
create or replace function public.ps_stock(p_batch uuid)
returns bigint language sql stable set search_path = public as $$
  select coalesce((select coalesce(alive, sown_qty) from public.ps_batches where id = p_batch), 0)
       - coalesce((select sum(qty) from public.ps_moves where batch_id = p_batch), 0)
$$;

-- Dicek sesudah baris ditulis, dengan kunci per batch agar dua catatan bersamaan tidak lolos.
create or replace function public.ps_stock_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  b uuid;
begin
  if tg_table_name = 'ps_batches' then
    b := new.id;
    perform pg_advisory_xact_lock(hashtext('ps_stock:' || b::text));
    if public.ps_stock(b) < 0 then raise exception 'Stok batch tidak cukup' using hint = 'psStock'; end if;
    return null;
  end if;
  foreach b in array array[case when tg_op <> 'INSERT' then old.batch_id end, case when tg_op <> 'DELETE' then new.batch_id end] loop
    continue when b is null;
    perform pg_advisory_xact_lock(hashtext('ps_stock:' || b::text));
    if public.ps_stock(b) < 0 then raise exception 'Stok batch tidak cukup' using hint = 'psStock'; end if;
  end loop;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['ps_species', 'ps_batches', 'ps_moves'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_limit', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.ps_limit_guard()', t || '_limit', t);
  end loop;
  drop trigger if exists ps_batches_date on public.ps_batches;
  create trigger ps_batches_date before insert or update of sown, checked_on, ready_on on public.ps_batches for each row execute function public.ps_batch_date_guard();
  drop trigger if exists ps_moves_date on public.ps_moves;
  create trigger ps_moves_date before insert or update of date, batch_id on public.ps_moves for each row execute function public.ps_move_date_guard();
  drop trigger if exists ps_batches_stock on public.ps_batches;
  create trigger ps_batches_stock after update of sown_qty, alive on public.ps_batches for each row execute function public.ps_stock_guard();
  drop trigger if exists ps_moves_stock on public.ps_moves;
  create trigger ps_moves_stock after insert or update or delete on public.ps_moves for each row execute function public.ps_stock_guard();
end $$;

notify pgrst, 'reload schema';
