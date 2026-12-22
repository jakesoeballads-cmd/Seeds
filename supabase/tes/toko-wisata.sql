-- Toko hijau dan wisata hijau: transaksi hanya lewat fungsi, jadi yang diuji policy dan pemeriksaan pemilik di fungsi.
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000000', 'a@uji'), ('bbbbbbbb-0000-0000-0000-000000000000', 'b@uji') on conflict do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000000', false);
insert into public.shop_suppliers (name) values ('Pemasok B');
insert into public.shop_products (name, price) values ('Sabun curah B', 5000);
select set_config('uji.pemasok', (select id::text from public.shop_suppliers), false);
select set_config('uji.produk', (select id::text from public.shop_products), false);
select public.shop_record_restock(current_setting('uji.produk')::uuid, current_date, 10, 30000, '');
select set_config('uji.jual', public.shop_record_sale(current_date, 'tunai', '', jsonb_build_array(jsonb_build_object('product', current_setting('uji.produk'), 'qty', 2)))::text, false);
insert into public.eco_packages (name, price) values ('Susur hutan B', 50000);
insert into public.eco_partners (name) values ('Pemandu B');
select set_config('uji.paket', (select id::text from public.eco_packages), false);
select set_config('uji.mitra', (select id::text from public.eco_partners), false);
select set_config('uji.pesan', public.eco_save_booking(null, current_setting('uji.paket')::uuid, current_date + 7, 'Tamu B', '0812', '', 2, null, 'dipesan', false, '', 0, 0, 0, '[]'::jsonb)::text, false);

select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000000', false);
insert into public.shop_products (name, price) values ('Produk A', 1000);
insert into public.eco_packages (name, price) values ('Paket A', 1000);

-- Toko hijau
select pg_temp.harus((select count(*) from public.shop_suppliers) = 0, 'A tidak melihat pemasok B');
select pg_temp.harus((select count(*) from public.shop_products) = 1, 'A hanya melihat produknya sendiri');
select pg_temp.harus((select count(*) from public.shop_restocks) + (select count(*) from public.shop_sales) + (select count(*) from public.shop_sale_items) = 0, 'A tidak melihat stok masuk dan penjualan B');
with u as (update public.shop_products set price = 1 where name = 'Sabun curah B' returning 1) select pg_temp.harus((select count(*) from u) = 0, 'A tidak bisa mengubah harga produk B');
select pg_temp.harus_gagal($$update public.shop_products set supplier_id = '$$ || current_setting('uji.pemasok') || $$' where name = 'Produk A'$$, 'A memakai pemasok B untuk produknya');
select pg_temp.harus_gagal($$select public.shop_record_restock('$$ || current_setting('uji.produk') || $$', current_date, 1, 0, '')$$, 'A menambah stok produk B');
select pg_temp.harus_gagal($$select public.shop_record_sale(current_date, 'tunai', '', '[{"product":"$$ || current_setting('uji.produk') || $$","qty":1}]')$$, 'A menjual produk B');
select pg_temp.harus_gagal($$select public.shop_delete_entry('sale', '$$ || current_setting('uji.jual') || $$')$$, 'A menghapus penjualan B');
select pg_temp.harus_gagal($$insert into public.shop_sales (date, method) values (current_date, 'tunai')$$, 'A menulis penjualan langsung ke tabel');

-- Wisata hijau
select pg_temp.harus((select count(*) from public.eco_packages) = 1, 'A hanya melihat paket wisatanya sendiri');
select pg_temp.harus((select count(*) from public.eco_partners) + (select count(*) from public.eco_bookings) + (select count(*) from public.eco_booking_shares) = 0, 'A tidak melihat mitra dan pemesanan B');
select pg_temp.harus_gagal($$select public.eco_save_booking(null, '$$ || current_setting('uji.paket') || $$', current_date + 7, 'Tamu A', '', '', 1, null, 'dipesan', false, '', 0, 0, 0, '[]')$$, 'A memesan paket B');
select pg_temp.harus_gagal($$select public.eco_save_booking('$$ || current_setting('uji.pesan') || $$', (select id from public.eco_packages), current_date + 7, 'Diubah', '', '', 1, null, 'dipesan', false, '', 0, 0, 0, '[]')$$, 'A mengubah pemesanan B lewat paketnya sendiri');
select pg_temp.harus_gagal($$select public.eco_save_booking(null, (select id from public.eco_packages), current_date + 7, 'Tamu A', '', '', 1, null, 'dipesan', false, '', 0, 0, 0, '[{"partner":"$$ || current_setting('uji.mitra') || $$","amount":1}]')$$, 'A membagi hasil ke mitra B');
select pg_temp.harus_gagal($$select public.eco_set_booking('$$ || current_setting('uji.pesan') || $$', 'batal', true)$$, 'A membatalkan pemesanan B');
select pg_temp.harus_gagal($$select public.eco_delete_booking('$$ || current_setting('uji.pesan') || $$')$$, 'A menghapus pemesanan B');

reset role; set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.harus_gagal('select count(*) from public.shop_sales', 'anon membaca penjualan');
select pg_temp.harus_gagal('select count(*) from public.eco_bookings', 'anon membaca pemesanan');

reset role;
select pg_temp.harus(
  (select price from public.shop_products where name = 'Sabun curah B') = 5000
  and (select count(*) from public.shop_sales) = 1
  and (select guest_name || status || paid from public.eco_bookings) = 'Tamu Bdipesanfalse',
  'data toko dan wisata B utuh (termasuk setelah A mencoba menghapus pemesanan B)');
