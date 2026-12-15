/**
 * Buku persemaian: modul dashboard untuk persemaian dan pembibitan pohon.
 * Jenis bibit, batch semai (disemai, hidup saat dicek, siap salur), dan bibit keluar (jual, donasi, tanam sendiri, mati).
 * Tabel dan aturan database ada di supabase/tahap27-persemaian.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku persemaian di dashboard. */
export const PS_FIELDS = ['persemaian'];

export const SPECIES_KINDS = ['kayu', 'buah', 'mpts', 'mangrove', 'bambu', 'hias', 'lainnya'] as const;
export const METHODS = ['biji', 'stek', 'cangkok', 'sambung', 'cabutan', 'lainnya'] as const;
export const MOVE_KINDS = ['jual', 'donasi', 'tanam', 'mati'] as const;
export const CAUSES = ['kering', 'hama', 'penyakit', 'cuaca', 'lainnya'] as const;
/** Bibit yang keluar ke penanam (bukan mati). */
export const OUT_KINDS = ['jual', 'donasi', 'tanam'] as const;

export type PsSpecies = { id: string; name: string; latin: string; kind: (typeof SPECIES_KINDS)[number]; price: number; days_ready: number; active: boolean };
export type PsBatch = {
  id: string;
  species_id: string;
  code: string;
  sown: string;
  method: (typeof METHODS)[number];
  sown_qty: number;
  alive: number | null;
  checked_on: string | null;
  ready_on: string | null;
  place: string;
  note: string;
  created_at: string;
};
export type PsMove = {
  id: string;
  batch_id: string;
  date: string;
  kind: (typeof MOVE_KINDS)[number];
  qty: number;
  price: number;
  party: string;
  place: string;
  cause: string;
  note: string;
  created_at: string;
};

export function isMissingPsTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /ps_|schema cache/i.test(error.message ?? '');
}

export function addDaysIso(date: string, n: number) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Stok hidup per batch: hidup saat dicek (atau jumlah semai bila belum dicek) − semua yang keluar. */
export function stockByBatch(batches: PsBatch[], moves: PsMove[]) {
  const s: Record<string, number> = {};
  for (const b of batches) s[b.id] = b.alive ?? b.sown_qty;
  for (const m of moves) if (m.batch_id in s) s[m.batch_id] -= m.qty;
  return s;
}

export type BatchStatus = 'habis' | 'siap' | 'cek' | 'tumbuh';

/**
 * Status batch: habis (stok 0), siap (sudah ditandai siap salur), cek (belum dicek hidup/kecambah),
 * atau tumbuh. `due` = perkiraan siap tanam dari umur jenis bibit; `late` bila sudah lewat dan belum ditandai siap.
 */
export function batchStatus(b: PsBatch, stock: number, daysReady: number, today: string) {
  const due = addDaysIso(b.sown, daysReady);
  const status: BatchStatus = stock <= 0 ? 'habis' : b.ready_on ? 'siap' : b.alive == null ? 'cek' : 'tumbuh';
  return { status, due, late: status !== 'habis' && status !== 'siap' && today >= due };
}

/** Rekap satu periode: disemai, persen hidup, keluar per jenis keluar, pendapatan jual, per jenis bibit, penerima, per bulan. */
export function summarizePs(f: { start: string; end: string }, species: PsSpecies[], batches: PsBatch[], moves: PsMove[]) {
  const inR = (d: string) => d >= f.start && d < f.end;
  const spOf = new Map(batches.map((b) => [b.id, b.species_id]));
  const stock = stockByBatch(batches, moves);
  const per: Record<string, { sown: number; checked: number; alive: number; out: number; dead: number; stock: number }> = {};
  const sp = (id: string) => (per[id] ??= { sown: 0, checked: 0, alive: 0, out: 0, dead: 0, stock: 0 });
  const out: Record<string, number> = { jual: 0, donasi: 0, tanam: 0, mati: 0 };
  const parties: Record<string, { qty: number; n: number }> = {};
  const months: number[] = Array(12).fill(0);
  let sown = 0;
  let batchesN = 0;
  let checkedSown = 0;
  let alive = 0;
  let revenue = 0;
  for (const b of batches) {
    sp(b.species_id).stock += Math.max(0, stock[b.id]);
    if (!inR(b.sown)) continue;
    batchesN += 1;
    sown += b.sown_qty;
    sp(b.species_id).sown += b.sown_qty;
    if (b.alive != null) {
      checkedSown += b.sown_qty;
      alive += b.alive;
      sp(b.species_id).checked += b.sown_qty;
      sp(b.species_id).alive += b.alive;
    }
  }
  for (const m of moves) {
    if (!inR(m.date)) continue;
    out[m.kind] += m.qty;
    const s = spOf.get(m.batch_id);
    if (m.kind === 'mati') {
      if (s) sp(s).dead += m.qty;
      continue;
    }
    if (s) sp(s).out += m.qty;
    months[Number(m.date.slice(5, 7)) - 1] += m.qty;
    if (m.kind === 'jual') revenue += m.qty * m.price;
    const name = m.party.trim();
    if (name) {
      const p = (parties[name] ??= { qty: 0, n: 0 });
      p.qty += m.qty;
      p.n += 1;
    }
  }
  const distributed = out.jual + out.donasi + out.tanam;
  for (const s of species) if (per[s.id] && !per[s.id].sown && !per[s.id].out && !per[s.id].dead && !per[s.id].stock) delete per[s.id];
  return {
    batches: batchesN,
    sown,
    /** Persen hidup/berkecambah dari batch yang sudah dicek. */
    alivePct: checkedSown ? Math.round((alive / checkedSown) * 100) : null,
    distributed,
    out,
    revenue,
    stock: Object.values(stock).reduce((a, n) => a + Math.max(0, n), 0),
    species: per,
    parties,
    months,
  };
}
