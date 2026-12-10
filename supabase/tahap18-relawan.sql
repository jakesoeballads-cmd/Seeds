-- Benih tahap 18: Buku komunitas relawan (modul dashboard untuk komunitas relawan, pecinta alam, dan pramuka).
-- Setiap member bisa mengelola bukunya sendiri: anggota dan keahlian, kegiatan dengan absensi dan jam relawan,
-- inventaris alat dengan peminjaman, serta iuran dan kas kecil. Semua data hanya bisa dibaca dan diubah oleh
-- pemiliknya. Tidak ada uang yang lewat Benih: kas hanya catatan dari kas komunitas itu sendiri.
--
-- Jalankan SETELAH semua file sebelumnya: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Anggota ─────────────
create table if not exists public.rv_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  role text not null default 'anggota' check (role in ('anggota', 'pengurus', 'pembina')),
  phone text not null default '' check (char_length(phone) <= 30),
  skills text not null default '' check (char_length(skills) <= 200), -- misalnya: P3K, SAR air, menyelam
  joined date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ───────────── Kegiatan dan absensi ─────────────
create table if not exists public.rv_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  location text not null default '' check (char_length(location) <= 120),
  hours numeric(5, 2) not null default 0 check (hours between 0 and 240), -- lama kegiatan
  note text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.rv_attendance (
  event_id uuid not null references public.rv_events (id) on delete cascade,
  member_id uuid not null references public.rv_members (id) on delete restrict, -- anggota yang pernah hadir dinonaktifkan, bukan dihapus
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  hours numeric(5, 2) not null check (hours between 0 and 240),
  primary key (event_id, member_id)
);

-- ───────────── Inventaris alat dan peminjaman ─────────────
create table if not exists public.rv_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  quantity int not null default 1 check (quantity between 0 and 100000),
  condition text not null default 'baik' check (condition in ('baik', 'perlu_perbaikan', 'rusak')),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

create table if not exists public.rv_loans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.rv_items (id) on delete cascade,
  borrower text not null check (char_length(btrim(borrower)) between 1 and 120),
  quantity int not null default 1 check (quantity between 1 and 100000),
  out_date date not null default current_date,
  due_date date,
  returned_date date,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- ───────────── Iuran dan kas kecil ─────────────
create table if not exists public.rv_cash (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  direction text not null check (direction in ('masuk', 'keluar')),
  category text not null check (category in ('iuran', 'donasi', 'alat', 'konsumsi', 'transport', 'lainnya')),
  amount int not null check (amount between 1 and 2000000000),
  member_id uuid references public.rv_members (id) on delete set null, -- untuk iuran
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists rv_members_owner_idx on public.rv_members (owner_id, name);
create index if not exists rv_events_owner_idx on public.rv_events (owner_id, date desc);
create index if not exists rv_attendance_owner_idx on public.rv_attendance (owner_id);
create index if not exists rv_attendance_member_idx on public.rv_attendance (member_id);
create index if not exists rv_items_owner_idx on public.rv_items (owner_id, name);
create index if not exists rv_loans_owner_idx on public.rv_loans (owner_id, out_date desc);
create index if not exists rv_loans_item_idx on public.rv_loans (item_id);
create index if not exists rv_cash_owner_idx on public.rv_cash (owner_id, date desc);
create index if not exists rv_cash_member_idx on public.rv_cash (member_id);

-- ───────────── Keamanan baris: hanya pemilik ─────────────
alter table public.rv_members enable row level security;
alter table public.rv_events enable row level security;
alter table public.rv_attendance enable row level security;
alter table public.rv_items enable row level security;
alter table public.rv_loans enable row level security;
alter table public.rv_cash enable row level security;

drop policy if exists "pemilik anggota relawan" on public.rv_members;
create policy "pemilik anggota relawan" on public.rv_members for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik kegiatan relawan" on public.rv_events;
create policy "pemilik kegiatan relawan" on public.rv_events for select to authenticated using (owner_id = auth.uid());
drop policy if exists "pemilik absensi relawan" on public.rv_attendance;
create policy "pemilik absensi relawan" on public.rv_attendance for select to authenticated using (owner_id = auth.uid());
drop policy if exists "pemilik alat relawan" on public.rv_items;
create policy "pemilik alat relawan" on public.rv_items for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pemilik pinjaman alat" on public.rv_loans;
create policy "pemilik pinjaman alat" on public.rv_loans for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.rv_items i where i.id = item_id and i.owner_id = auth.uid()));
drop policy if exists "pemilik kas relawan" on public.rv_cash;
create policy "pemilik kas relawan" on public.rv_cash for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (member_id is null or exists (select 1 from public.rv_members m where m.id = member_id and m.owner_id = auth.uid())));

-- Kegiatan dan absensi hanya ditulis lewat fungsi di bawah (satu kegiatan + daftar hadir sekaligus).
revoke all on public.rv_members, public.rv_events, public.rv_attendance, public.rv_items, public.rv_loans, public.rv_cash from anon;
revoke insert, update, delete on public.rv_events, public.rv_attendance from authenticated;
grant select on public.rv_events, public.rv_attendance to authenticated;
grant select, insert, update, delete on public.rv_members, public.rv_items, public.rv_loans, public.rv_cash to authenticated;

-- ───────────── Batas wajar per pemilik ─────────────
create or replace function public.rv_limit_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  n int;
  cap int;
begin
  cap := case tg_table_name when 'rv_members' then 5000 when 'rv_items' then 1000 else 20000 end;
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using new.owner_id;
  if n >= cap then raise exception 'Batas data tercapai' using hint = 'adwLimit'; end if;
  return new;
end $$;

drop trigger if exists rv_members_limit on public.rv_members;
create trigger rv_members_limit before insert on public.rv_members for each row execute function public.rv_limit_guard();
drop trigger if exists rv_items_limit on public.rv_items;
create trigger rv_items_limit before insert on public.rv_items for each row execute function public.rv_limit_guard();
drop trigger if exists rv_loans_limit on public.rv_loans;
create trigger rv_loans_limit before insert on public.rv_loans for each row execute function public.rv_limit_guard();
drop trigger if exists rv_cash_limit on public.rv_cash;
create trigger rv_cash_limit before insert on public.rv_cash for each row execute function public.rv_limit_guard();

-- ───────────── Peminjaman tidak boleh melebihi jumlah alat yang tersedia ─────────────
create or replace function public.rv_loan_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  total int;
  out_now bigint;
begin
  if new.returned_date is not null then
    if new.returned_date < new.out_date then raise exception 'Tanggal kembali tidak valid' using hint = 'rvDate'; end if;
    return new;
  end if;
  if new.due_date is not null and new.due_date < new.out_date then raise exception 'Tanggal kembali tidak valid' using hint = 'rvDate'; end if;
  select quantity into total from public.rv_items where id = new.item_id for update;
  select coalesce(sum(quantity), 0) into out_now from public.rv_loans
    where item_id = new.item_id and returned_date is null and id is distinct from new.id;
  if out_now + new.quantity > coalesce(total, 0) then
    raise exception 'Alat yang tersedia tinggal %', greatest(coalesce(total, 0) - out_now, 0) using hint = 'rvStock';
  end if;
  return new;
end $$;

drop trigger if exists rv_loans_guard on public.rv_loans;
create trigger rv_loans_guard before insert or update on public.rv_loans for each row execute function public.rv_loan_guard();

-- ───────────── Simpan kegiatan dan daftar hadir (baru bila p_id null) ─────────────
-- p_attendees: [{"member": "<uuid anggota>", "hours": 4}, ...]; hours kosong = lama kegiatan.
create or replace function public.rv_save_event(p_id uuid, p_date date, p_title text, p_location text, p_hours numeric, p_note text, p_attendees jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  eid uuid;
  it jsonb;
  h numeric;
begin
  if me is null then raise exception 'Harus login' using hint = 'auth'; end if;
  if p_date is null or p_date < current_date - 730 or p_date > current_date + 366 then raise exception 'Tanggal tidak valid' using hint = 'rvDate'; end if;
  if coalesce(btrim(p_title), '') = '' then raise exception 'Nama kegiatan wajib diisi' using hint = 'rvTitle'; end if;
  if p_hours is null or p_hours < 0 or p_hours > 240 then raise exception 'Jam tidak valid' using hint = 'wasteAmount'; end if;
  if p_attendees is not null and (jsonb_typeof(p_attendees) <> 'array' or jsonb_array_length(p_attendees) > 1000) then
    raise exception 'Daftar hadir tidak valid' using hint = 'wasteAmount';
  end if;

  if p_id is null then
    insert into public.rv_events (owner_id, date, title, location, hours, note)
      values (me, p_date, left(btrim(p_title), 160), left(coalesce(btrim(p_location), ''), 120), round(p_hours, 2), left(coalesce(btrim(p_note), ''), 1000))
      returning id into eid;
  else
    update public.rv_events set date = p_date, title = left(btrim(p_title), 160), location = left(coalesce(btrim(p_location), ''), 120),
      hours = round(p_hours, 2), note = left(coalesce(btrim(p_note), ''), 1000)
      where id = p_id and owner_id = me returning id into eid;
    if eid is null then raise exception 'Kegiatan tidak ditemukan' using hint = 'notFound'; end if;
    delete from public.rv_attendance where event_id = eid;
  end if;

  for it in select * from jsonb_array_elements(coalesce(p_attendees, '[]'::jsonb)) loop
    if not exists (select 1 from public.rv_members where id = (it->>'member')::uuid and owner_id = me) then
      raise exception 'Anggota tidak ditemukan' using hint = 'notFound';
    end if;
    h := round(coalesce((it->>'hours')::numeric, p_hours), 2);
    if h < 0 or h > 240 then raise exception 'Jam tidak valid' using hint = 'wasteAmount'; end if;
    insert into public.rv_attendance (event_id, member_id, owner_id, hours) values (eid, (it->>'member')::uuid, me, h)
      on conflict (event_id, member_id) do update set hours = excluded.hours;
  end loop;
  return eid;
end $$;

create or replace function public.rv_delete_event(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Harus login' using hint = 'auth'; end if;
  delete from public.rv_events where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'Kegiatan tidak ditemukan' using hint = 'notFound'; end if;
end $$;

revoke execute on function public.rv_save_event(uuid, date, text, text, numeric, text, jsonb) from public, anon;
revoke execute on function public.rv_delete_event(uuid) from public, anon;
grant execute on function public.rv_save_event(uuid, date, text, text, numeric, text, jsonb) to authenticated;
grant execute on function public.rv_delete_event(uuid) to authenticated;

notify pgrst, 'reload schema';
