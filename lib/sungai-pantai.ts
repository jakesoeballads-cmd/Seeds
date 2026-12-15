/**
 * Buku sungai & pantai: modul dashboard untuk komunitas sungai dan pantai.
 * Lokasi, aksi bersih (relawan, jam kerja, panjang area) dengan sampah per jenis dan tujuannya, dan pemantauan rutin.
 * Tabel dan aturan database ada di supabase/tahap28-sungai-pantai.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku sungai & pantai di dashboard. */
export const SG_FIELDS = ['sungai_pantai'];

export const SITE_KINDS = ['sungai', 'pantai', 'muara', 'danau', 'saluran', 'lainnya'] as const;
export const SG_CATEGORIES = ['plastik', 'botol', 'styrofoam', 'kaca', 'logam', 'kain', 'organik', 'residu', 'b3'] as const;
export const SG_FATES = ['bank_sampah', 'daur_ulang', 'kompos', 'tpa'] as const;
export const COLORS = ['jernih', 'keruh', 'coklat', 'hijau', 'hitam'] as const;
export const TRASH_LEVELS = [0, 1, 2, 3] as const;

export type SgSite = { id: string; name: string; kind: (typeof SITE_KINDS)[number]; area: string; length_m: number; active: boolean };
export type SgCleanup = { id: string; site_id: string; date: string; volunteers: number; hours: number; length_m: number; partner: string; note: string; created_at: string };
export type SgWaste = { id: string; cleanup_id: string; category: (typeof SG_CATEGORIES)[number]; kg: number; fate: (typeof SG_FATES)[number] };
export type SgCheck = { id: string; site_id: string; date: string; color: (typeof COLORS)[number]; smell: boolean; trash: number; ph: number | null; note: string; created_at: string };
export type Health = 'baik' | 'waspada' | 'buruk';

export function isMissingSgTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /sg_|schema cache/i.test(error.message ?? '');
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Total berat dan baris sampah per aksi bersih. */
export function wasteByCleanup(waste: SgWaste[]) {
  const m: Record<string, { kg: number; lines: SgWaste[] }> = {};
  for (const w of waste) {
    const x = (m[w.cleanup_id] ??= { kg: 0, lines: [] });
    x.kg = r2(x.kg + Number(w.kg));
    x.lines.push(w);
  }
  return m;
}

/** Pemantauan terakhir per lokasi (data diurutkan dari yang terbaru atau tidak, keduanya aman). */
export function latestCheck(checks: SgCheck[]) {
  const m: Record<string, SgCheck> = {};
  for (const c of checks) {
    const p = m[c.site_id];
    if (!p || c.date > p.date || (c.date === p.date && c.created_at > p.created_at)) m[c.site_id] = c;
  }
  return m;
}

/**
 * Kondisi sederhana dari satu pemantauan, untuk tanda warna. Bukan uji laboratorium.
 * buruk: air hitam, sampah menumpuk, berbau dan tidak jernih, atau pH di luar 6–9.
 * waspada: air keruh/coklat/hijau, sampah banyak, berbau, atau pH di luar 6,5–8,5.
 */
export function health(c: SgCheck): Health {
  const ph = c.ph == null ? null : Number(c.ph);
  if (c.color === 'hitam' || c.trash >= 3 || (c.smell && c.color !== 'jernih') || (ph != null && (ph < 6 || ph > 9))) return 'buruk';
  if (c.color !== 'jernih' || c.trash === 2 || c.smell || (ph != null && (ph < 6.5 || ph > 8.5))) return 'waspada';
  return 'baik';
}

/** Rekap satu periode: aksi, relawan, jam-orang, panjang, sampah per jenis dan tujuan, per lokasi, per bulan. */
export function summarizeSg(f: { start: string; end: string }, cleanups: SgCleanup[], waste: SgWaste[], checks: SgCheck[]) {
  const inR = (d: string) => d >= f.start && d < f.end;
  const cs = cleanups.filter((c) => inR(c.date));
  const ids = new Set(cs.map((c) => c.id));
  const dateOf = new Map(cs.map((c) => [c.id, c.date]));
  const siteOf = new Map(cs.map((c) => [c.id, c.site_id]));
  const cats: Record<string, number> = {};
  const fates: Record<string, number> = { bank_sampah: 0, daur_ulang: 0, kompos: 0, tpa: 0 };
  const sites: Record<string, { actions: number; kg: number; volunteers: number; checks: number }> = {};
  const site = (id: string) => (sites[id] ??= { actions: 0, kg: 0, volunteers: 0, checks: 0 });
  const months: number[] = Array(12).fill(0);
  let kg = 0;
  for (const w of waste) {
    if (!ids.has(w.cleanup_id)) continue;
    const k = Number(w.kg);
    kg += k;
    cats[w.category] = r2((cats[w.category] ?? 0) + k);
    fates[w.fate] = r2(fates[w.fate] + k);
    months[Number(dateOf.get(w.cleanup_id)!.slice(5, 7)) - 1] += k;
    site(siteOf.get(w.cleanup_id)!).kg = r2(site(siteOf.get(w.cleanup_id)!).kg + k);
  }
  let volunteers = 0;
  let personHours = 0;
  let lengthM = 0;
  for (const c of cs) {
    volunteers += c.volunteers;
    personHours += c.volunteers * Number(c.hours);
    lengthM += c.length_m;
    site(c.site_id).actions += 1;
    site(c.site_id).volunteers += c.volunteers;
  }
  let nChecks = 0;
  for (const c of checks) {
    if (!inR(c.date)) continue;
    nChecks += 1;
    site(c.site_id).checks += 1;
  }
  kg = r2(kg);
  return {
    actions: cs.length,
    volunteers,
    personHours: r2(personHours),
    lengthM,
    kg,
    cats,
    fates,
    /** Persen sampah yang tidak berakhir di TPA (bank sampah, daur ulang, kompos). */
    divertedPct: kg ? Math.round(((kg - fates.tpa) / kg) * 100) : null,
    checks: nChecks,
    sites,
    months: months.map(r2),
  };
}
