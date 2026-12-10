-- Benih tahap 15: Buku toko hijau (modul dashboard untuk toko zero waste, toko curah/isi ulang, dan produk lokal ramah lingkungan).
-- Setiap member bisa mengelola bukunya sendiri: produk dan stok, pemasok, stok masuk, penjualan,
-- isi ulang (kemasan plastik yang dihemat), dan laporan bulanan.
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih.
--
-- Jalankan SETELAH semua file sebelumnya (termasuk tahap14): Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Pemasok ─────────────
create table if not exists public.shop_suppliers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  city text not null default '' check (char_length(city) <= 80),
  phone text not null default '' check (char_length(phone) <= 30),
  local boolean not null default true, -- pemasok lokal (satu kabupaten/kota atau provinsi)
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Produk dan stok ─────────────
create table if not exists public.shop_products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  unit text not null default 'pcs' check (unit in ('pcs', 'kg', 'gram', 'liter', 'ml')),
  price int not null default 0 check (price between 0 and 100000000),   -- harga jual per satuan, rupiah
  refill boolean not null default false,  -- dijual curah / isi ulang (pembeli bisa bawa wadah sendiri)
  local boolean not null default false,   -- produk lokal
  supplier_id uuid references public.shop_suppliers (id) on delete set null,
  stock numeric(12, 2) not null default 0, -- hanya diubah lewat fungsi stok masuk dan penjualan
  min_stock numeric(12, 2) not null default 0 check (min_stock between 0 and 1000000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Stok masuk ─────────────
create table if not exists public.shop_restocks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null references public.shop_products (id) on delete restrict,
  product_name text not null,
  unit text not null,
  supplier_name text not null default '',
  date date not null default current_date,
  quantity numeric(12, 2) not null check (quantity > 0 and quantity <= 1000000),
  cost int not null default 0 check (cost between 0 and 2000000000), -- total harga beli, rupiah
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Penjualan (satu nota, bisa beberapa produk) ─────────────
create table if not exists public.shop_sales (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null default current_date,
  method text not null default 'tunai' check (method in ('tunai', 'qris', 'transfer', 'lainnya')),
  note text not null default '' check (char_length(note) <= 300),
  total int not null default 0 check (total >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.shop_sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.shop_sales (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null references public.shop_products (id) on delete restrict,
  -- Disalin saat penjualan dicatat, agar laporan lama tidak berubah bila produk diubah.
  product_name text not null,
  unit text not null,
  local boolean not null default false,
  quantity numeric(12, 2) not null check (quantity > 0 and quantity <= 1000000),
  price int not null check (price >= 0),
  amount int not null check (amount >= 0),
  own_container boolean not null default false -- pembeli membawa wadah sendiri (satu kemasan sekali pakai dihemat)
);

create index if not exists shop_suppliers_owner_idx on public.shop_suppliers (owner_id, name);
create index if not exists shop_products_owner_idx on public.shop_products (owner_id, name);
create index if not exists shop_products_supplier_idx on public.shop_products (supplier_id);
create index if not exists shop_restocks_owner_idx on public.shop_restocks (owner_id, date desc);
create index if not exists shop_restocks_product_idx on public.shop_restocks (product_id);
create index if not exists shop_sales_owner_idx on public.shop_sales (owner_id, date desc);
create index if not exists shop_items_sale_idx on public.shop_sale_items (sale_id);
create index if not exists shop_items_owner_idx on public.shop_sale_items (owner_id);
create index if not exists shop_items_product_idx on public.shop_sale_items (product_id);

-- ───────────── Keamanan baris: hanya pemilik ─────────────
alter table public.shop_suppliers enable row level security;
alter table public.shop_products enable row level security;
alter table public.shop_restocks enable row level security;
alter table public.shop_sales enable row level security;
alter table public.shop_sale_items enable row level security;

drop policy if exists "pemilik pemasok" on public.shop_suppliers;
create policy "pemilik pemasok" on public.shop_suppliers for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Pemasok produk harus milik sendiri (foreign key tidak memeriksa RLS).
drop policy if exists "pemilik produk" on public.shop_products;
create policy "pemilik produk" on public.shop_products for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (supplier_id is null or exists (select 1 from public.shop_suppliers s where s.id = supplier_id and s.owner_id = auth.uid())));

drop policy if exists "pemilik stok masuk" on public.shop_restocks;
create policy "pemilik stok masuk" on public.shop_restocks for select to authenticated using (owner_id = auth.uid());
drop policy if exists "pemilik penjualan" on public.shop_sales;
create policy "pemilik penjualan" on public.shop_sales for select to authenticated using (owner_id = auth.uid());
drop policy if exists "pemilik rincian penjualan" on public.shop_sale_items;
create policy "pemilik rincian penjualan" on public.shop_sale_items for select to authenticated using (owner_id = auth.uid());

-- Produk dan pemasok diubah langsung dari aplikasi, kecuali kolom stok. Stok masuk dan penjualan
-- hanya lewat fungsi di bawah, agar stok dan total selalu konsisten.
revoke all on public.shop_suppliers, public.shop_products, public.shop_restocks, public.shop_sales, public.shop_sale_items from anon;
revoke insert, update, delete on public.shop_products, public.shop_restocks, public.shop_sales, public.shop_sale_items from authenticated;
grant select, insert, update, delete on public.shop_suppliers to authenticated;
grant select, delete on public.shop_products to authenticated;
grant insert (owner_id, name, unit, price, refill, local, supplier_id, min_stock, active) on public.shop_products to authenticated;
grant update (name, unit, price, refill, local, supplier_id, min_stock, active) on public.shop_products to authenticated;
grant select on public.shop_restocks, public.shop_sales, public.shop_sale_items to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.shop_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
begin
  if tg_table_name = 'shop_products' then
    select count(*) into n from public.shop_products where owner_id = new.owner_id;
    if n >= 2000 then raise exception 'Paling banyak 2.000 produk' using hint = 'shopLimit'; end if;
  else
    select count(*) into n from public.shop_suppliers where owner_id = new.owner_id;
    if n >= 500 then raise exception 'Paling banyak 500 pemasok' using hint = 'shopLimit'; end if;
  end if;
  return new;
end $$;

drop trigger if exists shop_products_limit on public.shop_products;
create trigger shop_products_limit before insert on public.shop_products for each row execute function public.shop_limit_guard();
drop trigger if exists shop_suppliers_limit on public.shop_suppliers;
create trigger shop_suppliers_limit before insert on public.shop_suppliers for each row execute function public.shop_limit_guard();

-- ───────────── Catat stok masuk ─────────────
create or replace function public.shop_record_restock(p_product uuid, p_date date, p_qty numeric, p_cost int, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  p public.shop_products%rowtype;
  sup text := '';
  q numeric := round(p_qty, 2);
  rid uuid;
begin
  if me is null then raise exception 'Harus login' using hint = 'auth'; end if;
  select * into p from public.shop_products where id = p_product and owner_id = me for update;
  if not found then raise exception 'Produk tidak ditemukan' using hint = 'notFound'; end if;
  if p_date is null or p_date > current_date + 1 or p_date < current_date - 366 then raise exception 'Tanggal tidak valid' using hint = 'shopDate'; end if;
  if q is null or q <= 0 or q > 1000000 then raise exception 'Jumlah tidak valid' using hint = 'shopAmount'; end if;
  if coalesce(p_cost, 0) < 0 then raise exception 'Jumlah tidak valid' using hint = 'shopAmount'; end if;
  if p.supplier_id is not null then select name into sup from public.shop_suppliers where id = p.supplier_id; end if;
  insert into public.shop_restocks (owner_id, product_id, product_name, unit, supplier_name, date, quantity, cost, note)
    values (me, p.id, p.name, p.unit, coalesce(sup, ''), p_date, q, coalesce(p_cost, 0), left(coalesce(btrim(p_note), ''), 300))
    returning id into rid;
  update public.shop_products set stock = stock + q where id = p.id;
  return rid;
end $$;

-- ───────────── Catat penjualan ─────────────
-- p_items: [{"product": "<uuid>", "qty": 1.5, "own": true}, ...]. Harga diambil dari produk saat ini.
-- Stok boleh menjadi minus (toko kecil sering lupa mencatat stok masuk); aplikasi menandai stok minus.
create or replace function public.shop_record_sale(p_date date, p_method text, p_note text, p_items jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  sid uuid;
  it jsonb;
  p public.shop_products%rowtype;
  q numeric;
  amt bigint;
  tot bigint := 0;
begin
  if me is null then raise exception 'Harus login' using hint = 'auth'; end if;
  if p_date is null or p_date > current_date + 1 or p_date < current_date - 366 then raise exception 'Tanggal tidak valid' using hint = 'shopDate'; end if;
  if coalesce(p_method, '') not in ('tunai', 'qris', 'transfer', 'lainnya') then raise exception 'Cara bayar tidak valid' using hint = 'shopAmount'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Isi 1 sampai 50 baris produk' using hint = 'shopItems';
  end if;

  insert into public.shop_sales (owner_id, date, method, note) values (me, p_date, p_method, left(coalesce(btrim(p_note), ''), 300)) returning id into sid;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into p from public.shop_products where id = (it->>'product')::uuid and owner_id = me for update;
    if not found then raise exception 'Produk tidak ditemukan' using hint = 'notFound'; end if;
    q := round((it->>'qty')::numeric, 2);
    if q is null or q <= 0 or q > 1000000 then raise exception 'Jumlah tidak valid' using hint = 'shopAmount'; end if;
    amt := round(q * p.price);
    insert into public.shop_sale_items (sale_id, owner_id, product_id, product_name, unit, local, quantity, price, amount, own_container)
      values (sid, me, p.id, p.name, p.unit, p.local, q, p.price, amt, coalesce((it->>'own')::boolean, false) and p.refill);
    update public.shop_products set stock = stock - q where id = p.id;
    tot := tot + amt;
  end loop;
  if tot > 2000000000 then raise exception 'Jumlah tidak valid' using hint = 'shopAmount'; end if;
  update public.shop_sales set total = tot where id = sid;
  return sid;
end $$;

-- ───────────── Batalkan penjualan atau stok masuk yang salah catat (stok dikembalikan) ─────────────
create or replace function public.shop_delete_entry(p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r record;
begin
  if me is null then raise exception 'Harus login' using hint = 'auth'; end if;
  if p_kind = 'sale' then
    perform 1 from public.shop_sales where id = p_id and owner_id = me for update;
    if not found then raise exception 'Transaksi tidak ditemukan' using hint = 'notFound'; end if;
    for r in select product_id, sum(quantity) as q from public.shop_sale_items where sale_id = p_id group by product_id loop
      update public.shop_products set stock = stock + r.q where id = r.product_id;
    end loop;
    delete from public.shop_sales where id = p_id;
  elsif p_kind = 'restock' then
    select product_id, quantity into r from public.shop_restocks where id = p_id and owner_id = me for update;
    if not found then raise exception 'Transaksi tidak ditemukan' using hint = 'notFound'; end if;
    update public.shop_products set stock = stock - r.quantity where id = r.product_id;
    delete from public.shop_restocks where id = p_id;
  else
    raise exception 'Jenis transaksi tidak dikenal' using hint = 'notFound';
  end if;
end $$;

revoke execute on function public.shop_record_restock(uuid, date, numeric, int, text) from public, anon;
revoke execute on function public.shop_record_sale(date, text, text, jsonb) from public, anon;
revoke execute on function public.shop_delete_entry(text, uuid) from public, anon;
grant execute on function public.shop_record_restock(uuid, date, numeric, int, text) to authenticated;
grant execute on function public.shop_record_sale(date, text, text, jsonb) to authenticated;
grant execute on function public.shop_delete_entry(text, uuid) to authenticated;

notify pgrst, 'reload schema';
