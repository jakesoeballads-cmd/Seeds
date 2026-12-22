-- Lumbung pangan, food bank, dan persemaian (stok).
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000000', 'a@uji'), ('bbbbbbbb-0000-0000-0000-000000000000', 'b@uji') on conflict do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000000', false);
insert into public.lb_members (name) values ('Petani B');
insert into public.lb_items (name) values ('Gabah B');
select set_config('uji.lbanggota', (select id::text from public.lb_members), false);
select set_config('uji.lbbarang', (select id::text from public.lb_items), false);
insert into public.lb_moves (item_id, date, kind, qty) values (current_setting('uji.lbbarang')::uuid, current_date, 'panen', 100);
insert into public.lb_loans (member_id, item_id, date, qty) values (current_setting('uji.lbanggota')::uuid, current_setting('uji.lbbarang')::uuid, current_date, 10);
select set_config('uji.lbpinjam', (select id::text from public.lb_loans), false);
insert into public.fb_in (date, category, kg) values (current_date, 'roti_kue', 20);
insert into public.ps_species (name) values ('Mahoni B');
insert into public.ps_batches (species_id, code, sown, sown_qty) select id, 'B-1', current_date, 500 from public.ps_species;
select set_config('uji.bibit', (select id::text from public.ps_batches), false);

select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000000', false);
select pg_temp.harus((select count(*) from public.lb_members) + (select count(*) from public.lb_items) + (select count(*) from public.lb_moves) + (select count(*) from public.lb_loans) = 0, 'A tidak melihat lumbung B');
select pg_temp.harus((select count(*) from public.fb_in) + (select count(*) from public.fb_donors) = 0, 'A tidak melihat food bank B');
select pg_temp.harus((select count(*) from public.ps_species) + (select count(*) from public.ps_batches) = 0, 'A tidak melihat persemaian B');
select pg_temp.harus(public.fb_stock('bbbbbbbb-0000-0000-0000-000000000000', 'roti_kue') = 0, 'A tidak bisa mengintip stok food bank B lewat fb_stock');
select pg_temp.harus(public.lb_stock(current_setting('uji.lbbarang')::uuid) = 0 and public.ps_stock(current_setting('uji.bibit')::uuid) = 0, 'A tidak bisa mengintip stok lumbung dan bibit B');
select pg_temp.harus_gagal($$insert into public.lb_moves (item_id, date, kind, qty) values ('$$ || current_setting('uji.lbbarang') || $$', current_date, 'distribusi', 1)$$, 'A mengeluarkan gabah B');
select pg_temp.harus_gagal($$insert into public.lb_repays (loan_id, date, qty) values ('$$ || current_setting('uji.lbpinjam') || $$', current_date, 1)$$, 'A mencatat pengembalian di pinjaman B');
select pg_temp.harus_gagal($$insert into public.ps_moves (batch_id, date, kind, qty) values ('$$ || current_setting('uji.bibit') || $$', current_date, 'jual', 1)$$, 'A menjual bibit B');
select pg_temp.harus_gagal($$insert into public.fb_in (owner_id, date, category, kg) values ('bbbbbbbb-0000-0000-0000-000000000000', current_date, 'roti_kue', 1)$$, 'A menyisipkan donasi ke food bank B');

reset role;
select pg_temp.harus(
  (select count(*) from public.lb_moves) = 1 and (select count(*) from public.lb_repays) = 0
  and (select count(*) from public.ps_moves) = 0 and (select sum(kg) from public.fb_in) = 20,
  'data lumbung, food bank, dan persemaian B utuh');
