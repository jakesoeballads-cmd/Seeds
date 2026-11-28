/**
 * Kategori entitas di bidang ekologi, untuk halaman /cari dan profil member.
 * Dua sumbu: sektor (siapa) dan bidang (apa yang dikerjakan di lapangan).
 * Kunci harus sama dengan supabase/tahap7-kategori-entitas.sql.
 */
export const ENTITY_SECTORS = ['pemerintah', 'badan_usaha', 'umkm', 'nirlaba', 'kampanye'] as const;
export type EntitySector = (typeof ENTITY_SECTORS)[number];

export const FIELD_GROUPS = [
  { key: 'sampah', fields: ['bank_sampah', 'tps3r', 'pengepul', 'daur_ulang', 'kompos_maggot', 'upcycling'] },
  { key: 'pangan', fields: ['urban_farming', 'organik', 'kth_agroforestri', 'toko_curah', 'food_bank'] },
  { key: 'hutan', fields: ['persemaian', 'perhutanan_sosial', 'mangrove_terumbu', 'pokmaswas', 'satwa'] },
  { key: 'air_energi', fields: ['sungai_pantai', 'embung', 'energi_terbarukan'] },
  { key: 'ekonomi', fields: ['zero_waste', 'ekowisata', 'koperasi_bumdes', 'produk_lokal', 'thrift_repair'] },
  { key: 'edukasi', fields: ['adiwiyata', 'proklim', 'relawan'] },
] as const;

export type EntityField = (typeof FIELD_GROUPS)[number]['fields'][number];
export const ENTITY_FIELDS: readonly string[] = FIELD_GROUPS.flatMap((g) => g.fields);
/** Paling banyak bidang yang boleh dipilih satu member. */
export const MAX_FIELDS = 5;

export const isSector = (v: unknown): v is EntitySector => typeof v === 'string' && (ENTITY_SECTORS as readonly string[]).includes(v);
export const isField = (v: unknown): v is EntityField => typeof v === 'string' && ENTITY_FIELDS.includes(v);
export const groupOf = (field: string) => FIELD_GROUPS.find((g) => (g.fields as readonly string[]).includes(field));

/** Satu baris hasil pencarian entitas (profil yang tidak dikunci). */
export type EntityResult = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  member_type: string | null;
  entity_sector: string | null;
  entity_fields: string[];
  city: string | null;
  activity_count: number;
};
