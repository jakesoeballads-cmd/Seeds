-- Benih tahap 25: Buku lumbung pangan (modul dashboard untuk lumbung pangan desa/komunitas).
-- Setiap member bisa mengelola bukunya sendiri: jenis pangan (gabah, beras, jagung, dll.) dan stoknya,
-- mutasi masuk (setoran anggota, panen bersama, bantuan, beli) dan keluar (distribusi, jual, susut),
-- serta pinjaman pangan ke anggota yang dikembalikan dalam bentuk pangan plus jasa.
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Anggota ─────────────
create table if not exists public.lb_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  phone text not null default '' check (char_length(phone) <= 30),
  address text not null default '' check (char_length(address) <= 120), -- RT/RW, dusun
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ───────────── Jenis pangan ─────────────
create table if not exists public.lb_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  unit text not null default 'kg' check (unit in ('kg', 'liter', 'karung', 'pcs')),
  min_stock numeric(12, 2) not null default 0 check (min_stock between 0 and 100000000), -- cadangan minimal
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Mutasi stok (selain pinjaman) ─────────────
create table if not exists public.lb_moves (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.lb_items (id) on delete restrict,
  date date not null,
  kind text not null check (kind in ('setor', 'panen', 'bantuan', 'beli', 'distribusi', 'jual', 'susut')),
  qty numeric(12, 2) not null check (qty > 0 and qty <= 100000000),
  member_id uuid references public.lb_members (id) on delete set null, -- penyetor
  party text not null default '' check (char_length(party) <= 120), -- pemberi bantuan, penerima, pembeli/penjual
  households int not null default 0 check (households between 0 and 1000000), -- KK penerima (distribusi)
  amount bigint not null default 0 check (amount between 0 and 100000000000), -- Rp untuk beli/jual
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Pinjaman pangan (dikembalikan dalam bentuk pangan + jasa) ─────────────
create table if not exists public.lb_loans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  member_id uuid not null references public.lb_members (id) on delete restrict,
  item_id uuid not null references public.lb_items (id) on delete restrict,
  date date not null,
  qty numeric(12, 2) not null check (qty > 0 and qty <= 100000000),
  fee_pct numeric(5, 2) not null default 0 check (fee_pct between 0 and 100), -- jasa, persen dari pinjaman
  due date,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check (due is null or due >= date)
);

create table if not exists public.lb_repays (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  loan_id uuid not null references public.lb_loans (id) on delete cascade,
  date date not null,
  qty numeric(12, 2) not null check (qty > 0 and qty <= 100000000),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists lb_members_owner_idx on public.lb_members (owner_id, name);
create index if not exists lb_items_owner_idx on public.lb_items (owner_id, name);
create index if not exists lb_moves_owner_idx on public.lb_moves (owner_id, date desc);
create index if not exists lb_moves_item_idx on public.lb_moves (item_id);
create index if not exists lb_moves_member_idx on public.lb_moves (member_id);
create index if not exists lb_loans_owner_idx on public.lb_loans (owner_id, date desc);
create index if not exists lb_loans_member_idx on public.lb_loans (member_id);
create index if not exists lb_loans_item_idx on public.lb_loans (item_id);
create index if not exists lb_repays_owner_idx on public.lb_repays (owner_id, date desc);
create index if not exists lb_repays_loan_idx on public.lb_repays (loan_id);

-- ───────────── Keamanan baris: hanya pemilik, dan rujukan harus milik sendiri ─────────────
alter table public.lb_members enable row level security;
alter table public.lb_items enable row level security;
alter table public.lb_moves enable row level security;
alter table public.lb_loans enable row level security;
alter table public.lb_repays enable row level security;

drop policy if exists "pemilik anggota lumbung" on public.lb_members;
create policy "pemilik anggota lumbung" on public.lb_members for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik jenis pangan" on public.lb_items;
create policy "pemilik jenis pangan" on public.lb_items for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik mutasi lumbung" on public.lb_moves;
create policy "pemilik mutasi lumbung" on public.lb_moves for all to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.lb_items i where i.id = item_id and i.owner_id = auth.uid())
    and (member_id is null or exists (select 1 from public.lb_members m where m.id = member_id and m.owner_id = auth.uid()))
  );
drop policy if exists "pemilik pinjaman lumbung" on public.lb_loans;
create policy "pemilik pinjaman lumbung" on public.lb_loans for all to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.lb_items i where i.id = item_id and i.owner_id = auth.uid())
    and exists (select 1 from public.lb_members m where m.id = member_id and m.owner_id = auth.uid())
  );
drop policy if exists "pemilik pengembalian lumbung" on public.lb_repays;
create policy "pemilik pengembalian lumbung" on public.lb_repays for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.lb_loans l where l.id = loan_id and l.owner_id = auth.uid()));

revoke all on public.lb_members, public.lb_items, public.lb_moves, public.lb_loans, public.lb_repays from anon;
grant select, insert, update, delete on public.lb_members, public.lb_items, public.lb_moves, public.lb_loans, public.lb_repays to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.lb_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'lb_members' then 10000 when 'lb_items' then 500 else 200000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

-- ───────────── Tanggal wajar: sejak 2000, paling jauh besok ─────────────
create or replace function public.lb_date_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.date < date '2000-01-01' or new.date > current_date + 1 then raise exception 'Tanggal tidak valid' using hint = 'kopDate'; end if;
  return new;
end $$;

-- ───────────── Stok satu jenis pangan (masuk − keluar − dipinjam + kembali) ─────────────
create or replace function public.lb_stock(p_item uuid)
returns numeric language sql stable set search_path = public as $$
  select
    coalesce((select sum(case when kind in ('setor', 'panen', 'bantuan', 'beli') then qty else -qty end) from public.lb_moves where item_id = p_item), 0)
    - coalesce((select sum(qty) from public.lb_loans where item_id = p_item), 0)
    + coalesce((select sum(r.qty) from public.lb_repays r join public.lb_loans l on l.id = r.loan_id where l.item_id = p_item), 0)
$$;

-- Setelah setiap perubahan, stok jenis pangan yang tersentuh tidak boleh minus.
-- Dicek sesudah baris ditulis (AFTER), dengan baris jenis pangan dikunci agar dua catatan bersamaan tidak lolos.
create or replace function public.lb_stock_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  items uuid[];
  it uuid;
begin
  if tg_table_name = 'lb_repays' then
    select array_agg(distinct l.item_id) into items from public.lb_loans l
      where l.id = any (array[case when tg_op <> 'INSERT' then old.loan_id end, case when tg_op <> 'DELETE' then new.loan_id end]);
  else
    items := array[case when tg_op <> 'INSERT' then old.item_id end, case when tg_op <> 'DELETE' then new.item_id end];
  end if;
  foreach it in array coalesce(items, '{}') loop
    continue when it is null;
    perform 1 from public.lb_items where id = it for update;
    if public.lb_stock(it) < 0 then raise exception 'Stok tidak cukup' using hint = 'lbStock'; end if;
  end loop;
  return null;
end $$;

-- Pengembalian tidak boleh sebelum tanggal pinjam, dan total kembali tidak melebihi pinjaman + jasa.
create or replace function public.lb_repay_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  l public.lb_loans;
  paid numeric;
begin
  select * into l from public.lb_loans where id = new.loan_id for update;
  if not found then return new; end if;
  if new.date < l.date then raise exception 'Kembali sebelum pinjam' using hint = 'lbRepayDate'; end if;
  select coalesce(sum(qty), 0) into paid from public.lb_repays where loan_id = new.loan_id and id <> new.id;
  if paid + new.qty > round(l.qty * (1 + l.fee_pct / 100), 2) then raise exception 'Melebihi sisa pinjaman' using hint = 'lbOverpay'; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['lb_members', 'lb_items', 'lb_moves', 'lb_loans', 'lb_repays'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_limit', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.lb_limit_guard()', t || '_limit', t);
  end loop;
  foreach t in array array['lb_moves', 'lb_loans', 'lb_repays'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_date', t);
    execute format('create trigger %I before insert or update of date on public.%I for each row execute function public.lb_date_guard()', t || '_date', t);
    execute format('drop trigger if exists %I on public.%I', t || '_stock', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.lb_stock_guard()', t || '_stock', t);
  end loop;
end $$;

drop trigger if exists lb_repays_check on public.lb_repays;
create trigger lb_repays_check before insert or update of loan_id, qty, date on public.lb_repays for each row execute function public.lb_repay_guard();

notify pgrst, 'reload schema';
