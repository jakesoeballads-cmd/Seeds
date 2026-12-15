-- Benih tahap 26: Buku food bank (modul dashboard untuk food bank dan food rescue).
-- Setiap member bisa mengelola bukunya sendiri: donatur pangan (restoran, hotel, pasar, petani), penerima
-- (panti, posyandu, keluarga, komunitas), pangan yang diselamatkan per kategori, penyaluran (kg dan porsi),
-- serta pangan yang tidak layak salur dan ke mana perginya (kompos, pakan ternak, dibuang).
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Donatur ─────────────
create table if not exists public.fb_donors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null default 'restoran' check (kind in ('restoran', 'hotel', 'ritel', 'pasar', 'petani', 'katering', 'acara', 'perorangan', 'lainnya')),
  phone text not null default '' check (char_length(phone) <= 30),
  address text not null default '' check (char_length(address) <= 160),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Penerima ─────────────
create table if not exists public.fb_recipients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null default 'keluarga' check (kind in ('keluarga', 'panti', 'posyandu', 'sekolah', 'komunitas', 'dapur_umum', 'lainnya')),
  people int not null default 0 check (people between 0 and 1000000), -- jumlah jiwa yang dilayani
  phone text not null default '' check (char_length(phone) <= 30),
  address text not null default '' check (char_length(address) <= 160),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Pangan masuk (diselamatkan / didonasikan) ─────────────
create table if not exists public.fb_in (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  donor_id uuid references public.fb_donors (id) on delete set null,
  category text not null check (category in ('sayur_buah', 'roti_kue', 'siap_saji', 'bahan_pokok', 'protein', 'susu', 'kemasan', 'lainnya')),
  kg numeric(10, 2) not null check (kg > 0 and kg <= 10000000),
  best_before date, -- batas aman konsumsi
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Pangan keluar: disalurkan, atau tidak layak (kompos, pakan, dibuang) ─────────────
create table if not exists public.fb_out (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  fate text not null default 'salur' check (fate in ('salur', 'kompos', 'pakan', 'buang')),
  recipient_id uuid references public.fb_recipients (id) on delete set null,
  category text not null check (category in ('sayur_buah', 'roti_kue', 'siap_saji', 'bahan_pokok', 'protein', 'susu', 'kemasan', 'lainnya')),
  kg numeric(10, 2) not null check (kg > 0 and kg <= 10000000),
  portions int not null default 0 check (portions between 0 and 10000000), -- porsi makan, bila disalurkan
  people int not null default 0 check (people between 0 and 1000000), -- jiwa yang menerima kali ini
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check (fate = 'salur' or (portions = 0 and people = 0 and recipient_id is null))
);

create index if not exists fb_donors_owner_idx on public.fb_donors (owner_id, name);
create index if not exists fb_recipients_owner_idx on public.fb_recipients (owner_id, name);
create index if not exists fb_in_owner_idx on public.fb_in (owner_id, date desc);
create index if not exists fb_in_donor_idx on public.fb_in (donor_id);
create index if not exists fb_out_owner_idx on public.fb_out (owner_id, date desc);
create index if not exists fb_out_recipient_idx on public.fb_out (recipient_id);

-- ───────────── Keamanan baris: hanya pemilik, dan rujukan harus milik sendiri ─────────────
alter table public.fb_donors enable row level security;
alter table public.fb_recipients enable row level security;
alter table public.fb_in enable row level security;
alter table public.fb_out enable row level security;

drop policy if exists "pemilik donatur pangan" on public.fb_donors;
create policy "pemilik donatur pangan" on public.fb_donors for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik penerima pangan" on public.fb_recipients;
create policy "pemilik penerima pangan" on public.fb_recipients for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik pangan masuk" on public.fb_in;
create policy "pemilik pangan masuk" on public.fb_in for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (donor_id is null or exists (select 1 from public.fb_donors d where d.id = donor_id and d.owner_id = auth.uid())));
drop policy if exists "pemilik pangan keluar" on public.fb_out;
create policy "pemilik pangan keluar" on public.fb_out for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (recipient_id is null or exists (select 1 from public.fb_recipients r where r.id = recipient_id and r.owner_id = auth.uid())));

revoke all on public.fb_donors, public.fb_recipients, public.fb_in, public.fb_out from anon;
grant select, insert, update, delete on public.fb_donors, public.fb_recipients, public.fb_in, public.fb_out to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.fb_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'fb_donors' then 5000 when 'fb_recipients' then 10000 else 200000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

-- ───────────── Tanggal wajar: sejak 2000, paling jauh besok ─────────────
create or replace function public.fb_date_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.date < date '2000-01-01' or new.date > current_date + 1 then raise exception 'Tanggal tidak valid' using hint = 'kopDate'; end if;
  return new;
end $$;

-- ───────────── Stok per kategori (masuk − keluar) tidak boleh minus ─────────────
create or replace function public.fb_stock(p_owner uuid, p_category text)
returns numeric language sql stable set search_path = public as $$
  select coalesce((select sum(kg) from public.fb_in where owner_id = p_owner and category = p_category), 0)
       - coalesce((select sum(kg) from public.fb_out where owner_id = p_owner and category = p_category), 0)
$$;

-- Dicek sesudah baris ditulis, dengan kunci per pemilik + kategori agar dua catatan bersamaan tidak lolos.
create or replace function public.fb_stock_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  o uuid;
  c text;
begin
  foreach c in array array[case when tg_op <> 'INSERT' then old.category end, case when tg_op <> 'DELETE' then new.category end] loop
    continue when c is null;
    o := case when tg_op = 'DELETE' then old.owner_id else new.owner_id end;
    perform pg_advisory_xact_lock(hashtext('fb_stock:' || o::text || ':' || c));
    if public.fb_stock(o, c) < 0 then raise exception 'Stok kategori tidak cukup' using hint = 'fbStock'; end if;
  end loop;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['fb_donors', 'fb_recipients', 'fb_in', 'fb_out'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_limit', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.fb_limit_guard()', t || '_limit', t);
  end loop;
  foreach t in array array['fb_in', 'fb_out'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_date', t);
    execute format('create trigger %I before insert or update of date on public.%I for each row execute function public.fb_date_guard()', t || '_date', t);
    execute format('drop trigger if exists %I on public.%I', t || '_stock', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.fb_stock_guard()', t || '_stock', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
