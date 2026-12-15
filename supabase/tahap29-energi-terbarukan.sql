-- Benih tahap 29: Buku energi terbarukan (modul dashboard untuk panel surya, biogas, mikrohidro, angin).
-- Setiap member bisa mengelola bukunya sendiri: unit pembangkit (jenis, kapasitas, rumah terlayani),
-- catatan produksi (kWh listrik, atau m³ gas untuk biogas), serta perawatan dan gangguan
-- (jam mati, biaya, sudah beres atau belum).
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Unit pembangkit ─────────────
create table if not exists public.et_units (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null default 'surya' check (kind in ('surya', 'biogas', 'mikrohidro', 'angin', 'biomassa', 'lainnya')),
  capacity numeric(10, 2) not null default 0 check (capacity between 0 and 1000000), -- kW, atau m³ digester untuk biogas
  installed date,
  place text not null default '' check (char_length(place) <= 160),
  households int not null default 0 check (households between 0 and 1000000), -- rumah / fasilitas terlayani
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Catatan produksi ─────────────
create table if not exists public.et_readings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  unit_id uuid not null references public.et_units (id) on delete cascade,
  date date not null,
  amount numeric(12, 2) not null check (amount >= 0 and amount <= 100000000), -- kWh, atau m³ gas untuk biogas
  days int not null default 1 check (days between 1 and 366), -- periode yang dicakup catatan ini
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Perawatan dan gangguan ─────────────
create table if not exists public.et_maint (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  unit_id uuid not null references public.et_units (id) on delete cascade,
  date date not null,
  kind text not null default 'rutin' check (kind in ('rutin', 'perbaikan', 'gangguan')),
  downtime_h numeric(8, 1) not null default 0 check (downtime_h between 0 and 100000), -- jam unit tidak berproduksi
  cost int not null default 0 check (cost between 0 and 1000000000), -- rupiah
  resolved boolean not null default true, -- gangguan: sudah beres atau belum
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists et_units_owner_idx on public.et_units (owner_id, name);
create index if not exists et_readings_owner_idx on public.et_readings (owner_id, date desc);
create index if not exists et_readings_unit_idx on public.et_readings (unit_id);
create index if not exists et_maint_owner_idx on public.et_maint (owner_id, date desc);
create index if not exists et_maint_unit_idx on public.et_maint (unit_id);

-- ───────────── Keamanan baris: hanya pemilik, dan rujukan harus milik sendiri ─────────────
alter table public.et_units enable row level security;
alter table public.et_readings enable row level security;
alter table public.et_maint enable row level security;

drop policy if exists "pemilik unit energi" on public.et_units;
create policy "pemilik unit energi" on public.et_units for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik produksi energi" on public.et_readings;
create policy "pemilik produksi energi" on public.et_readings for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.et_units u where u.id = unit_id and u.owner_id = auth.uid()));
drop policy if exists "pemilik perawatan energi" on public.et_maint;
create policy "pemilik perawatan energi" on public.et_maint for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.et_units u where u.id = unit_id and u.owner_id = auth.uid()));

revoke all on public.et_units, public.et_readings, public.et_maint from anon;
grant select, insert, update, delete on public.et_units, public.et_readings, public.et_maint to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.et_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'et_units' then 1000 else 200000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

-- ───────────── Tanggal wajar: sejak 2000, paling jauh besok ─────────────
create or replace function public.et_date_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.date < date '2000-01-01' or new.date > current_date + 1 then raise exception 'Tanggal tidak valid' using hint = 'kopDate'; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['et_units', 'et_readings', 'et_maint'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_limit', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.et_limit_guard()', t || '_limit', t);
  end loop;
  foreach t in array array['et_readings', 'et_maint'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_date', t);
    execute format('create trigger %I before insert or update of date on public.%I for each row execute function public.et_date_guard()', t || '_date', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
