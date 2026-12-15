/**
 * Buku KTH & agroforestri: modul dashboard untuk kelompok tani hutan (KTH) dan kebun agroforestri.
 * Anggota dan lahan garapan (skema perhutanan sosial), penanaman pohon, cek tumbuh, hasil hutan, kegiatan kelompok.
 * Tabel dan aturan database ada di supabase/tahap24-kth-agroforestri.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku KTH & agroforestri di dashboard. */
export const KT_FIELDS = ['kth_agroforestri'];

export const KT_ROLES = ['ketua', 'sekretaris', 'bendahara', 'anggota'] as const;
/** Skema lahan: HKm, Hutan Desa, HTR, Kemitraan Kehutanan, IPHPS, Hutan Adat, lahan milik, lainnya. */
export const KT_SCHEMES = ['hkm', 'hd', 'htr', 'kemitraan', 'iphps', 'adat', 'milik', 'lainnya'] as const;
export const KT_SOURCES = ['kelompok', 'bantuan', 'beli', 'cabutan'] as const;
export const KT_UNITS = ['kg', 'liter', 'm3', 'batang', 'ikat', 'buah'] as const;
export const KT_ACTS = ['pertemuan', 'patroli', 'pembibitan', 'penanaman', 'pemeliharaan', 'penyuluhan', 'damkar', 'lainnya'] as const;

/** Hari tanpa cek tumbuh sebelum penanaman diingatkan. */
export const CHECK_EVERY_DAYS = 90;

export const SPECIES_SUGGEST = ['Kopi', 'Kakao', 'Durian', 'Alpukat', 'Petai', 'Jengkol', 'Aren', 'Kemiri', 'Cengkeh', 'Pala', 'Kayu manis', 'Nangka', 'Mangga', 'Mahoni', 'Sengon', 'Jati', 'Gaharu', 'Damar', 'Pinus', 'Bambu', 'Mangrove'];
export const PRODUCT_SUGGEST = ['Kopi gelondong', 'Kopi green bean', 'Kakao basah', 'Madu hutan', 'Gula aren', 'Nira', 'Getah pinus', 'Kemiri', 'Cengkeh', 'Pala', 'Kayu manis', 'Durian', 'Petai', 'Rotan', 'Bambu', 'Kayu sengon'];

export type KtMember = { id: string; name: string; phone: string; role: (typeof KT_ROLES)[number]; active: boolean };
export type KtPlot = { id: string; name: string; member_id: string | null; area_ha: number; scheme: (typeof KT_SCHEMES)[number]; location: string; active: boolean; note: string };
export type KtPlanting = { id: string; plot_id: string | null; date: string; species: string; count: number; source: (typeof KT_SOURCES)[number]; note: string; created_at: string };
export type KtCheck = { id: string; planting_id: string; date: string; alive: number; replanted: number; note: string; created_at: string };
export type KtYield = {
  id: string;
  date: string;
  plot_id: string | null;
  member_id: string | null;
  product: string;
  quantity: number;
  unit: (typeof KT_UNITS)[number];
  amount: number;
  buyer: string;
  note: string;
  created_at: string;
};
export type KtActivity = { id: string; date: string; kind: (typeof KT_ACTS)[number]; plot_id: string | null; participants: number; hours: number; seedlings: number; note: string; created_at: string };

export function isMissingKtTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /kt_|schema cache/i.test(error.message ?? '');
}

/** Rapikan nama jenis/produk agar "kopi " dan "Kopi" dihitung sama. */
export function normalizeName(s: string) {
  const t = s.trim().replace(/\s+/g, ' ');
  return t ? t[0].toLocaleUpperCase('id-ID') + t.slice(1).toLocaleLowerCase('id-ID') : '';
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

/** Cek per penanaman, terbaru dulu. */
export function checksByPlanting(checks: KtCheck[]) {
  const m: Record<string, KtCheck[]> = {};
  for (const c of checks) (m[c.planting_id] ??= []).push(c);
  for (const k in m) m[k].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.created_at < b.created_at ? 1 : -1));
  return m;
}

/**
 * Daya hidup satu penanaman: yang hidup pada cek terakhir dibanding yang ditanam + semua sulaman sampai cek itu.
 * null bila belum pernah dicek.
 */
export function survival(p: Pick<KtPlanting, 'count'>, checks: KtCheck[] | undefined) {
  if (!checks || checks.length === 0) return null;
  const last = checks[0];
  const planted = p.count + checks.filter((c) => c.date <= last.date).reduce((a, c) => a + c.replanted, 0);
  return { alive: last.alive, planted, pct: planted ? Math.round((last.alive / planted) * 100) : 0, date: last.date };
}

/** Penanaman yang perlu dicek: belum dicek sejak tanam atau cek terakhir lebih dari CHECK_EVERY_DAYS hari, dan sudah ditanam ≥ 30 hari. */
export function dueChecks(plantings: KtPlanting[], byPlanting: Record<string, KtCheck[]>, today: string) {
  return plantings
    .filter((p) => {
      if (daysBetween(p.date, today) < 30) return false;
      const c = byPlanting[p.id];
      if (c?.length && c[0].alive === 0) return false;
      const last = c?.[0]?.date ?? p.date;
      return daysBetween(last, today) > CHECK_EVERY_DAYS || !c?.length;
    })
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Rekap satu periode: pohon ditanam per jenis dan daya hidupnya, hasil hutan per produk dan anggota, kegiatan, per bulan. */
export function summarizeKt(
  f: { start: string; end: string },
  plantings: KtPlanting[],
  checks: KtCheck[],
  yields: KtYield[],
  activities: KtActivity[],
) {
  const inR = (d: string) => d >= f.start && d < f.end;
  const byP = checksByPlanting(checks);
  const species = new Map<string, { species: string; planted: number; checkedPlanted: number; alive: number }>();
  const months: number[] = Array(12).fill(0);
  let trees = 0;
  let checkedPlanted = 0;
  let alive = 0;
  for (const p of plantings) {
    if (!inR(p.date)) continue;
    const name = normalizeName(p.species);
    const s = species.get(name) ?? { species: name, planted: 0, checkedPlanted: 0, alive: 0 };
    s.planted += p.count;
    const sv = survival(p, byP[p.id]);
    if (sv) {
      s.checkedPlanted += sv.planted;
      s.alive += sv.alive;
      checkedPlanted += sv.planted;
      alive += sv.alive;
    }
    species.set(name, s);
    trees += p.count;
    months[Number(p.date.slice(5, 7)) - 1] += p.count;
  }
  const products = new Map<string, { product: string; unit: string; qty: number; amount: number; n: number }>();
  const members: Record<string, { qty: number; amount: number; n: number }> = {};
  let amount = 0;
  for (const y of yields) {
    if (!inR(y.date)) continue;
    const key = normalizeName(y.product) + '|' + y.unit;
    const x = products.get(key) ?? { product: normalizeName(y.product), unit: y.unit, qty: 0, amount: 0, n: 0 };
    x.qty = r2(x.qty + Number(y.quantity));
    x.amount += Number(y.amount);
    x.n += 1;
    products.set(key, x);
    if (y.member_id) {
      const m = (members[y.member_id] ??= { qty: 0, amount: 0, n: 0 });
      m.amount += Number(y.amount);
      m.n += 1;
    }
    amount += Number(y.amount);
  }
  const acts: Record<string, { n: number; people: number; personHours: number }> = {};
  let seedlings = 0;
  let personHours = 0;
  for (const a of activities) {
    if (!inR(a.date)) continue;
    const x = (acts[a.kind] ??= { n: 0, people: 0, personHours: 0 });
    x.n += 1;
    x.people += a.participants;
    const ph = Number(a.hours) * Math.max(1, a.participants);
    x.personHours = r2(x.personHours + ph);
    personHours += ph;
    seedlings += a.seedlings;
  }
  return {
    trees,
    survivalPct: checkedPlanted ? Math.round((alive / checkedPlanted) * 100) : null,
    alive,
    species: [...species.values()].sort((a, b) => b.planted - a.planted),
    months,
    products: [...products.values()].sort((a, b) => b.amount - a.amount || b.n - a.n),
    members,
    amount,
    acts,
    seedlings,
    personHours: r2(personHours),
  };
}
