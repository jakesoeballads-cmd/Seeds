/**
 * Buku kebun komunitas: modul dashboard untuk kebun komunitas dan urban farming.
 * Tabel dan aturan database ada di supabase/tahap22-kebun-komunitas.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku kebun komunitas di dashboard. */
export const KB_FIELDS = ['urban_farming'];

export const PLOT_KINDS = ['bersama', 'kavling', 'pembibitan', 'kolam', 'kompos'] as const;
export const PLANT_UNITS = ['bibit', 'gram_benih', 'batang', 'polybag', 'ekor'] as const;
export const PLANT_STATUSES = ['tumbuh', 'panen', 'selesai', 'gagal'] as const;
export const HARVEST_USES = ['dibagi', 'dijual', 'donasi', 'konsumsi'] as const;
export const ACT_KINDS = ['siram', 'pupuk', 'kompos_masuk', 'kompos_jadi', 'semai', 'hama', 'gotong_royong', 'pelatihan', 'lainnya'] as const;

/** Satuan untuk kolom jumlah di perawatan; null = tidak ada jumlah. */
export const ACT_UNIT: Record<(typeof ACT_KINDS)[number], string | null> = {
  siram: 'liter',
  pupuk: 'kg',
  kompos_masuk: 'kg',
  kompos_jadi: 'kg',
  semai: 'bibit',
  hama: null,
  gotong_royong: null,
  pelatihan: null,
  lainnya: null,
};

/** Saran komoditas yang umum di kebun kota Indonesia (isian tetap bebas). */
export const CROP_SUGGEST = ['Kangkung', 'Bayam', 'Sawi', 'Pakcoy', 'Selada', 'Cabai', 'Tomat', 'Terong', 'Kacang panjang', 'Timun', 'Jahe', 'Kunyit', 'Serai', 'Daun bawang', 'Seledri', 'Pepaya', 'Pisang', 'Singkong', 'Ubi', 'Lele', 'Nila', 'Telur ayam'];

export type KbMember = { id: string; name: string; phone: string; joined: string | null; active: boolean };
export type KbPlot = { id: string; name: string; kind: (typeof PLOT_KINDS)[number]; area_m2: number; member_id: string | null; active: boolean; note: string };
export type KbPlanting = {
  id: string;
  plot_id: string | null;
  crop: string;
  date: string;
  quantity: number;
  unit: (typeof PLANT_UNITS)[number];
  expected_harvest: string | null;
  status: (typeof PLANT_STATUSES)[number];
  note: string;
  created_at: string;
};
export type KbHarvest = {
  id: string;
  plot_id: string | null;
  planting_id: string | null;
  crop: string;
  date: string;
  kg: number;
  use: (typeof HARVEST_USES)[number];
  amount: number;
  recipient: string;
  note: string;
  created_at: string;
};
export type KbActivity = {
  id: string;
  date: string;
  kind: (typeof ACT_KINDS)[number];
  plot_id: string | null;
  quantity: number;
  participants: number;
  hours: number;
  note: string;
  created_at: string;
};

export function isMissingKbTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /kb_|schema cache/i.test(error.message ?? '');
}

/** Rapikan nama komoditas agar "kangkung " dan "Kangkung" dihitung sama. */
export function normalizeCrop(s: string) {
  const t = s.trim().replace(/\s+/g, ' ');
  return t ? t[0].toLocaleUpperCase('id-ID') + t.slice(1).toLocaleLowerCase('id-ID') : '';
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Tanaman yang masih tumbuh dan perkiraan panennya dalam `days` hari (termasuk yang sudah lewat). */
export function upcomingHarvests(plantings: KbPlanting[], today: string, days = 14) {
  const d = new Date(today + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  const until = d.toISOString().slice(0, 10);
  return plantings
    .filter((p) => p.status === 'tumbuh' && p.expected_harvest && p.expected_harvest <= until)
    .sort((a, b) => (a.expected_harvest! < b.expected_harvest! ? -1 : a.expected_harvest! > b.expected_harvest! ? 1 : 0));
}

/** Tanaman yang sedang tumbuh per bedeng. */
export function cropsByPlot(plantings: KbPlanting[]) {
  const m: Record<string, KbPlanting[]> = {};
  for (const p of plantings) if (p.plot_id && (p.status === 'tumbuh' || p.status === 'panen')) (m[p.plot_id] ??= []).push(p);
  return m;
}

/** Rekap satu periode: panen per komoditas dan pemakaian, penjualan, kompos, air, jam kerja, per bulan. */
export function summarizeKb(f: { start: string; end: string }, harvests: KbHarvest[], activities: KbActivity[]) {
  const inR = (d: string) => d >= f.start && d < f.end;
  const crops = new Map<string, { crop: string; kg: number; amount: number; times: number }>();
  const byUse: Record<string, number> = { dibagi: 0, dijual: 0, donasi: 0, konsumsi: 0 };
  const months: number[] = Array(12).fill(0);
  let kg = 0;
  let sales = 0;
  for (const h of harvests) {
    if (!inR(h.date)) continue;
    const name = normalizeCrop(h.crop);
    const c = crops.get(name) ?? { crop: name, kg: 0, amount: 0, times: 0 };
    c.kg = r2(c.kg + Number(h.kg));
    c.amount += h.amount;
    c.times += 1;
    crops.set(name, c);
    byUse[h.use] = r2((byUse[h.use] ?? 0) + Number(h.kg));
    kg += Number(h.kg);
    sales += h.amount;
    months[Number(h.date.slice(5, 7)) - 1] += Number(h.kg);
  }
  const act: Record<string, { n: number; qty: number }> = {};
  let personHours = 0;
  for (const a of activities) {
    if (!inR(a.date)) continue;
    const x = (act[a.kind] ??= { n: 0, qty: 0 });
    x.n += 1;
    x.qty = r2(x.qty + Number(a.quantity));
    personHours += Number(a.hours) * Math.max(1, a.participants);
  }
  return {
    kg: r2(kg),
    sales,
    byUse,
    crops: [...crops.values()].sort((a, b) => b.kg - a.kg),
    months: months.map(r2),
    act,
    organicIn: act.kompos_masuk?.qty ?? 0,
    compost: act.kompos_jadi?.qty ?? 0,
    water: act.siram?.qty ?? 0,
    personHours: r2(personHours),
  };
}
