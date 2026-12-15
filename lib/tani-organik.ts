/**
 * Buku tani organik: modul dashboard untuk petani, kelompok tani, dan toko organik yang menjual hasil sendiri.
 * Fokus pada catatan yang diminta saat inspeksi PAMOR/PGS atau LSO: lahan dan masa konversi, sertifikat,
 * input dan asalnya, panen per kode lot, dan penjualan per lot (ketertelusuran).
 * Tabel dan aturan database ada di supabase/tahap23-tani-organik.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku tani organik di dashboard. */
export const OG_FIELDS = ['organik'];

export const LAND_STATUSES = ['konversi', 'organik', 'non_organik'] as const;
export const CERT_SCHEMES = ['pamor', 'lso', 'internasional', 'lainnya'] as const;
export const INPUT_KINDS = ['pupuk', 'pestisida', 'benih', 'pembenah', 'lainnya'] as const;
export const INPUT_SOURCES = ['buat_sendiri', 'beli'] as const;
export const INPUT_UNITS = ['kg', 'liter', 'gram', 'ml', 'karung', 'pcs'] as const;
export const SALE_CHANNELS = ['toko', 'pasar', 'langsung', 'online', 'lainnya'] as const;

/** Saran isian (tetap bebas). */
export const CROP_SUGGEST_OG = ['Beras organik', 'Beras merah', 'Sayur campur', 'Bayam', 'Kangkung', 'Sawi', 'Selada', 'Wortel', 'Kentang', 'Tomat', 'Cabai', 'Bawang merah', 'Jagung', 'Kopi', 'Kakao', 'Madu', 'Telur', 'Jahe', 'Kunyit'];
export const INPUT_SUGGEST = ['Pupuk kandang', 'Kompos', 'Bokashi', 'POC (pupuk organik cair)', 'MOL (mikroorganisme lokal)', 'Pestisida nabati daun mimba', 'Agens hayati Trichoderma', 'Kapur dolomit', 'Arang sekam', 'Benih lokal'];

/** Hari sebelum habis berlaku untuk memberi peringatan sertifikat. */
export const CERT_WARN_DAYS = 60;

export type OgLand = { id: string; name: string; area_m2: number; status: (typeof LAND_STATUSES)[number]; conversion_start: string | null; location: string; active: boolean; note: string };
export type OgCert = { id: string; scheme: (typeof CERT_SCHEMES)[number]; body: string; number: string; issued: string | null; expires: string | null; scope: string };
export type OgInput = {
  id: string;
  date: string;
  land_id: string | null;
  kind: (typeof INPUT_KINDS)[number];
  product: string;
  source: (typeof INPUT_SOURCES)[number];
  supplier: string;
  quantity: number;
  unit: (typeof INPUT_UNITS)[number];
  allowed: boolean;
  note: string;
  created_at: string;
};
export type OgLot = { id: string; code: string; land_id: string | null; crop: string; date: string; kg: number; grade: string; note: string; created_at: string };
export type OgSale = { id: string; lot_id: string; date: string; buyer: string; channel: (typeof SALE_CHANNELS)[number]; kg: number; amount: number; note: string; created_at: string };

export function isMissingOgTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /og_|schema cache/i.test(error.message ?? '');
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Rapikan nama komoditas agar "beras organik " dan "Beras Organik" dihitung sama. */
export function normalizeCropOg(s: string) {
  const t = s.trim().replace(/\s+/g, ' ');
  return t ? t[0].toLocaleUpperCase('id-ID') + t.slice(1).toLocaleLowerCase('id-ID') : '';
}

/**
 * Kode lot usulan: 3 huruf komoditas + tanggal (YYMMDD) + nomor urut, misalnya BER-261215-1.
 * Nomor urut dinaikkan sampai tidak bentrok dengan kode yang sudah ada.
 */
export function suggestLotCode(crop: string, date: string, existing: Iterable<string>) {
  const letters = crop
    .normalize('NFD')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X');
  const base = `${letters}-${date.slice(2, 4)}${date.slice(5, 7)}${date.slice(8, 10)}`;
  const taken = new Set([...existing].map((c) => c.toUpperCase()));
  let n = 1;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** Terjual dan sisa per lot. */
export function lotBalances(lots: OgLot[], sales: OgSale[]) {
  const sold: Record<string, number> = {};
  for (const s of sales) sold[s.lot_id] = r2((sold[s.lot_id] ?? 0) + Number(s.kg));
  const out: Record<string, { sold: number; left: number }> = {};
  for (const l of lots) out[l.id] = { sold: sold[l.id] ?? 0, left: r2(Number(l.kg) - (sold[l.id] ?? 0)) };
  return out;
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

/** Status sertifikat pada `today`: habis, segera habis (≤ CERT_WARN_DAYS hari), berlaku, atau tanpa tanggal habis. */
export function certStatus(c: Pick<OgCert, 'expires'>, today: string): { state: 'expired' | 'soon' | 'ok' | 'open'; days: number } {
  if (!c.expires) return { state: 'open', days: 0 };
  const days = daysBetween(today, c.expires);
  return { state: days < 0 ? 'expired' : days <= CERT_WARN_DAYS ? 'soon' : 'ok', days };
}

/** Lama masa konversi berjalan, dalam bulan penuh. */
export function conversionMonths(start: string | null, today: string) {
  if (!start || start > today) return 0;
  const [y1, m1, d1] = start.split('-').map(Number);
  const [y2, m2, d2] = today.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}

/** Rekap satu periode: panen per komoditas, terjual, saluran, input (buatan sendiri vs beli, yang tidak sesuai standar), per bulan. */
export function summarizeOg(f: { start: string; end: string }, lots: OgLot[], sales: OgSale[], inputs: OgInput[]) {
  const inR = (d: string) => d >= f.start && d < f.end;
  const crops = new Map<string, { crop: string; lots: number; kg: number; soldKg: number; amount: number }>();
  const lotCrop = new Map(lots.map((l) => [l.id, normalizeCropOg(l.crop)]));
  const months: number[] = Array(12).fill(0);
  let kg = 0;
  for (const l of lots) {
    if (!inR(l.date)) continue;
    const name = normalizeCropOg(l.crop);
    const c = crops.get(name) ?? { crop: name, lots: 0, kg: 0, soldKg: 0, amount: 0 };
    c.lots += 1;
    c.kg = r2(c.kg + Number(l.kg));
    crops.set(name, c);
    kg += Number(l.kg);
    months[Number(l.date.slice(5, 7)) - 1] += Number(l.kg);
  }
  const channels: Record<string, { kg: number; amount: number }> = {};
  const buyers = new Set<string>();
  let soldKg = 0;
  let amount = 0;
  for (const s of sales) {
    if (!inR(s.date)) continue;
    const name = lotCrop.get(s.lot_id) ?? '?';
    const c = crops.get(name) ?? { crop: name, lots: 0, kg: 0, soldKg: 0, amount: 0 };
    c.soldKg = r2(c.soldKg + Number(s.kg));
    c.amount += Number(s.amount);
    crops.set(name, c);
    const ch = (channels[s.channel] ??= { kg: 0, amount: 0 });
    ch.kg = r2(ch.kg + Number(s.kg));
    ch.amount += Number(s.amount);
    if (s.buyer.trim()) buyers.add(s.buyer.trim().toLocaleLowerCase('id-ID'));
    soldKg += Number(s.kg);
    amount += Number(s.amount);
  }
  const inputKinds: Record<string, { n: number; own: number }> = {};
  const notAllowed: OgInput[] = [];
  for (const i of inputs) {
    if (!inR(i.date)) continue;
    const x = (inputKinds[i.kind] ??= { n: 0, own: 0 });
    x.n += 1;
    if (i.source === 'buat_sendiri') x.own += 1;
    if (!i.allowed) notAllowed.push(i);
  }
  const nInputs = Object.values(inputKinds).reduce((a, x) => a + x.n, 0);
  const nOwn = Object.values(inputKinds).reduce((a, x) => a + x.own, 0);
  return {
    kg: r2(kg),
    soldKg: r2(soldKg),
    amount,
    buyers: buyers.size,
    crops: [...crops.values()].sort((a, b) => b.kg - a.kg),
    channels,
    months: months.map(r2),
    inputKinds,
    nInputs,
    ownShare: nInputs ? Math.round((nOwn / nInputs) * 100) : 0,
    notAllowed,
  };
}
