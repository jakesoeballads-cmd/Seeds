-- Benih tahap 10: pencatat jam kerja untuk web developer.
-- Hanya member yang dijadikan developer oleh admin yang bisa mencatat jam kerja di /jam-kerja.
-- Developer hanya melihat catatannya sendiri. Admin melihat catatan semua developer.
-- Jalankan setelah tahap3-admin.sql (memakai tabel admins dan fungsi is_admin).
-- Jalankan: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── Daftar developer ─────────────
create table if not exists public.developers (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.developers enable row level security;
revoke all on public.developers from anon;
revoke insert, update, delete on public.developers from authenticated;
grant select on public.developers to authenticated;

drop policy if exists "lihat status developer sendiri" on public.developers;
create policy "lihat status developer sendiri" on public.developers for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Apakah pengguna yang sedang masuk adalah developer.
create or replace function public.is_developer()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.developers where user_id = auth.uid());
$$;

revoke execute on function public.is_developer() from public, anon;
grant execute on function public.is_developer() to authenticated;

-- Admin menjadikan member developer lewat email akunnya.
create or replace function public.admin_add_developer(p_email text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang bisa melakukan ini.' using hint = 'admin';
  end if;
  select u.id into v_id from auth.users u
   join public.profiles p on p.id = u.id
   where lower(u.email) = lower(trim(p_email));
  if v_id is null then
    raise exception 'Member dengan email ini tidak ditemukan.' using hint = 'notFound';
  end if;
  insert into public.developers (user_id) values (v_id) on conflict do nothing;
  return v_id;
end;
$$;

-- Admin mencabut status developer. Catatan jam kerjanya tetap disimpan.
create or replace function public.admin_remove_developer(p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang bisa melakukan ini.' using hint = 'admin';
  end if;
  delete from public.developers where user_id = p_user_id;
end;
$$;

revoke execute on function public.admin_add_developer(text) from public, anon;
revoke execute on function public.admin_remove_developer(uuid) from public, anon;
grant execute on function public.admin_add_developer(text) to authenticated;
grant execute on function public.admin_remove_developer(uuid) to authenticated;

-- ───────────── Catatan jam kerja ─────────────
-- ended_at kosong = timer sedang berjalan. manual = diisi atau diubah sendiri (bukan dari timer).
create table if not exists public.work_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  note text not null default '',
  manual boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint work_logs_order check (ended_at is null or ended_at > started_at),
  constraint work_logs_max check (ended_at is null or ended_at - started_at <= interval '16 hours'),
  constraint work_logs_note check (char_length(note) <= 500)
);

create index if not exists work_logs_user_idx on public.work_logs (user_id, started_at desc);
create index if not exists work_logs_started_idx on public.work_logs (started_at desc);
-- Satu developer hanya punya satu timer berjalan.
create unique index if not exists work_logs_one_running on public.work_logs (user_id) where ended_at is null;

-- Menjaga data: waktu timer diambil dari server, catatan tidak boleh di masa depan,
-- dan catatan yang diisi atau diubah sendiri ditandai manual.
create or replace function public.work_logs_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    if new.ended_at is null then
      new.started_at := now();
      new.manual := false;
    else
      new.manual := true;
    end if;
  else
    new.user_id := old.user_id;
    new.created_at := old.created_at;
    new.manual := old.manual
      or new.started_at is distinct from old.started_at
      or (old.ended_at is not null and new.ended_at is distinct from old.ended_at);
  end if;
  new.updated_at := now();
  if new.started_at > now() + interval '5 minutes' or new.ended_at > now() + interval '5 minutes' then
    raise exception 'Waktu tidak boleh di masa depan.' using hint = 'workFuture';
  end if;
  return new;
end;
$$;

drop trigger if exists work_logs_guard on public.work_logs;
create trigger work_logs_guard before insert or update on public.work_logs
  for each row execute function public.work_logs_guard();

alter table public.work_logs enable row level security;
revoke all on public.work_logs from anon;
grant select, insert, update, delete on public.work_logs to authenticated;

drop policy if exists "developer membaca jam kerjanya" on public.work_logs;
create policy "developer membaca jam kerjanya" on public.work_logs for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "developer mencatat jam kerja" on public.work_logs;
create policy "developer mencatat jam kerja" on public.work_logs for insert to authenticated
  with check (user_id = auth.uid() and public.is_developer());

drop policy if exists "developer mengubah jam kerjanya" on public.work_logs;
create policy "developer mengubah jam kerjanya" on public.work_logs for update to authenticated
  using (user_id = auth.uid() and public.is_developer())
  with check (user_id = auth.uid());

drop policy if exists "developer menghapus jam kerjanya" on public.work_logs;
create policy "developer menghapus jam kerjanya" on public.work_logs for delete to authenticated
  using (user_id = auth.uid() and public.is_developer());

-- Menghentikan timer yang sedang berjalan dengan jam server.
create or replace function public.work_stop()
returns public.work_logs language plpgsql security invoker set search_path = public as $$
declare
  v_row public.work_logs;
begin
  update public.work_logs
     set ended_at = least(now(), started_at + interval '16 hours')
   where user_id = auth.uid() and ended_at is null
  returning * into v_row;
  if not found then
    raise exception 'Tidak ada timer yang berjalan.' using hint = 'notFound';
  end if;
  return v_row;
end;
$$;

revoke execute on function public.work_stop() from public, anon;
grant execute on function public.work_stop() to authenticated;

-- Menjadikan diri sendiri developer (opsional, ganti emailnya), mis. bila admin juga ikut mengerjakan:
--   select public.admin_add_developer('email-kamu@contoh.com');
