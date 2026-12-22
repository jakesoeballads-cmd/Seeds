-- Dua akun: A (penyerang) dan B (korban).
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000000', 'a@uji'), ('bbbbbbbb-0000-0000-0000-000000000000', 'b@uji') on conflict do nothing;


-- B mengisi bukunya lewat aplikasi (role authenticated).
set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000000', false);
insert into public.waste_types (name, price) values ('Kardus', 2000);
insert into public.waste_customers (code, name, phone) values ('B-01', 'Nasabah B', '0812');
select set_config('uji.tipe', (select id::text from public.waste_types), false);
select set_config('uji.nasabah', (select id::text from public.waste_customers), false);
select set_config('uji.setoran', public.waste_record_deposit(current_setting('uji.nasabah')::uuid, current_date, '', jsonb_build_array(jsonb_build_object('type', current_setting('uji.tipe'), 'qty', 5)))::text, false);
select public.waste_record_payout(current_setting('uji.nasabah')::uuid, current_date, 1000, '');
select pg_temp.harus((select count(*) from public.waste_payouts) = 1, 'B melihat penarikannya sendiri');

-- A mencoba membaca dan mengubah data B.
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000000', false);
select pg_temp.harus((select count(*) from public.waste_types) = 0, 'A tidak melihat jenis sampah B');
select pg_temp.harus((select count(*) from public.waste_customers) = 0, 'A tidak melihat nasabah B');
select pg_temp.harus((select count(*) from public.waste_deposits) = 0, 'A tidak melihat setoran B');
select pg_temp.harus((select count(*) from public.waste_deposit_items) = 0, 'A tidak melihat rincian setoran B');
select pg_temp.harus((select count(*) from public.waste_payouts) = 0, 'A tidak melihat penarikan B');
select pg_temp.harus((select count(*) from public.waste_customer_balances) = 0, 'A tidak melihat saldo nasabah B');
with u as (update public.waste_customers set name = 'diretas' returning 1) select pg_temp.harus((select count(*) from u) = 0, 'A tidak bisa mengubah nasabah B');
with d as (delete from public.waste_types returning 1) select pg_temp.harus((select count(*) from d) = 0, 'A tidak bisa menghapus jenis sampah B');
select pg_temp.harus_gagal($$insert into public.waste_customers (owner_id, code, name) values ('bbbbbbbb-0000-0000-0000-000000000000', 'X', 'Sisipan')$$, 'A menyisipkan nasabah ke buku B');
select pg_temp.harus_gagal($$insert into public.waste_deposits (customer_id) values ('$$ || current_setting('uji.nasabah') || $$')$$, 'A menulis setoran langsung ke tabel');
select pg_temp.harus_gagal($$select public.waste_record_deposit('$$ || current_setting('uji.nasabah') || $$', current_date, '', '[{"type":"$$ || current_setting('uji.tipe') || $$","qty":1}]')$$, 'A mencatat setoran untuk nasabah B');
select pg_temp.harus_gagal($$select public.waste_record_payout('$$ || current_setting('uji.nasabah') || $$', current_date, 1, '')$$, 'A menarik saldo nasabah B');
select pg_temp.harus_gagal($$select public.waste_delete_entry('deposit', '$$ || current_setting('uji.setoran') || $$')$$, 'A menghapus setoran B');

-- Pengunjung tanpa login.
reset role; set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.harus_gagal('select count(*) from public.waste_customers', 'anon membaca nasabah');
select pg_temp.harus_gagal($$select public.waste_record_payout('$$ || current_setting('uji.nasabah') || $$', current_date, 1, '')$$, 'anon menarik saldo');

-- Data B tetap utuh.
reset role;
select pg_temp.harus((select name from public.waste_customers) = 'Nasabah B' and (select count(*) from public.waste_deposits) = 1 and (select count(*) from public.waste_types) = 1, 'data B utuh');
