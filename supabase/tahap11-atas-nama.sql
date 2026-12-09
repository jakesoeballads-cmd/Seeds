-- Benih tahap 11: admin memasang kegiatan atas nama komunitas.
-- Jalankan SETELAH semua file sebelumnya (urutan ada di README): SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.
--
-- Kegiatan dengan org_contact terisi = dipasang admin atas nama penyelenggara yang belum punya akun.
-- Pendaftaran tidak lewat Benih: halaman kegiatan menampilkan kontak penyelenggara (WhatsApp, email,
-- atau tautan) sebagai ganti tombol "Ikuti kegiatan".

alter table public.activities add column if not exists org_contact text
  check (org_contact is null or char_length(org_contact) between 3 and 200);

-- Hanya admin yang boleh mengisi kontak penyelenggara. Kebijakan "restrictive" berlaku di atas kebijakan
-- yang sudah ada, jadi kebijakan lama tidak perlu diubah dan tetap aman bila schema.sql dijalankan ulang.
drop policy if exists "kontak penyelenggara hanya admin (buat)" on public.activities;
create policy "kontak penyelenggara hanya admin (buat)" on public.activities as restrictive
  for insert to authenticated with check (org_contact is null or public.is_admin());

drop policy if exists "kontak penyelenggara hanya admin (ubah)" on public.activities;
create policy "kontak penyelenggara hanya admin (ubah)" on public.activities as restrictive
  for update to authenticated using (true) with check (org_contact is null or public.is_admin());

-- Kegiatan atas nama tidak menerima pendaftaran lewat Benih.
drop policy if exists "tidak daftar ke kegiatan atas nama" on public.participants;
create policy "tidak daftar ke kegiatan atas nama" on public.participants as restrictive
  for insert to authenticated with check (
    not exists (select 1 from public.activities a where a.id = activity_id and a.org_contact is not null)
  );
