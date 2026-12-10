-- Benih tahap 19: Buku koperasi (modul dashboard untuk koperasi hijau dan BUMDes).
-- Setiap member bisa mengelola bukunya sendiri: anggota, simpanan pokok/wajib/sukarela, pinjaman anggota
-- dengan angsuran, unit usaha dengan pendapatan dan biaya, serta hitungan SHU tahunan. Semua data hanya bisa
-- dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih: ini hanya buku catatan koperasi itu sendiri.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Pengaturan (satu baris per pemilik) ─────────────
create table if not exists public.kop_settings (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  pokok int not null default 100000 check (pokok between 0 and 1000000000),      -- simpanan pokok sekali saat masuk
  wajib int not null default 20000 check (wajib between 0 and 1000000000),       -- simpanan wajib per bulan
  loan_rate numeric(5, 2) not null default 1 check (loan_rate between 0 and 10), -- bunga/jasa pinjaman flat % per bulan
  shu_modal numeric(5, 2) not null default 20 check (shu_modal between 0 and 100), -- % SHU untuk jasa modal (simpanan)
  shu_usaha numeric(5, 2) not null default 25 check (shu_usaha between 0 and 100), -- % SHU untuk jasa anggota (bunga pinjaman dibayar)
  updated_at timestamptz not null default now(),
  check (shu_modal + shu_usaha <= 100)
);

-- ───────────── Anggota ─────────────
create table if not exists public.kop_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  number text not null default '' check (char_length(number) <= 30), -- nomor anggota
  name text not null check (char_length(btrim(name)) between 1 and 120),
  phone text not null default '' check (char_length(phone) <= 30),
  address text not null default '' check (char_length(address) <= 200),
  joined date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ───────────── Simpanan ─────────────
create table if not exists public.kop_savings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  member_id uuid not null references public.kop_members (id) on delete restrict,
  date date not null,
  kind text not null check (kind in ('pokok', 'wajib', 'sukarela')),
  direction text not null default 'setor' check (direction in ('setor', 'tarik')),
  amount int not null check (amount between 1 and 2000000000),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Pinjaman dan angsuran ─────────────
create table if not exists public.kop_loans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  member_id uuid not null references public.kop_members (id) on delete restrict,
  date date not null,
  principal int not null check (principal between 1 and 2000000000),
  rate numeric(5, 2) not null check (rate between 0 and 10), -- flat % per bulan, disalin dari pengaturan saat pinjaman dibuat
  months int not null check (months between 1 and 120),
  purpose text not null default '' check (char_length(purpose) <= 200),
  created_at timestamptz not null default now()
);

create table if not exists public.kop_repayments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  loan_id uuid not null references public.kop_loans (id) on delete cascade,
  date date not null,
  amount int not null check (amount between 1 and 2000000000),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Unit usaha dan buku kas usaha ─────────────
create table if not exists public.kop_units (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120), -- misalnya: toko desa, air bersih, wisata
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

create table if not exists public.kop_ledger (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  unit_id uuid references public.kop_units (id) on delete set null,
  date date not null,
  direction text not null check (direction in ('pendapatan', 'biaya')),
  amount int not null check (amount between 1 and 2000000000),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists kop_members_owner_idx on public.kop_members (owner_id, name);
create index if not exists kop_savings_owner_idx on public.kop_savings (owner_id, date desc);
create index if not exists kop_savings_member_idx on public.kop_savings (member_id);
create index if not exists kop_loans_owner_idx on public.kop_loans (owner_id, date desc);
create index if not exists kop_loans_member_idx on public.kop_loans (member_id);
create index if not exists kop_repayments_owner_idx on public.kop_repayments (owner_id, date desc);
create index if not exists kop_repayments_loan_idx on public.kop_repayments (loan_id);
create index if not exists kop_units_owner_idx on public.kop_units (owner_id, name);
create index if not exists kop_ledger_owner_idx on public.kop_ledger (owner_id, date desc);
create index if not exists kop_ledger_unit_idx on public.kop_ledger (unit_id);

-- ───────────── Keamanan baris: hanya pemilik, dan rujukan harus milik sendiri ─────────────
alter table public.kop_settings enable row level security;
alter table public.kop_members enable row level security;
alter table public.kop_savings enable row level security;
alter table public.kop_loans enable row level security;
alter table public.kop_repayments enable row level security;
alter table public.kop_units enable row level security;
alter table public.kop_ledger enable row level security;

drop policy if exists "pemilik pengaturan koperasi" on public.kop_settings;
create policy "pemilik pengaturan koperasi" on public.kop_settings for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik anggota koperasi" on public.kop_members;
create policy "pemilik anggota koperasi" on public.kop_members for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik simpanan koperasi" on public.kop_savings;
create policy "pemilik simpanan koperasi" on public.kop_savings for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.kop_members m where m.id = member_id and m.owner_id = auth.uid()));
drop policy if exists "pemilik pinjaman koperasi" on public.kop_loans;
create policy "pemilik pinjaman koperasi" on public.kop_loans for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.kop_members m where m.id = member_id and m.owner_id = auth.uid()));
drop policy if exists "pemilik angsuran koperasi" on public.kop_repayments;
create policy "pemilik angsuran koperasi" on public.kop_repayments for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.kop_loans l where l.id = loan_id and l.owner_id = auth.uid()));
drop policy if exists "pemilik unit usaha" on public.kop_units;
create policy "pemilik unit usaha" on public.kop_units for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik buku usaha" on public.kop_ledger;
create policy "pemilik buku usaha" on public.kop_ledger for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (unit_id is null or exists (select 1 from public.kop_units u where u.id = unit_id and u.owner_id = auth.uid())));

revoke all on public.kop_settings, public.kop_members, public.kop_savings, public.kop_loans, public.kop_repayments, public.kop_units, public.kop_ledger from anon;
grant select, insert, update, delete on public.kop_settings, public.kop_members, public.kop_savings, public.kop_loans, public.kop_repayments, public.kop_units, public.kop_ledger to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.kop_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'kop_members' then 20000 when 'kop_units' then 100 when 'kop_loans' then 50000 else 200000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['kop_members', 'kop_savings', 'kop_loans', 'kop_repayments', 'kop_units', 'kop_ledger'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_limit', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.kop_limit_guard()', t || '_limit', t);
  end loop;
end $$;

-- ───────────── Tanggal wajar: sejak 2000, paling jauh besok ─────────────
create or replace function public.kop_date_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.date < date '2000-01-01' or new.date > current_date + 1 then raise exception 'Tanggal tidak valid' using hint = 'kopDate'; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['kop_savings', 'kop_loans', 'kop_repayments', 'kop_ledger'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_date', t);
    execute format('create trigger %I before insert or update of date on public.%I for each row execute function public.kop_date_guard()', t || '_date', t);
  end loop;
end $$;

-- ───────────── Penarikan tidak boleh melebihi saldo simpanan jenis itu ─────────────
create or replace function public.kop_saving_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  bal bigint;
begin
  -- kunci baris anggota agar dua penarikan bersamaan tidak lolos bersama
  perform 1 from public.kop_members where id = coalesce(new.member_id, old.member_id) for update;
  if tg_op = 'DELETE' then
    if old.direction = 'setor' then
      select coalesce(sum(case when direction = 'setor' then amount else -amount end), 0) into bal
        from public.kop_savings where member_id = old.member_id and kind = old.kind and id <> old.id;
      if bal < 0 then raise exception 'Setoran ini sudah dipakai untuk penarikan' using hint = 'kopBalance'; end if;
    end if;
    return old;
  end if;
  select coalesce(sum(case when direction = 'setor' then amount else -amount end), 0) into bal
    from public.kop_savings where member_id = new.member_id and kind = new.kind and id is distinct from new.id;
  if tg_op = 'UPDATE' and (old.member_id <> new.member_id or old.kind <> new.kind) and old.direction = 'setor' then
    if (select coalesce(sum(case when direction = 'setor' then amount else -amount end), 0) from public.kop_savings
        where member_id = old.member_id and kind = old.kind and id <> old.id) < 0 then
      raise exception 'Setoran ini sudah dipakai untuk penarikan' using hint = 'kopBalance';
    end if;
  end if;
  if bal + (case when new.direction = 'setor' then new.amount else -new.amount end) < 0 then
    raise exception 'Saldo simpanan tinggal %', greatest(bal, 0) using hint = 'kopBalance';
  end if;
  return new;
end $$;

drop trigger if exists kop_savings_guard on public.kop_savings;
create trigger kop_savings_guard before insert or update or delete on public.kop_savings for each row execute function public.kop_saving_guard();

-- ───────────── Angsuran tidak boleh melebihi pokok + jasa ─────────────
create or replace function public.kop_repayment_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  l record;
  paid bigint;
  due bigint;
begin
  select * into l from public.kop_loans where id = new.loan_id for update;
  if not found then raise exception 'Pinjaman tidak ditemukan' using hint = 'notFound'; end if;
  if new.date < l.date then raise exception 'Tanggal angsuran sebelum tanggal pinjaman' using hint = 'kopDate'; end if;
  due := l.principal + round(l.principal * l.rate / 100 * l.months);
  select coalesce(sum(amount), 0) into paid from public.kop_repayments where loan_id = new.loan_id and id is distinct from new.id;
  if paid + new.amount > due then raise exception 'Sisa pinjaman tinggal %', greatest(due - paid, 0) using hint = 'kopOverpay'; end if;
  return new;
end $$;

drop trigger if exists kop_repayments_guard on public.kop_repayments;
create trigger kop_repayments_guard before insert or update on public.kop_repayments for each row execute function public.kop_repayment_guard();

-- Pinjaman yang sudah diangsur tidak boleh diubah jumlah, bunga, atau tenornya hingga lebih kecil dari yang sudah dibayar.
create or replace function public.kop_loan_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  paid bigint;
begin
  select coalesce(sum(amount), 0) into paid from public.kop_repayments where loan_id = new.id;
  if paid > new.principal + round(new.principal * new.rate / 100 * new.months) then
    raise exception 'Angsuran yang sudah masuk melebihi pinjaman baru' using hint = 'kopOverpay';
  end if;
  return new;
end $$;

drop trigger if exists kop_loans_guard on public.kop_loans;
create trigger kop_loans_guard before update on public.kop_loans for each row execute function public.kop_loan_guard();

notify pgrst, 'reload schema';
