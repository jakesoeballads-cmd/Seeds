-- Tahap 30: pengaman input tambahan (hasil uji ketahanan input, 21 Des 2026).
-- Buku kerja menulis langsung ke Supabase dari browser, jadi batas di formulir bisa dilewati.
-- Batasan di database ini yang benar-benar menjaga data.
--
-- 1. Nama profil: formulir membatasi 80 huruf, database belum. Batas 120 (longgar untuk nama dari
--    akun Google). Nama lebih panjang bisa merusak tampilan kartu, pesan, dan halaman member.
-- 2. Tanggal di 30 tabel buku kerja: belum ada batas, jadi salah ketik tahun (mis. 0202 atau 20266)
--    ikut tersimpan dan mengacaukan laporan bulanan. Dibatasi tahun 2000 sampai 2100.
--
-- NOT VALID: hanya berlaku untuk data baru/diubah, data lama tidak diperiksa sehingga skrip ini
-- tidak gagal karena data lama. Aman dijalankan ulang.

alter table public.profiles drop constraint if exists profiles_full_name_len;
alter table public.profiles add constraint profiles_full_name_len
  check (full_name is null or char_length(full_name) <= 120) not valid;

alter table public.waste_deposits drop constraint if exists waste_deposits_date_range;
alter table public.waste_deposits add constraint waste_deposits_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.waste_payouts drop constraint if exists waste_payouts_date_range;
alter table public.waste_payouts add constraint waste_payouts_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.shop_restocks drop constraint if exists shop_restocks_date_range;
alter table public.shop_restocks add constraint shop_restocks_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.shop_sales drop constraint if exists shop_sales_date_range;
alter table public.shop_sales add constraint shop_sales_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.adw_activities drop constraint if exists adw_activities_date_range;
alter table public.adw_activities add constraint adw_activities_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.adw_records drop constraint if exists adw_records_date_range;
alter table public.adw_records add constraint adw_records_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.pk_actions drop constraint if exists pk_actions_date_range;
alter table public.pk_actions add constraint pk_actions_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.pk_outputs drop constraint if exists pk_outputs_date_range;
alter table public.pk_outputs add constraint pk_outputs_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.rv_events drop constraint if exists rv_events_date_range;
alter table public.rv_events add constraint rv_events_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.rv_cash drop constraint if exists rv_cash_date_range;
alter table public.rv_cash add constraint rv_cash_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.kop_savings drop constraint if exists kop_savings_date_range;
alter table public.kop_savings add constraint kop_savings_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.kop_loans drop constraint if exists kop_loans_date_range;
alter table public.kop_loans add constraint kop_loans_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.kop_repayments drop constraint if exists kop_repayments_date_range;
alter table public.kop_repayments add constraint kop_repayments_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.kop_ledger drop constraint if exists kop_ledger_date_range;
alter table public.kop_ledger add constraint kop_ledger_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.kb_activities drop constraint if exists kb_activities_date_range;
alter table public.kb_activities add constraint kb_activities_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.og_inputs drop constraint if exists og_inputs_date_range;
alter table public.og_inputs add constraint og_inputs_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.og_sales drop constraint if exists og_sales_date_range;
alter table public.og_sales add constraint og_sales_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.kt_plantings drop constraint if exists kt_plantings_date_range;
alter table public.kt_plantings add constraint kt_plantings_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.kt_checks drop constraint if exists kt_checks_date_range;
alter table public.kt_checks add constraint kt_checks_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.kt_yields drop constraint if exists kt_yields_date_range;
alter table public.kt_yields add constraint kt_yields_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.kt_activities drop constraint if exists kt_activities_date_range;
alter table public.kt_activities add constraint kt_activities_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.lb_moves drop constraint if exists lb_moves_date_range;
alter table public.lb_moves add constraint lb_moves_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.lb_repays drop constraint if exists lb_repays_date_range;
alter table public.lb_repays add constraint lb_repays_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.fb_out drop constraint if exists fb_out_date_range;
alter table public.fb_out add constraint fb_out_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.ps_batches drop constraint if exists ps_batches_ready_on_range;
alter table public.ps_batches add constraint ps_batches_ready_on_range check (ready_on between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.ps_moves drop constraint if exists ps_moves_date_range;
alter table public.ps_moves add constraint ps_moves_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.sg_cleanups drop constraint if exists sg_cleanups_date_range;
alter table public.sg_cleanups add constraint sg_cleanups_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.sg_checks drop constraint if exists sg_checks_date_range;
alter table public.sg_checks add constraint sg_checks_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.et_readings drop constraint if exists et_readings_date_range;
alter table public.et_readings add constraint et_readings_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;
alter table public.et_maint drop constraint if exists et_maint_date_range;
alter table public.et_maint add constraint et_maint_date_range check (date between date '2000-01-01' and date '2100-12-31') not valid;

-- Cek setelah dijalankan (harus 31 baris):
-- select conrelid::regclass, conname from pg_constraint where conname like '%\_range' or conname = 'profiles_full_name_len';
