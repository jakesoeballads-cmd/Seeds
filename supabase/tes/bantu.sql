-- Fungsi bantu tes (hilang otomatis saat sesi selesai).
create function pg_temp.harus_gagal(sql text, label text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'BOCOR: % berhasil padahal harus ditolak', label;
exception when others then
  if sqlerrm like 'BOCOR:%' then raise; end if;
  raise notice 'ok ditolak: % (%)', label, sqlerrm;
end $$;
create function pg_temp.harus(cond boolean, label text) returns void language plpgsql as $$
begin if not cond then raise exception 'BOCOR: %', label; end if; raise notice 'ok: %', label; end $$;
