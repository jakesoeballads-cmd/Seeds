-- Benih tahap 7: kategori entitas ekologi (sektor + bidang) di profil, dan pencarian /cari.
-- Jalankan SETELAH tahap4-profil.sql: SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang (memakai "if not exists" / "or replace" / drop dulu).

-- ───────────── Kolom baru di profiles (tabel ini memang publik) ─────────────
-- entity_sector: siapa (pemerintah, badan usaha, UMKM, nirlaba, kampanye/branding). Opsional.
-- entity_fields: apa yang dikerjakan di lapangan (bank sampah, persemaian, ...). Opsional, paling banyak 5.
alter table public.profiles add column if not exists entity_sector text;
alter table public.profiles add column if not exists entity_fields text[] not null default '{}';

alter table public.profiles drop constraint if exists profiles_entity_sector_check;
alter table public.profiles add constraint profiles_entity_sector_check
  check (entity_sector is null or entity_sector in ('pemerintah', 'badan_usaha', 'umkm', 'nirlaba', 'kampanye'));

alter table public.profiles drop constraint if exists profiles_entity_fields_check;
alter table public.profiles add constraint profiles_entity_fields_check
  check (
    cardinality(entity_fields) <= 5
    and entity_fields <@ array[
      'bank_sampah', 'tps3r', 'pengepul', 'daur_ulang', 'kompos_maggot', 'upcycling',
      'urban_farming', 'organik', 'kth_agroforestri', 'toko_curah', 'food_bank',
      'persemaian', 'perhutanan_sosial', 'mangrove_terumbu', 'pokmaswas', 'satwa',
      'sungai_pantai', 'embung', 'energi_terbarukan',
      'zero_waste', 'ekowisata', 'koperasi_bumdes', 'produk_lokal', 'thrift_repair',
      'adiwiyata', 'proklim', 'relawan'
    ]::text[]
  );

create index if not exists profiles_entity_sector_idx on public.profiles (entity_sector);
create index if not exists profiles_entity_fields_idx on public.profiles using gin (entity_fields);

-- ───────────── Pencarian entitas untuk halaman /cari ─────────────
-- Hanya profil yang mengisi sektor atau bidang, dan tidak dikunci. Saldo tidak pernah ikut.
create or replace function public.cari_entitas(p_q text default null, p_sector text default null, p_field text default null)
returns table (
  id uuid, full_name text, avatar_url text, member_type text,
  entity_sector text, entity_fields text[], city text, activity_count int
)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.avatar_url, p.member_type, p.entity_sector, p.entity_fields, d.city,
    (select count(*)::int from public.activities a where a.owner_id = p.id)
  from public.profiles p
  left join public.profile_details d on d.user_id = p.id
  where not coalesce(d.is_private, false)
    and (p.entity_sector is not null or cardinality(p.entity_fields) > 0)
    and (p_sector is null or p.entity_sector = p_sector)
    and (p_field is null or p_field = any (p.entity_fields))
    and (
      coalesce(btrim(p_q), '') = ''
      or p.full_name ilike '%' || btrim(p_q) || '%'
      or d.city ilike '%' || btrim(p_q) || '%'
    )
  order by (select count(*) from public.activities a where a.owner_id = p.id) desc, p.full_name
  limit 60;
$$;

revoke all on function public.cari_entitas(text, text, text) from public;
grant execute on function public.cari_entitas(text, text, text) to anon, authenticated;
