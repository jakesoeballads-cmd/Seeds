-- Tahap 21: batas jumlah file per akun di storage.
-- Jenis file sudah dibatasi di bucket (schema.sql, tahap4); avatar maks 1 MB.
-- Ini menambah batas jumlah supaya satu akun tidak bisa menghabiskan kuota penyimpanan.
-- Admin tidak dibatasi (mengunggah atas nama komunitas). Aman dijalankan ulang.

-- Foto kegiatan dikompres di browser (1600 px WebP, ±300–400 KB), jadi 2 MB sudah longgar.
update storage.buckets set file_size_limit = 2097152 where id = 'activity-photos';

-- Hitung file milik pengguna yang login di satu bucket. SECURITY DEFINER karena
-- pengguna tidak punya izin SELECT atas storage.objects di bucket publik.
create or replace function public.my_storage_count(p_bucket text)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from storage.objects
  where bucket_id = p_bucket and (storage.foldername(name))[1] = auth.uid()::text;
$$;
revoke execute on function public.my_storage_count(text) from public, anon;
grant execute on function public.my_storage_count(text) to authenticated;

drop policy if exists "unggah foto ke folder sendiri" on storage.objects;
create policy "unggah foto ke folder sendiri" on storage.objects for insert to authenticated with check (
  bucket_id = 'activity-photos' and (storage.foldername(name))[1] = auth.uid()::text
  and (public.is_admin() or public.my_storage_count('activity-photos') < 50)
);

drop policy if exists "unggah foto profil sendiri" on storage.objects;
create policy "unggah foto profil sendiri" on storage.objects for insert to authenticated with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  and public.my_storage_count('avatars') < 5
);

-- Foto yang dicopot saat edit kegiatan dihapus dari storage oleh pemiliknya.
-- remove() di Supabase Storage butuh izin SELECT selain DELETE, jadi pemilik boleh
-- "melihat" baris file di foldernya sendiri. File tetap publik lewat URL seperti biasa.
drop policy if exists "lihat foto sendiri" on storage.objects;
create policy "lihat foto sendiri" on storage.objects for select to authenticated using (
  bucket_id = 'activity-photos' and (storage.foldername(name))[1] = auth.uid()::text
);
