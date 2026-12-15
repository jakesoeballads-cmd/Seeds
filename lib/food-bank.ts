/**
 * Buku food bank: modul dashboard untuk food bank dan food rescue.
 * Donatur dan penerima, pangan yang diselamatkan per kategori, penyaluran (kg, porsi, jiwa), dan pangan tidak layak salur.
 * Tabel dan aturan database ada di supabase/tahap26-food-bank.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku food bank di dashboard. */
export const FB_FIELDS = ['food_bank'];

export const DONOR_KINDS = ['restoran', 'hotel', 'ritel', 'pasar', 'petani', 'katering', 'acara', 'perorangan', 'lainnya'] as const;
export const RECIPIENT_KINDS = ['keluarga', 'panti', 'posyandu', 'sekolah', 'komunitas', 'dapur_umum', 'lainnya'] as const;
export const FB_CATEGORIES = ['sayur_buah', 'roti_kue', 'siap_saji', 'bahan_pokok', 'protein', 'susu', 'kemasan', 'lainnya'] as const;
export const FATES = ['salur', 'kompos', 'pakan', 'buang'] as const;
export type FbCategory = (typeof FB_CATEGORIES)[number];

export type FbDonor = { id: string; name: string; kind: (typeof DONOR_KINDS)[number]; phone: string; address: string; active: boolean };
export type FbRecipient = { id: string; name: string; kind: (typeof RECIPIENT_KINDS)[number]; people: number; phone: string; address: string; active: boolean };
export type FbIn = { id: string; date: string; donor_id: string | null; category: FbCategory; kg: number; best_before: string | null; note: string; created_at: string };
export type FbOut = {
  id: string;
  date: string;
  fate: (typeof FATES)[number];
  recipient_id: string | null;
  category: FbCategory;
  kg: number;
  portions: number;
  people: number;
  note: string;
  created_at: string;
};

export function isMissingFbTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /fb_|schema cache/i.test(error.message ?? '');
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Stok per kategori: masuk − keluar (disalurkan maupun tidak layak). */
export function stockByCategory(ins: FbIn[], outs: FbOut[]) {
  const s: Record<string, number> = {};
  for (const i of ins) s[i.category] = r2((s[i.category] ?? 0) + Number(i.kg));
  for (const o of outs) s[o.category] = r2((s[o.category] ?? 0) - Number(o.kg));
  return s;
}

/** Pangan masuk yang batas amannya hari ini atau besok (atau sudah lewat), di kategori yang masih ada stoknya. */
export function urgent(ins: FbIn[], stock: Record<string, number>, today: string) {
  const d = new Date(today + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  const tomorrow = d.toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() - 8);
  const weekAgo = d.toISOString().slice(0, 10);
  return ins
    .filter((i) => i.best_before && i.best_before <= tomorrow && i.date >= weekAgo && (stock[i.category] ?? 0) > 0)
    .sort((a, b) => (a.best_before! < b.best_before! ? -1 : 1));
}

/** Rekap satu periode: diselamatkan, disalurkan, porsi, jiwa, tidak layak per tujuan, per kategori, donatur, penerima, per bulan. */
export function summarizeFb(f: { start: string; end: string }, ins: FbIn[], outs: FbOut[]) {
  const inR = (d: string) => d >= f.start && d < f.end;
  const cats: Record<string, { inKg: number; outKg: number; wasteKg: number }> = {};
  const cat = (c: string) => (cats[c] ??= { inKg: 0, outKg: 0, wasteKg: 0 });
  const donors: Record<string, { kg: number; n: number }> = {};
  const recipients: Record<string, { kg: number; portions: number; n: number }> = {};
  const waste: Record<string, number> = { kompos: 0, pakan: 0, buang: 0 };
  const months: number[] = Array(12).fill(0);
  let rescued = 0;
  let distributed = 0;
  let portions = 0;
  let people = 0;
  let pickups = 0;
  for (const i of ins) {
    if (!inR(i.date)) continue;
    rescued += Number(i.kg);
    pickups += 1;
    cat(i.category).inKg = r2(cat(i.category).inKg + Number(i.kg));
    months[Number(i.date.slice(5, 7)) - 1] += Number(i.kg);
    if (i.donor_id) {
      const d = (donors[i.donor_id] ??= { kg: 0, n: 0 });
      d.kg = r2(d.kg + Number(i.kg));
      d.n += 1;
    }
  }
  for (const o of outs) {
    if (!inR(o.date)) continue;
    if (o.fate === 'salur') {
      distributed += Number(o.kg);
      portions += o.portions;
      people += o.people;
      cat(o.category).outKg = r2(cat(o.category).outKg + Number(o.kg));
      if (o.recipient_id) {
        const r = (recipients[o.recipient_id] ??= { kg: 0, portions: 0, n: 0 });
        r.kg = r2(r.kg + Number(o.kg));
        r.portions += o.portions;
        r.n += 1;
      }
    } else {
      waste[o.fate] = r2(waste[o.fate] + Number(o.kg));
      cat(o.category).wasteKg = r2(cat(o.category).wasteKg + Number(o.kg));
    }
  }
  const wasteKg = r2(waste.kompos + waste.pakan + waste.buang);
  const handled = distributed + wasteKg;
  return {
    rescued: r2(rescued),
    pickups,
    distributed: r2(distributed),
    portions,
    people,
    waste,
    wasteKg,
    /** Persen pangan keluar yang sampai ke manusia. */
    toPeoplePct: handled ? Math.round((distributed / handled) * 100) : null,
    /** Persen pangan keluar yang tidak berakhir di tempat sampah (manusia, kompos, pakan). */
    divertedPct: handled ? Math.round(((handled - waste.buang) / handled) * 100) : null,
    cats,
    donors,
    recipients,
    months: months.map(r2),
  };
}
