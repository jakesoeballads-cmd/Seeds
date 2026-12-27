-- Relawan dan servis & sewa.
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000000', 'a@uji'), ('bbbbbbbb-0000-0000-0000-000000000000', 'b@uji') on conflict do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000000', false);
insert into public.rv_members (name) values ('Relawan B');
insert into public.rv_items (name) values ('Tenda B');
insert into public.rv_cash (date, direction, category, amount) values (current_date, 'masuk', 'iuran', 50000);
select set_config('uji.relawan', (select id::text from public.rv_members), false);
select set_config('uji.alat', (select id::text from public.rv_items), false);
select set_config('uji.acara', public.rv_save_event(null, current_date, 'Bersih kali B', '', 3, '', jsonb_build_array(jsonb_build_object('member', current_setting('uji.relawan'))))::text, false);
insert into public.srv_rent_items (name) values ('Kursi B');
select set_config('uji.barang', (select id::text from public.srv_rent_items), false);
insert into public.srv_repairs (received, customer, item) values (current_date, 'Pelanggan B', 'Radio');
insert into public.srv_thrift (date_in, name) values (current_date, 'Jaket B');

select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000000', false);
select pg_temp.harus((select count(*) from public.rv_members) + (select count(*) from public.rv_events) + (select count(*) from public.rv_attendance) + (select count(*) from public.rv_items) + (select count(*) from public.rv_cash) = 0, 'A tidak melihat data relawan B');
select pg_temp.harus((select count(*) from public.srv_repairs) + (select count(*) from public.srv_rent_items) + (select count(*) from public.srv_rentals) + (select count(*) from public.srv_thrift) = 0, 'A tidak melihat data servis & sewa B');
with u as (update public.rv_cash set amount = 1 returning 1) select pg_temp.harus((select count(*) from u) = 0, 'A tidak bisa mengubah kas relawan B');
with d as (delete from public.srv_thrift returning 1) select pg_temp.harus((select count(*) from d) = 0, 'A tidak bisa menghapus barang thrift B');
select pg_temp.harus_gagal($$insert into public.rv_loans (item_id, borrower) values ('$$ || current_setting('uji.alat') || $$', 'A')$$, 'A meminjam alat B');
select pg_temp.harus_gagal($$insert into public.srv_rentals (item_id, customer, start_date, due_date) values ('$$ || current_setting('uji.barang') || $$', 'A', current_date, current_date + 1)$$, 'A menyewakan barang B');
select pg_temp.harus_gagal($$select public.rv_save_event(null, current_date, 'Acara A', '', 1, '', '[{"member":"$$ || current_setting('uji.relawan') || $$"}]')$$, 'A mencatat kehadiran relawan B');
select pg_temp.harus_gagal($$select public.rv_save_event('$$ || current_setting('uji.acara') || $$', current_date, 'Diubah', '', 1, '', '[]')$$, 'A mengubah acara B');
select pg_temp.harus_gagal($$select public.rv_delete_event('$$ || current_setting('uji.acara') || $$')$$, 'A menghapus acara B');

reset role; set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.harus_gagal('select count(*) from public.rv_cash', 'anon membaca kas relawan');

reset role;
select pg_temp.harus(
  (select amount from public.rv_cash) = 50000
  and (select title from public.rv_events) = 'Bersih kali B'
  and (select count(*) from public.rv_attendance) = 1
  and (select count(*) from public.srv_thrift) = 1,
  'data relawan dan servis B utuh');
