-- Benih tahap 9: pengaman penyimpanan pesan.
-- 1. Panjang pesan maksimal 2000 karakter (dipastikan ulang di tabel).
-- 2. Batas kirim anti-spam: maksimal 10 pesan per menit dan 300 pesan per hari per pengirim,
--    dihitung gabungan dari pesan langsung dan percakapan kegiatan.
-- 3. Pesan yang lebih tua dari 2 tahun dihapus otomatis setiap hari pukul 03.00 WIB.
-- Jalankan: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

-- ───────────── 1. Panjang pesan ─────────────
-- Sudah aman: sejak tahap 2 kolom body di kedua tabel punya batas
-- check (char_length(body) between 1 and 2000), dan kotak ketik di aplikasi juga dibatasi 2000.
-- Tidak ada yang perlu diubah di sini.

-- ───────────── 2. Batas kirim ─────────────
create or replace function public.batasi_kirim_pesan()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_menit int;
  v_hari int;
begin
  -- Kunci per pengirim agar dua kiriman bersamaan tidak lolos bersama-sama.
  perform pg_advisory_xact_lock(hashtext('benih_pesan_' || new.sender_id::text));

  select
    (select count(*) from public.direct_messages where sender_id = new.sender_id and created_at > now() - interval '1 minute')
    + (select count(*) from public.activity_messages where sender_id = new.sender_id and created_at > now() - interval '1 minute'),
    (select count(*) from public.direct_messages where sender_id = new.sender_id and created_at > now() - interval '1 day')
    + (select count(*) from public.activity_messages where sender_id = new.sender_id and created_at > now() - interval '1 day')
  into v_menit, v_hari;

  if v_menit >= 10 then
    raise exception 'Terlalu banyak pesan: tunggu sebentar sebelum mengirim lagi' using errcode = 'P0001';
  end if;
  if v_hari >= 300 then
    raise exception 'Terlalu banyak pesan hari ini: coba lagi besok' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.batasi_kirim_pesan() from public;

-- Indeks pengirim untuk percakapan kegiatan (pesan langsung sudah punya).
create index if not exists activity_messages_sender_idx on public.activity_messages (sender_id, created_at desc);

drop trigger if exists batasi_kirim_pesan on public.direct_messages;
create trigger batasi_kirim_pesan before insert on public.direct_messages
  for each row execute function public.batasi_kirim_pesan();

drop trigger if exists batasi_kirim_pesan on public.activity_messages;
create trigger batasi_kirim_pesan before insert on public.activity_messages
  for each row execute function public.batasi_kirim_pesan();

-- ───────────── 3. Hapus otomatis pesan lebih dari 2 tahun ─────────────
create index if not exists direct_messages_created_idx on public.direct_messages (created_at);
create index if not exists activity_messages_created_idx on public.activity_messages (created_at);

create or replace function public.hapus_pesan_lama()
returns void language sql security definer set search_path = public as $$
  delete from public.direct_messages where created_at < now() - interval '2 years';
  delete from public.activity_messages where created_at < now() - interval '2 years';
$$;

revoke all on function public.hapus_pesan_lama() from public, anon, authenticated;

-- pg_cron adalah penjadwal bawaan Supabase.
create extension if not exists pg_cron;

-- Jadwal ulang dengan nama yang sama agar tidak dobel bila file dijalankan lagi.
select cron.unschedule(jobid) from cron.job where jobname = 'benih-hapus-pesan-lama';
-- 20.00 UTC = 03.00 WIB.
select cron.schedule('benih-hapus-pesan-lama', '0 20 * * *', $$select public.hapus_pesan_lama()$$);

-- Langsung bersihkan sekali sekarang.
select public.hapus_pesan_lama();
