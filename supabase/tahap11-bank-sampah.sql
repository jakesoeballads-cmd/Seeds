-- Benih tahap 11: Buku bank sampah (modul dashboard untuk bank sampah, TPS3R, dan pengepul).
-- Setiap member bisa mengelola buku bank sampahnya sendiri: jenis sampah dan harga beli,
-- daftar nasabah, setoran sampah, penarikan tabungan, dan laporan bulanan.
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih:
-- tabungan nasabah hanya catatan dari kas bank sampah itu sendiri.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Jenis sampah dan harga beli ─────────────
create table if not exists public.waste_types (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  unit text not null default 'kg' check (unit in ('kg', 'pcs', 'liter')),
  price int not null default 0 check (price between 0 and 10000000), -- harga beli per satuan, rupiah
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Nasabah ─────────────
create table if not exists public.waste_customers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code text not null check (char_length(btrim(code)) between 1 and 20), -- nomor rekening nasabah
  name text not null check (char_length(btrim(name)) between 1 and 120),
  phone text not null default '' check (char_length(phone) <= 30),
  address text not null default '' check (char_length(address) <= 300),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, code)
);

-- ───────────── Setoran (satu kunjungan nasabah, bisa beberapa jenis sampah) ─────────────
create table if not exists public.waste_deposits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  customer_id uuid not null references public.waste_customers (id) on delete restrict,
  date date not null default current_date,
  note text not null default '' check (char_length(note) <= 300),
  total int not null default 0 check (total >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.waste_deposit_items (
  id uuid primary key default gen_random_uuid(),
  deposit_id uuid not null references public.waste_deposits (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  waste_type_id uuid not null references public.waste_types (id) on delete restrict,
  -- Nama, satuan, dan harga disalin saat setoran dicatat, agar laporan lama tidak berubah bila harga diubah.
  type_name text not null,
  unit text not null,
  quantity numeric(12, 2) not null check (quantity > 0 and quantity <= 100000),
  price int not null check (price >= 0),
  amount int not null check (amount >= 0)
);

-- ───────────── Penarikan tabungan nasabah (uang tunai dari kas bank sampah) ─────────────
create table if not exists public.waste_payouts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  customer_id uuid not null references public.waste_customers (id) on delete restrict,
  date date not null default current_date,
  amount int not null check (amount > 0 and amount <= 1000000000),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists waste_types_owner_idx on public.waste_types (owner_id, name);
create index if not exists waste_customers_owner_idx on public.waste_customers (owner_id, name);
create index if not exists waste_deposits_owner_idx on public.waste_deposits (owner_id, date desc);
create index if not exists waste_deposits_customer_idx on public.waste_deposits (customer_id, date desc);
create index if not exists waste_items_deposit_idx on public.waste_deposit_items (deposit_id);
create index if not exists waste_items_owner_idx on public.waste_deposit_items (owner_id);
create index if not exists waste_payouts_owner_idx on public.waste_payouts (owner_id, date desc);
create index if not exists waste_payouts_customer_idx on public.waste_payouts (customer_id, date desc);

-- ───────────── Saldo tabungan per nasabah ─────────────
-- security_invoker: view membaca dengan hak pemanggil, jadi RLS tabel di bawahnya tetap berlaku.
create or replace view public.waste_customer_balances with (security_invoker = true) as
select
  c.id as customer_id,
  c.owner_id,
  coalesce(d.total, 0)::bigint as deposited,
  coalesce(p.total, 0)::bigint as paid_out,
  (coalesce(d.total, 0) - coalesce(p.total, 0))::bigint as balance,
  greatest(d.last_date, p.last_date) as last_date
from public.waste_customers c
left join (select customer_id, sum(total) as total, max(date) as last_date from public.waste_deposits group by customer_id) d on d.customer_id = c.id
left join (select customer_id, sum(amount) as total, max(date) as last_date from public.waste_payouts group by customer_id) p on p.customer_id = c.id;

-- ───────────── Keamanan baris: hanya pemilik ─────────────
alter table public.waste_types enable row level security;
alter table public.waste_customers enable row level security;
alter table public.waste_deposits enable row level security;
alter table public.waste_deposit_items enable row level security;
alter table public.waste_payouts enable row level security;

drop policy if exists "pemilik jenis sampah" on public.waste_types;
create policy "pemilik jenis sampah" on public.waste_types for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "pemilik nasabah" on public.waste_customers;
create policy "pemilik nasabah" on public.waste_customers for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Setoran dan penarikan hanya boleh untuk nasabah milik sendiri (foreign key saja tidak cukup,
-- karena foreign key tidak memeriksa RLS).
drop policy if exists "pemilik setoran" on public.waste_deposits;
create policy "pemilik setoran" on public.waste_deposits for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.waste_customers c where c.id = customer_id and c.owner_id = auth.uid()));

drop policy if exists "pemilik rincian setoran" on public.waste_deposit_items;
create policy "pemilik rincian setoran" on public.waste_deposit_items for all to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.waste_deposits d where d.id = deposit_id and d.owner_id = auth.uid())
    and exists (select 1 from public.waste_types w where w.id = waste_type_id and w.owner_id = auth.uid())
  );

drop policy if exists "pemilik penarikan" on public.waste_payouts;
create policy "pemilik penarikan" on public.waste_payouts for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.waste_customers c where c.id = customer_id and c.owner_id = auth.uid()));

-- Jenis sampah dan nasabah diubah langsung dari aplikasi. Setoran dan penarikan hanya lewat
-- fungsi di bawah, agar total, harga, dan saldo selalu konsisten.
revoke all on public.waste_types, public.waste_customers, public.waste_deposits, public.waste_deposit_items, public.waste_payouts from anon;
revoke insert, update, delete on public.waste_deposits, public.waste_deposit_items, public.waste_payouts from authenticated;
grant select, insert, update, delete on public.waste_types, public.waste_customers to authenticated;
grant select on public.waste_deposits, public.waste_deposit_items, public.waste_payouts to authenticated;
revoke all on public.waste_customer_balances from anon;
grant select on public.waste_customer_balances to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.waste_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
begin
  if tg_table_name = 'waste_types' then
    select count(*) into n from public.waste_types where owner_id = new.owner_id;
    if n >= 100 then raise exception 'Paling banyak 100 jenis sampah' using hint = 'wasteLimit'; end if;
  else
    select count(*) into n from public.waste_customers where owner_id = new.owner_id;
    if n >= 5000 then raise exception 'Paling banyak 5.000 nasabah' using hint = 'wasteLimit'; end if;
  end if;
  return new;
end $$;

drop trigger if exists waste_types_limit on public.waste_types;
create trigger waste_types_limit before insert on public.waste_types for each row execute function public.waste_limit_guard();
drop trigger if exists waste_customers_limit on public.waste_customers;
create trigger waste_customers_limit before insert on public.waste_customers for each row execute function public.waste_limit_guard();

-- ───────────── Catat setoran ─────────────
-- p_items: [{"type": "<uuid jenis sampah>", "qty": 2.5}, ...]. Harga diambil dari jenis sampah saat ini.
-- security definer agar bisa menulis ke tabel setoran (pengguna tidak punya hak insert langsung);
-- kepemilikan diperiksa sendiri di sini.
create or replace function public.waste_record_deposit(p_customer uuid, p_date date, p_note text, p_items jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  dep uuid;
  it jsonb;
  w public.waste_types%rowtype;
  q numeric;
  amt int;
  tot bigint := 0;
begin
  if me is null then raise exception 'Harus login' using hint = 'auth'; end if;
  if not exists (select 1 from public.waste_customers where id = p_customer and owner_id = me) then
    raise exception 'Nasabah tidak ditemukan' using hint = 'notFound';
  end if;
  if p_date is null or p_date > current_date + 1 or p_date < current_date - 366 then
    raise exception 'Tanggal tidak valid' using hint = 'wasteDate';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'Isi 1 sampai 30 baris sampah' using hint = 'wasteItems';
  end if;

  insert into public.waste_deposits (owner_id, customer_id, date, note)
    values (me, p_customer, p_date, left(coalesce(btrim(p_note), ''), 300))
    returning id into dep;

  for it in select * from jsonb_array_elements(p_items) loop
    select * into w from public.waste_types where id = (it->>'type')::uuid and owner_id = me;
    if not found then raise exception 'Jenis sampah tidak ditemukan' using hint = 'notFound'; end if;
    q := round((it->>'qty')::numeric, 2);
    if q is null or q <= 0 or q > 100000 then raise exception 'Jumlah tidak valid' using hint = 'wasteAmount'; end if;
    amt := round(q * w.price)::int;
    insert into public.waste_deposit_items (deposit_id, owner_id, waste_type_id, type_name, unit, quantity, price, amount)
      values (dep, me, w.id, w.name, w.unit, q, w.price, amt);
    tot := tot + amt;
  end loop;

  if tot > 2000000000 then raise exception 'Jumlah tidak valid' using hint = 'wasteAmount'; end if;
  update public.waste_deposits set total = tot where id = dep;
  return dep;
end $$;

-- ───────────── Catat penarikan tabungan ─────────────
create or replace function public.waste_record_payout(p_customer uuid, p_date date, p_amount int, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  saldo bigint;
  pay uuid;
begin
  if me is null then raise exception 'Harus login' using hint = 'auth'; end if;
  -- Kunci baris nasabah agar dua penarikan bersamaan tidak melewati saldo.
  perform 1 from public.waste_customers where id = p_customer and owner_id = me for update;
  if not found then raise exception 'Nasabah tidak ditemukan' using hint = 'notFound'; end if;
  if p_date is null or p_date > current_date + 1 or p_date < current_date - 366 then
    raise exception 'Tanggal tidak valid' using hint = 'wasteDate';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Jumlah tidak valid' using hint = 'wasteAmount'; end if;
  select balance into saldo from public.waste_customer_balances where customer_id = p_customer;
  if p_amount > coalesce(saldo, 0) then raise exception 'Saldo tabungan tidak cukup' using hint = 'wasteBalance'; end if;
  insert into public.waste_payouts (owner_id, customer_id, date, amount, note)
    values (me, p_customer, p_date, p_amount, left(coalesce(btrim(p_note), ''), 300))
    returning id into pay;
  return pay;
end $$;

-- ───────────── Batalkan transaksi yang salah catat ─────────────
-- Setoran hanya bisa dibatalkan bila saldo nasabah tidak jadi minus.
create or replace function public.waste_delete_entry(p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  cust uuid;
  tot int;
  saldo bigint;
begin
  if me is null then raise exception 'Harus login' using hint = 'auth'; end if;
  if p_kind = 'payout' then
    delete from public.waste_payouts where id = p_id and owner_id = me;
    if not found then raise exception 'Transaksi tidak ditemukan' using hint = 'notFound'; end if;
  elsif p_kind = 'deposit' then
    select customer_id, total into cust, tot from public.waste_deposits where id = p_id and owner_id = me;
    if not found then raise exception 'Transaksi tidak ditemukan' using hint = 'notFound'; end if;
    perform 1 from public.waste_customers where id = cust for update;
    select balance into saldo from public.waste_customer_balances where customer_id = cust;
    if coalesce(saldo, 0) - tot < 0 then
      raise exception 'Tabungan sudah ditarik: batalkan penarikannya dulu' using hint = 'wasteUsed';
    end if;
    delete from public.waste_deposits where id = p_id;
  else
    raise exception 'Jenis transaksi tidak dikenal' using hint = 'notFound';
  end if;
end $$;

revoke execute on function public.waste_record_deposit(uuid, date, text, jsonb) from public, anon;
revoke execute on function public.waste_record_payout(uuid, date, int, text) from public, anon;
revoke execute on function public.waste_delete_entry(text, uuid) from public, anon;
grant execute on function public.waste_record_deposit(uuid, date, text, jsonb) to authenticated;
grant execute on function public.waste_record_payout(uuid, date, int, text) to authenticated;
grant execute on function public.waste_delete_entry(text, uuid) to authenticated;

notify pgrst, 'reload schema';
