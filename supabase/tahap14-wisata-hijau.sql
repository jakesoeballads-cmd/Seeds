-- Benih tahap 14: Buku wisata hijau (modul dashboard untuk desa wisata, ekowisata, homestay, dan pemandu).
-- Setiap member bisa mengelola bukunya sendiri: paket wisata dan harga, mitra warga lokal,
-- pemesanan tamu dengan kuota per tanggal, bagian pendapatan untuk warga, dan dampak lingkungan.
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih:
-- pembayaran tamu dan bagian warga hanya catatan dari kas pengelola itu sendiri.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Paket wisata ─────────────
create table if not exists public.eco_packages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  duration text not null default '' check (char_length(duration) <= 40),     -- misalnya "1 hari", "2 hari 1 malam"
  price int not null default 0 check (price between 0 and 100000000),         -- harga per orang, rupiah
  capacity int not null default 0 check (capacity between 0 and 10000),       -- kuota tamu per hari, 0 = tanpa batas
  green_activity text not null default '' check (char_length(green_activity) <= 200), -- misalnya "tanam 1 mangrove per tamu"
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Mitra warga lokal (pemandu, homestay, warung, pengrajin, ...) ─────────────
create table if not exists public.eco_partners (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  role text not null default 'lainnya' check (role in ('pemandu', 'homestay', 'kuliner', 'kerajinan', 'transportasi', 'lainnya')),
  phone text not null default '' check (char_length(phone) <= 30),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Pemesanan (satu rombongan tamu, satu paket, satu tanggal kunjungan) ─────────────
create table if not exists public.eco_bookings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  package_id uuid not null references public.eco_packages (id) on delete restrict,
  -- Nama paket dan harga disalin saat dicatat, agar laporan lama tidak berubah bila paket diubah.
  package_name text not null,
  price int not null check (price >= 0),
  visit_date date not null,
  guest_name text not null check (char_length(btrim(guest_name)) between 1 and 120),
  guest_phone text not null default '' check (char_length(guest_phone) <= 30),
  origin text not null default '' check (char_length(origin) <= 120),          -- asal tamu (kota/negara)
  guests int not null check (guests between 1 and 10000),
  total int not null check (total between 0 and 2000000000),
  status text not null default 'dipesan' check (status in ('dipesan', 'datang', 'batal')),
  paid boolean not null default false,
  note text not null default '' check (char_length(note) <= 300),
  -- Dampak lingkungan kunjungan ini
  trees int not null default 0 check (trees between 0 and 1000000),            -- pohon atau mangrove ditanam
  waste_kg numeric(10, 2) not null default 0 check (waste_kg between 0 and 1000000), -- sampah dibawa pulang atau dipilah
  conservation int not null default 0 check (conservation between 0 and 2000000000), -- dana konservasi, rupiah
  created_at timestamptz not null default now()
);

-- ───────────── Bagian pendapatan untuk mitra warga per pemesanan ─────────────
create table if not exists public.eco_booking_shares (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.eco_bookings (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  partner_id uuid not null references public.eco_partners (id) on delete restrict,
  partner_name text not null,
  partner_role text not null,
  amount int not null check (amount between 1 and 2000000000)
);

create index if not exists eco_packages_owner_idx on public.eco_packages (owner_id, name);
create index if not exists eco_partners_owner_idx on public.eco_partners (owner_id, name);
create index if not exists eco_bookings_owner_idx on public.eco_bookings (owner_id, visit_date);
create index if not exists eco_bookings_package_idx on public.eco_bookings (package_id, visit_date);
create index if not exists eco_shares_booking_idx on public.eco_booking_shares (booking_id);
create index if not exists eco_shares_owner_idx on public.eco_booking_shares (owner_id);
create index if not exists eco_shares_partner_idx on public.eco_booking_shares (partner_id);

-- ───────────── Keamanan baris: hanya pemilik ─────────────
alter table public.eco_packages enable row level security;
alter table public.eco_partners enable row level security;
alter table public.eco_bookings enable row level security;
alter table public.eco_booking_shares enable row level security;

drop policy if exists "pemilik paket wisata" on public.eco_packages;
create policy "pemilik paket wisata" on public.eco_packages for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "pemilik mitra wisata" on public.eco_partners;
create policy "pemilik mitra wisata" on public.eco_partners for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Pemesanan dan bagian mitra hanya dibaca langsung; menulis lewat fungsi di bawah.
drop policy if exists "pemilik pemesanan wisata" on public.eco_bookings;
create policy "pemilik pemesanan wisata" on public.eco_bookings for select to authenticated
  using (owner_id = auth.uid());

drop policy if exists "pemilik bagian mitra" on public.eco_booking_shares;
create policy "pemilik bagian mitra" on public.eco_booking_shares for select to authenticated
  using (owner_id = auth.uid());

revoke all on public.eco_packages, public.eco_partners, public.eco_bookings, public.eco_booking_shares from anon;
revoke insert, update, delete on public.eco_bookings, public.eco_booking_shares from authenticated;
grant select, insert, update, delete on public.eco_packages, public.eco_partners to authenticated;
grant select on public.eco_bookings, public.eco_booking_shares to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.eco_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
begin
  if tg_table_name = 'eco_packages' then
    select count(*) into n from public.eco_packages where owner_id = new.owner_id;
    if n >= 100 then raise exception 'Paling banyak 100 paket' using hint = 'ecoLimit'; end if;
  else
    select count(*) into n from public.eco_partners where owner_id = new.owner_id;
    if n >= 1000 then raise exception 'Paling banyak 1.000 mitra' using hint = 'ecoLimit'; end if;
  end if;
  return new;
end $$;

drop trigger if exists eco_packages_limit on public.eco_packages;
create trigger eco_packages_limit before insert on public.eco_packages for each row execute function public.eco_limit_guard();
drop trigger if exists eco_partners_limit on public.eco_partners;
create trigger eco_partners_limit before insert on public.eco_partners for each row execute function public.eco_limit_guard();

-- ───────────── Cek kuota paket pada satu tanggal ─────────────
-- Dipanggil di dalam fungsi lain setelah baris paket dikunci (for update), jadi dua pemesanan
-- bersamaan tidak bisa sama-sama lolos.
create or replace function public.eco_check_quota(p_package uuid, p_date date, p_guests int, p_except uuid)
returns void language plpgsql set search_path = public as $$
declare
  cap int;
  used bigint;
begin
  select capacity into cap from public.eco_packages where id = p_package;
  if coalesce(cap, 0) = 0 then return; end if;
  select coalesce(sum(guests), 0) into used from public.eco_bookings
    where package_id = p_package and visit_date = p_date and status <> 'batal' and id is distinct from p_except;
  if used + p_guests > cap then
    raise exception 'Kuota tanggal ini tinggal % orang', greatest(cap - used, 0) using hint = 'ecoFull';
  end if;
end $$;
revoke execute on function public.eco_check_quota(uuid, date, int, uuid) from public, anon, authenticated;

-- ───────────── Simpan pemesanan (baru bila p_id null, selain itu ubah) ─────────────
-- p_total null = jumlah tamu × harga paket. p_shares: [{"partner": "<uuid mitra>", "amount": 150000}, ...].
-- security definer agar bisa menulis (pengguna tidak punya hak insert langsung); kepemilikan diperiksa sendiri.
create or replace function public.eco_save_booking(
  p_id uuid, p_package uuid, p_date date, p_guest text, p_phone text, p_origin text, p_guests int,
  p_total int, p_status text, p_paid boolean, p_note text,
  p_trees int, p_waste numeric, p_conservation int, p_shares jsonb
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  pk public.eco_packages%rowtype;
  prev public.eco_bookings%rowtype;
  bid uuid;
  unit_price int;
  tot bigint;
  it jsonb;
  pt public.eco_partners%rowtype;
  amt bigint;
  share_sum bigint := 0;
begin
  if me is null then raise exception 'Harus login' using hint = 'auth'; end if;
  select * into pk from public.eco_packages where id = p_package and owner_id = me for update;
  if not found then raise exception 'Paket tidak ditemukan' using hint = 'notFound'; end if;
  if p_id is not null then
    select * into prev from public.eco_bookings where id = p_id and owner_id = me for update;
    if not found then raise exception 'Pemesanan tidak ditemukan' using hint = 'notFound'; end if;
  end if;
  if p_date is null or p_date < current_date - 366 or p_date > current_date + 730 then
    raise exception 'Tanggal tidak valid' using hint = 'ecoDate';
  end if;
  if coalesce(btrim(p_guest), '') = '' then raise exception 'Nama tamu wajib diisi' using hint = 'ecoGuest'; end if;
  if p_guests is null or p_guests < 1 or p_guests > 10000 then raise exception 'Jumlah tamu tidak valid' using hint = 'ecoAmount'; end if;
  if coalesce(p_status, '') not in ('dipesan', 'datang', 'batal') then raise exception 'Status tidak valid' using hint = 'ecoAmount'; end if;
  if coalesce(p_trees, 0) < 0 or coalesce(p_waste, 0) < 0 or coalesce(p_conservation, 0) < 0 then
    raise exception 'Jumlah tidak valid' using hint = 'ecoAmount';
  end if;

  -- Harga lama dipertahankan bila paketnya tidak diganti.
  unit_price := case when p_id is not null and prev.package_id = pk.id then prev.price else pk.price end;
  tot := coalesce(p_total::bigint, p_guests::bigint * unit_price);
  if tot < 0 or tot > 2000000000 then raise exception 'Jumlah tidak valid' using hint = 'ecoAmount'; end if;

  if p_status <> 'batal' then perform public.eco_check_quota(pk.id, p_date, p_guests, p_id); end if;

  if p_id is null then
    insert into public.eco_bookings (owner_id, package_id, package_name, price, visit_date, guest_name, guest_phone, origin, guests, total, status, paid, note, trees, waste_kg, conservation)
      values (me, pk.id, pk.name, unit_price, p_date, left(btrim(p_guest), 120), left(coalesce(btrim(p_phone), ''), 30), left(coalesce(btrim(p_origin), ''), 120),
              p_guests, tot, p_status, coalesce(p_paid, false), left(coalesce(btrim(p_note), ''), 300),
              coalesce(p_trees, 0), round(coalesce(p_waste, 0), 2), coalesce(p_conservation, 0))
      returning id into bid;
  else
    bid := p_id;
    update public.eco_bookings set
      package_id = pk.id, package_name = pk.name, price = unit_price, visit_date = p_date,
      guest_name = left(btrim(p_guest), 120), guest_phone = left(coalesce(btrim(p_phone), ''), 30), origin = left(coalesce(btrim(p_origin), ''), 120),
      guests = p_guests, total = tot, status = p_status, paid = coalesce(p_paid, false), note = left(coalesce(btrim(p_note), ''), 300),
      trees = coalesce(p_trees, 0), waste_kg = round(coalesce(p_waste, 0), 2), conservation = coalesce(p_conservation, 0)
    where id = bid;
    delete from public.eco_booking_shares where booking_id = bid;
  end if;

  if p_shares is not null and jsonb_typeof(p_shares) = 'array' then
    if jsonb_array_length(p_shares) > 20 then raise exception 'Paling banyak 20 mitra' using hint = 'ecoShares'; end if;
    for it in select * from jsonb_array_elements(p_shares) loop
      select * into pt from public.eco_partners where id = (it->>'partner')::uuid and owner_id = me;
      if not found then raise exception 'Mitra tidak ditemukan' using hint = 'notFound'; end if;
      amt := round((it->>'amount')::numeric);
      if amt is null or amt <= 0 or amt > 2000000000 then raise exception 'Jumlah tidak valid' using hint = 'ecoAmount'; end if;
      share_sum := share_sum + amt;
      insert into public.eco_booking_shares (booking_id, owner_id, partner_id, partner_name, partner_role, amount)
        values (bid, me, pt.id, pt.name, pt.role, amt);
    end loop;
  end if;
  if share_sum > tot then raise exception 'Bagian mitra melebihi total pembayaran' using hint = 'ecoShares'; end if;
  return bid;
end $$;

-- ───────────── Ubah status dan lunas dengan cepat dari daftar ─────────────
create or replace function public.eco_set_booking(p_id uuid, p_status text, p_paid boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  b public.eco_bookings%rowtype;
begin
  if me is null then raise exception 'Harus login' using hint = 'auth'; end if;
  select * into b from public.eco_bookings where id = p_id and owner_id = me;
  if not found then raise exception 'Pemesanan tidak ditemukan' using hint = 'notFound'; end if;
  if coalesce(p_status, '') not in ('dipesan', 'datang', 'batal') then raise exception 'Status tidak valid' using hint = 'ecoAmount'; end if;
  if b.status = 'batal' and p_status <> 'batal' then
    perform 1 from public.eco_packages where id = b.package_id for update;
    perform public.eco_check_quota(b.package_id, b.visit_date, b.guests, b.id);
  end if;
  update public.eco_bookings set status = p_status, paid = coalesce(p_paid, paid) where id = p_id;
end $$;

-- ───────────── Hapus pemesanan yang salah catat ─────────────
create or replace function public.eco_delete_booking(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Harus login' using hint = 'auth'; end if;
  delete from public.eco_bookings where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'Pemesanan tidak ditemukan' using hint = 'notFound'; end if;
end $$;

revoke execute on function public.eco_save_booking(uuid, uuid, date, text, text, text, int, int, text, boolean, text, int, numeric, int, jsonb) from public, anon;
revoke execute on function public.eco_set_booking(uuid, text, boolean) from public, anon;
revoke execute on function public.eco_delete_booking(uuid) from public, anon;
grant execute on function public.eco_save_booking(uuid, uuid, date, text, text, text, int, int, text, boolean, text, int, numeric, int, jsonb) to authenticated;
grant execute on function public.eco_set_booking(uuid, text, boolean) to authenticated;
grant execute on function public.eco_delete_booking(uuid) to authenticated;

notify pgrst, 'reload schema';
