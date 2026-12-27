-- Cek menyeluruh untuk semua tabel public, tanpa data.
select pg_temp.harus(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
), 'semua tabel public memakai RLS');

-- Policy yang tidak terikat ke pengguna yang login (auth.uid / is_admin) hanya boleh yang memang publik.
select pg_temp.harus(not exists (
  select 1 from pg_policies
  where schemaname = 'public'
    and coalesce(qual, '') || coalesce(with_check, '') !~ 'auth\.uid\(\)|is_admin\(\)'
    and (tablename, policyname) not in (
      ('activities', 'kegiatan dapat dibaca'),
      ('profiles', 'profil dapat dibaca'),
      ('participants', 'tidak daftar ke kegiatan atas nama')
    )
), 'tidak ada policy baru yang terbuka untuk semua orang');

select pg_temp.harus(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'v'
    and coalesce((select option_value from pg_options_to_table(c.reloptions) where option_name = 'security_invoker'), 'false') <> 'true'
), 'semua view memakai security_invoker');
