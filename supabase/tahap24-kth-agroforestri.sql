-- Benih tahap 24: Buku KTH & agroforestri (modul dashboard untuk kelompok tani hutan dan kebun agroforestri).
-- Setiap member bisa mengelola bukunya sendiri: anggota dan lahan garapan (dengan skema perhutanan sosial),
-- penanaman pohon per jenis, cek tumbuh (berapa yang hidup), hasil hutan bukan kayu dan kayu per anggota,
-- serta kegiatan kelompok (pertemuan, patroli, pembibitan, penyuluhan).
-- Semua data hanya bisa dibaca dan diubah oleh pemiliknya. Tidak ada uang yang lewat Benih.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Anggota ─────────────
create table if not exists public.kt_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  phone text not null default '' check (char_length(phone) <= 30),
  role text not null default 'anggota' check (role in ('ketua', 'sekretaris', 'bendahara', 'anggota')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ───────────── Lahan garapan / blok ─────────────
create table if not exists public.kt_plots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80), -- misalnya: Blok A petak 12
  member_id uuid references public.kt_members (id) on delete set null, -- penggarap
  area_ha numeric(10, 3) not null default 0 check (area_ha between 0 and 1000000),
  scheme text not null default 'milik' check (scheme in ('hkm', 'hd', 'htr', 'kemitraan', 'iphps', 'adat', 'milik', 'lainnya')),
  location text not null default '' check (char_length(location) <= 160), -- petak, desa, atau koordinat
  active boolean not null default true,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ───────────── Penanaman ─────────────
create table if not exists public.kt_plantings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plot_id uuid references public.kt_plots (id) on delete set null,
  date date not null,
  species text not null check (char_length(btrim(species)) between 1 and 80),
  count int not null check (count between 1 and 10000000),
  source text not null default 'kelompok' check (source in ('kelompok', 'bantuan', 'beli', 'cabutan')),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Cek tumbuh (berapa yang masih hidup) ─────────────
create table if not exists public.kt_checks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  planting_id uuid not null references public.kt_plantings (id) on delete cascade,
  date date not null,
  alive int not null check (alive >= 0),
  replanted int not null default 0 check (replanted between 0 and 10000000), -- sulaman
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Hasil hutan (HHBK dan kayu) ─────────────
create table if not exists public.kt_yields (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  plot_id uuid references public.kt_plots (id) on delete set null,
  member_id uuid references public.kt_members (id) on delete set null,
  product text not null check (char_length(btrim(product)) between 1 and 80),
  quantity numeric(12, 2) not null check (quantity > 0 and quantity <= 100000000),
  unit text not null default 'kg' check (unit in ('kg', 'liter', 'm3', 'batang', 'ikat', 'buah')),
  amount bigint not null default 0 check (amount between 0 and 100000000000), -- nilai jual, bila dijual
  buyer text not null default '' check (char_length(buyer) <= 120),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Kegiatan kelompok ─────────────
create table if not exists public.kt_activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('pertemuan', 'patroli', 'pembibitan', 'penanaman', 'pemeliharaan', 'penyuluhan', 'damkar', 'lainnya')),
  plot_id uuid references public.kt_plots (id) on delete set null,
  participants int not null default 0 check (participants between 0 and 100000),
  hours numeric(5, 2) not null default 0 check (hours between 0 and 240),
  seedlings int not null default 0 check (seedlings between 0 and 10000000), -- bibit dihasilkan (pembibitan)
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists kt_members_owner_idx on public.kt_members (owner_id, name);
create index if not exists kt_plots_owner_idx on public.kt_plots (owner_id, name);
create index if not exists kt_plots_member_idx on public.kt_plots (member_id);
create index if not exists kt_plantings_owner_idx on public.kt_plantings (owner_id, date desc);
create index if not exists kt_plantings_plot_idx on public.kt_plantings (plot_id);
create index if not exists kt_checks_owner_idx on public.kt_checks (owner_id, date desc);
create index if not exists kt_checks_planting_idx on public.kt_checks (planting_id, date desc);
create index if not exists kt_yields_owner_idx on public.kt_yields (owner_id, date desc);
create index if not exists kt_yields_plot_idx on public.kt_yields (plot_id);
create index if not exists kt_yields_member_idx on public.kt_yields (member_id);
create index if not exists kt_activities_owner_idx on public.kt_activities (owner_id, date desc);
create index if not exists kt_activities_plot_idx on public.kt_activities (plot_id);

-- ───────────── Keamanan baris: hanya pemilik, dan rujukan harus milik sendiri ─────────────
alter table public.kt_members enable row level security;
alter table public.kt_plots enable row level security;
alter table public.kt_plantings enable row level security;
alter table public.kt_checks enable row level security;
alter table public.kt_yields enable row level security;
alter table public.kt_activities enable row level security;

drop policy if exists "pemilik anggota kth" on public.kt_members;
create policy "pemilik anggota kth" on public.kt_members for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik lahan kth" on public.kt_plots;
create policy "pemilik lahan kth" on public.kt_plots for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (member_id is null or exists (select 1 from public.kt_members m where m.id = member_id and m.owner_id = auth.uid())));
drop policy if exists "pemilik penanaman kth" on public.kt_plantings;
create policy "pemilik penanaman kth" on public.kt_plantings for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (plot_id is null or exists (select 1 from public.kt_plots p where p.id = plot_id and p.owner_id = auth.uid())));
drop policy if exists "pemilik cek tumbuh kth" on public.kt_checks;
create policy "pemilik cek tumbuh kth" on public.kt_checks for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.kt_plantings t where t.id = planting_id and t.owner_id = auth.uid()));
drop policy if exists "pemilik hasil hutan kth" on public.kt_yields;
create policy "pemilik hasil hutan kth" on public.kt_yields for all to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and (plot_id is null or exists (select 1 from public.kt_plots p where p.id = plot_id and p.owner_id = auth.uid()))
    and (member_id is null or exists (select 1 from public.kt_members m where m.id = member_id and m.owner_id = auth.uid()))
  );
drop policy if exists "pemilik kegiatan kth" on public.kt_activities;
create policy "pemilik kegiatan kth" on public.kt_activities for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (plot_id is null or exists (select 1 from public.kt_plots p where p.id = plot_id and p.owner_id = auth.uid())));

revoke all on public.kt_members, public.kt_plots, public.kt_plantings, public.kt_checks, public.kt_yields, public.kt_activities from anon;
grant select, insert, update, delete on public.kt_members, public.kt_plots, public.kt_plantings, public.kt_checks, public.kt_yields, public.kt_activities to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.kt_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'kt_members' then 5000 when 'kt_plots' then 5000 else 100000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

-- ───────────── Tanggal wajar: sejak 2000, paling jauh besok ─────────────
create or replace function public.kt_date_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.date < date '2000-01-01' or new.date > current_date + 1 then raise exception 'Tanggal tidak valid' using hint = 'kopDate'; end if;
  return new;
end $$;

-- ───────────── Cek tumbuh: tidak sebelum tanggal tanam, dan yang hidup tidak lebih dari yang ditanam + sulaman ─────────────
create or replace function public.kt_check_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  p public.kt_plantings;
  extra int;
begin
  select * into p from public.kt_plantings where id = new.planting_id;
  if not found then return new; end if; -- rujukan dicek oleh foreign key dan RLS
  if new.date < p.date then raise exception 'Cek sebelum tanggal tanam' using hint = 'ktCheckDate'; end if;
  select coalesce(sum(replanted), 0) into extra from public.kt_checks where planting_id = new.planting_id and id <> new.id and date <= new.date;
  if new.alive > p.count + extra + new.replanted then raise exception 'Hidup melebihi yang ditanam' using hint = 'ktAlive'; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['kt_members', 'kt_plots', 'kt_plantings', 'kt_checks', 'kt_yields', 'kt_activities'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_limit', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.kt_limit_guard()', t || '_limit', t);
  end loop;
  foreach t in array array['kt_plantings', 'kt_checks', 'kt_yields', 'kt_activities'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_date', t);
    execute format('create trigger %I before insert or update of date on public.%I for each row execute function public.kt_date_guard()', t || '_date', t);
  end loop;
end $$;

drop trigger if exists kt_checks_check on public.kt_checks;
create trigger kt_checks_check before insert or update of planting_id, date, alive, replanted on public.kt_checks for each row execute function public.kt_check_guard();

notify pgrst, 'reload schema';
