/**
 * Buku kampung iklim: modul dashboard untuk lokasi Program Kampung Iklim (ProKlim).
 * Tabel ada di supabase/tahap17-proklim.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku kampung iklim di dashboard. */
export const PK_FIELDS = ['proklim'];

/** Komponen ProKlim: adaptasi, mitigasi, dan kelembagaan. */
export const PK_ADAPTATION = ['banjir_kekeringan_longsor', 'ketahanan_pangan', 'pesisir', 'penyakit_iklim'] as const;
export const PK_MITIGATION = ['sampah_limbah', 'energi', 'pertanian_rendah_emisi', 'tutupan_vegetasi', 'kebakaran_lahan'] as const;
export const PK_COMPONENTS = [...PK_ADAPTATION, ...PK_MITIGATION, 'kelembagaan'] as const;
export type PkComponent = (typeof PK_COMPONENTS)[number];
export const pkGroupOf = (c: string) => ((PK_ADAPTATION as readonly string[]).includes(c) ? 'adaptasi' : (PK_MITIGATION as readonly string[]).includes(c) ? 'mitigasi' : 'kelembagaan');

export const PK_GROUP_KINDS = ['kelompok_tani', 'kelompok_wanita_tani', 'bank_sampah', 'pkk', 'karang_taruna', 'lembaga_adat', 'lainnya'] as const;

export const PK_INDICATORS = ['pohon', 'biopori', 'sumur_resapan', 'tandon_air', 'sampah_dikelola', 'kompos', 'pekarangan', 'panel_surya', 'biogas', 'ipal'] as const;
export type PkIndicator = (typeof PK_INDICATORS)[number];
export const PK_UNIT: Record<PkIndicator, string> = {
  pohon: 'batang',
  biopori: 'lubang',
  sumur_resapan: 'unit',
  tandon_air: 'unit',
  sampah_dikelola: 'kg',
  kompos: 'kg',
  pekarangan: 'm²',
  panel_surya: 'Wp',
  biogas: 'unit',
  ipal: 'unit',
};

export type PkGroup = { id: string; name: string; kind: (typeof PK_GROUP_KINDS)[number]; leader: string; phone: string; members: number; active: boolean };
export type PkAction = {
  id: string;
  date: string;
  title: string;
  component: PkComponent;
  location: string;
  group_id: string | null;
  participants: number;
  funding: string;
  description: string;
  evidence_url: string;
  created_at: string;
};
export type PkOutput = { id: string; date: string; indicator: PkIndicator; quantity: number; location: string; note: string; created_at: string };

export function isMissingPkTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /pk_|schema cache/i.test(error.message ?? '');
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export type PkReport = {
  actions: number;
  participants: number;
  byComponent: Record<string, number>;
  /** Komponen adaptasi/mitigasi yang sudah punya minimal satu aksi. */
  covered: { adaptasi: number; mitigasi: number };
  totals: Record<string, number>;
  byGroup: Record<string, number>;
  locations: { location: string; actions: number }[];
  funding: { funding: string; actions: number }[];
};

/** Rekap aksi dan capaian dalam satu periode. */
export function summarizePk(actions: PkAction[], outputs: PkOutput[]): PkReport {
  const byComponent: Record<string, number> = {};
  const byGroup: Record<string, number> = {};
  const loc = new Map<string, number>();
  const fund = new Map<string, number>();
  for (const a of actions) {
    byComponent[a.component] = (byComponent[a.component] ?? 0) + 1;
    if (a.group_id) byGroup[a.group_id] = (byGroup[a.group_id] ?? 0) + 1;
    const l = a.location.trim();
    if (l) loc.set(l, (loc.get(l) ?? 0) + 1);
    const f = a.funding.trim();
    if (f) fund.set(f, (fund.get(f) ?? 0) + 1);
  }
  const totals: Record<string, number> = {};
  for (const o of outputs) totals[o.indicator] = r2((totals[o.indicator] ?? 0) + Number(o.quantity));
  const sortMap = <K extends string>(m: Map<string, number>, key: K) =>
    [...m.entries()].map(([k, n]) => ({ [key]: k, actions: n }) as Record<K, string> & { actions: number }).sort((a, b) => b.actions - a.actions || String(a[key]).localeCompare(String(b[key])));
  return {
    actions: actions.length,
    participants: actions.reduce((s, a) => s + a.participants, 0),
    byComponent,
    covered: {
      adaptasi: PK_ADAPTATION.filter((c) => byComponent[c]).length,
      mitigasi: PK_MITIGATION.filter((c) => byComponent[c]).length,
    },
    totals,
    byGroup,
    locations: sortMap(loc, 'location'),
    funding: sortMap(fund, 'funding'),
  };
}
