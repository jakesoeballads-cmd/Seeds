-- Adiwiyata, proklim, kebun, tani organik, KTH, sungai & pantai, energi: semua menulis langsung ke tabel.
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000000', 'a@uji'), ('bbbbbbbb-0000-0000-0000-000000000000', 'b@uji') on conflict do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000000', false);
insert into public.adw_members (name) values ('Guru B');
insert into public.adw_records (date, kind, quantity) values (current_date, 'kompos', 5);
insert into public.pk_groups (name) values ('Kelompok B');
insert into public.pk_outputs (date, indicator, quantity) values (current_date, 'pohon', 10);
insert into public.kb_plots (name) values ('Petak B');
insert into public.kb_harvests (crop, date, kg) values ('Bayam', current_date, 3);
insert into public.og_lands (name) values ('Lahan B');
insert into public.og_lots (code, crop, date, kg) values ('L-B', 'Beras', current_date, 100);
select set_config('uji.og', (select id::text from public.og_lots), false);
insert into public.kt_plots (name) values ('Petak hutan B');
insert into public.kt_plantings (date, species, count) values (current_date, 'Sengon', 100);
select set_config('uji.kt', (select id::text from public.kt_plantings), false);
insert into public.sg_sites (name) values ('Kali B');
select set_config('uji.sg', (select id::text from public.sg_sites), false);
insert into public.sg_cleanups (site_id, date) values (current_setting('uji.sg')::uuid, current_date);
select set_config('uji.sgc', (select id::text from public.sg_cleanups), false);
insert into public.et_units (name) values ('Panel surya B');
select set_config('uji.et', (select id::text from public.et_units), false);

select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000000', false);
select pg_temp.harus((select count(*) from public.adw_members) + (select count(*) from public.adw_records) = 0, 'A tidak melihat adiwiyata B');
select pg_temp.harus((select count(*) from public.pk_groups) + (select count(*) from public.pk_outputs) = 0, 'A tidak melihat proklim B');
select pg_temp.harus((select count(*) from public.kb_plots) + (select count(*) from public.kb_harvests) = 0, 'A tidak melihat kebun B');
select pg_temp.harus((select count(*) from public.og_lands) + (select count(*) from public.og_lots) = 0, 'A tidak melihat tani organik B');
select pg_temp.harus((select count(*) from public.kt_plots) + (select count(*) from public.kt_plantings) = 0, 'A tidak melihat KTH B');
select pg_temp.harus((select count(*) from public.sg_sites) + (select count(*) from public.sg_cleanups) = 0, 'A tidak melihat sungai & pantai B');
select pg_temp.harus((select count(*) from public.et_units) = 0, 'A tidak melihat energi B');
with u as (update public.kb_harvests set kg = 0 returning 1) select pg_temp.harus((select count(*) from u) = 0, 'A tidak bisa mengubah panen kebun B');
with d as (delete from public.pk_outputs returning 1) select pg_temp.harus((select count(*) from d) = 0, 'A tidak bisa menghapus capaian proklim B');
select pg_temp.harus_gagal($$insert into public.og_sales (lot_id, date, kg) values ('$$ || current_setting('uji.og') || $$', current_date, 1)$$, 'A menjual lot organik B');
select pg_temp.harus_gagal($$insert into public.kt_checks (planting_id, date, alive) values ('$$ || current_setting('uji.kt') || $$', current_date, 0)$$, 'A mencatat pemeriksaan tanaman B');
select pg_temp.harus_gagal($$insert into public.sg_cleanups (site_id, date) values ('$$ || current_setting('uji.sg') || $$', current_date)$$, 'A mencatat aksi bersih di lokasi B');
select pg_temp.harus_gagal($$insert into public.sg_waste (cleanup_id, category, kg) values ('$$ || current_setting('uji.sgc') || $$', 'plastik', 1)$$, 'A menambah sampah ke aksi bersih B');
select pg_temp.harus_gagal($$insert into public.et_readings (unit_id, date, amount) values ('$$ || current_setting('uji.et') || $$', current_date, 1)$$, 'A mencatat produksi energi unit B');
select pg_temp.harus_gagal($$insert into public.adw_members (owner_id, name) values ('bbbbbbbb-0000-0000-0000-000000000000', 'Sisipan')$$, 'A menyisipkan warga sekolah ke adiwiyata B');

reset role;
select pg_temp.harus(
  (select kg from public.kb_harvests) = 3 and (select count(*) from public.pk_outputs) = 1
  and (select count(*) from public.og_sales) + (select count(*) from public.kt_checks) + (select count(*) from public.sg_waste) + (select count(*) from public.et_readings) = 0
  and (select count(*) from public.adw_members) = 1,
  'data tujuh buku B utuh');
