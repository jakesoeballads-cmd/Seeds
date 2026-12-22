-- Dua akun: A (penyerang) dan B (korban). Koperasi menulis langsung ke tabel, jadi yang diuji policy RLS.
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000000', 'a@uji'), ('bbbbbbbb-0000-0000-0000-000000000000', 'b@uji') on conflict do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000000', false);
insert into public.kop_settings default values;
insert into public.kop_members (name, joined) values ('Anggota B', current_date);
select set_config('uji.anggota', (select id::text from public.kop_members), false);
insert into public.kop_savings (member_id, date, kind, amount) values (current_setting('uji.anggota')::uuid, current_date, 'pokok', 100000);
insert into public.kop_loans (member_id, date, principal, rate, months) values (current_setting('uji.anggota')::uuid, current_date, 500000, 1, 5);
select set_config('uji.pinjaman', (select id::text from public.kop_loans), false);
insert into public.kop_repayments (loan_id, date, amount) values (current_setting('uji.pinjaman')::uuid, current_date, 105000);
insert into public.kop_units (name) values ('Toko desa B');
select set_config('uji.unit', (select id::text from public.kop_units), false);
insert into public.kop_ledger (unit_id, date, direction, amount) values (current_setting('uji.unit')::uuid, current_date, 'pendapatan', 50000);

-- A punya koperasi sendiri.
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000000', false);
insert into public.kop_members (name, joined) values ('Anggota A', current_date);
insert into public.kop_savings (member_id, date, kind, amount) select id, current_date, 'pokok', 100000 from public.kop_members;

select pg_temp.harus((select count(*) from public.kop_settings) = 0, 'A tidak melihat pengaturan koperasi B');
select pg_temp.harus((select count(*) from public.kop_members) = 1, 'A hanya melihat anggotanya sendiri');
select pg_temp.harus((select count(*) from public.kop_savings) = 1, 'A hanya melihat simpanannya sendiri');
select pg_temp.harus((select count(*) from public.kop_loans) = 0, 'A tidak melihat pinjaman B');
select pg_temp.harus((select count(*) from public.kop_repayments) = 0, 'A tidak melihat angsuran B');
select pg_temp.harus((select count(*) from public.kop_units) = 0, 'A tidak melihat unit usaha B');
select pg_temp.harus((select count(*) from public.kop_ledger) = 0, 'A tidak melihat buku usaha B');
with u as (update public.kop_loans set principal = 1 returning 1) select pg_temp.harus((select count(*) from u) = 0, 'A tidak bisa mengubah pinjaman B');
with u as (update public.kop_settings set loan_rate = 10 returning 1) select pg_temp.harus((select count(*) from u) = 0, 'A tidak bisa mengubah bunga koperasi B');
with d as (delete from public.kop_ledger returning 1) select pg_temp.harus((select count(*) from d) = 0, 'A tidak bisa menghapus buku usaha B');
select pg_temp.harus_gagal($$insert into public.kop_savings (member_id, date, kind, direction, amount) values ('$$ || current_setting('uji.anggota') || $$', current_date, 'pokok', 'tarik', 100000)$$, 'A menarik simpanan anggota B');
select pg_temp.harus_gagal($$insert into public.kop_savings (member_id, date, kind, amount) values ('$$ || current_setting('uji.anggota') || $$', current_date, 'sukarela', 1)$$, 'A menyetor ke simpanan anggota B');
select pg_temp.harus_gagal($$insert into public.kop_loans (member_id, date, principal, rate, months) values ('$$ || current_setting('uji.anggota') || $$', current_date, 1000, 1, 1)$$, 'A membuat pinjaman atas nama anggota B');
select pg_temp.harus_gagal($$insert into public.kop_repayments (loan_id, date, amount) values ('$$ || current_setting('uji.pinjaman') || $$', current_date, 1)$$, 'A mencatat angsuran di pinjaman B');
select pg_temp.harus_gagal($$insert into public.kop_ledger (unit_id, date, direction, amount) values ('$$ || current_setting('uji.unit') || $$', current_date, 'biaya', 1)$$, 'A menulis biaya ke unit usaha B');
select pg_temp.harus_gagal($$update public.kop_savings set member_id = '$$ || current_setting('uji.anggota') || $$'$$, 'A memindahkan simpanannya ke anggota B');
select pg_temp.harus_gagal($$insert into public.kop_members (owner_id, name) values ('bbbbbbbb-0000-0000-0000-000000000000', 'Sisipan')$$, 'A menyisipkan anggota ke koperasi B');

reset role; set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.harus_gagal('select count(*) from public.kop_savings', 'anon membaca simpanan');

reset role;
select pg_temp.harus(
  (select count(*) from public.kop_members where owner_id = 'bbbbbbbb-0000-0000-0000-000000000000') = 1
  and (select principal from public.kop_loans) = 500000
  and (select loan_rate from public.kop_settings) = 1
  and (select count(*) from public.kop_ledger) = 1
  and (select count(*) from public.kop_savings where owner_id = 'bbbbbbbb-0000-0000-0000-000000000000') = 1,
  'data koperasi B utuh');
