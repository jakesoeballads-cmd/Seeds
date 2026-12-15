/**
 * Buku lumbung pangan: modul dashboard untuk lumbung pangan desa/komunitas.
 * Stok per jenis pangan, mutasi masuk/keluar, anggota, dan pinjaman pangan yang dikembalikan dalam bentuk pangan + jasa.
 * Tabel dan aturan database ada di supabase/tahap25-lumbung-pangan.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku lumbung pangan di dashboard. */
export const LB_FIELDS = ['toko_curah'];

export const LB_UNITS = ['kg', 'liter', 'karung', 'pcs'] as const;
export const MOVE_IN = ['setor', 'panen', 'bantuan', 'beli'] as const;
export const MOVE_OUT = ['distribusi', 'jual', 'susut'] as const;
export const MOVE_KINDS = [...MOVE_IN, ...MOVE_OUT] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];

/** Contoh jenis pangan untuk memulai. Cadangan minimal hanya perkiraan, pengelola menyesuaikan. */
export const ITEM_TEMPLATE: { name: string; unit: (typeof LB_UNITS)[number]; min_stock: number }[] = [
  { name: 'Gabah kering giling', unit: 'kg', min_stock: 1000 },
  { name: 'Beras', unit: 'kg', min_stock: 300 },
  { name: 'Jagung pipil', unit: 'kg', min_stock: 200 },
  { name: 'Minyak goreng', unit: 'liter', min_stock: 20 },
];

export type LbMember = { id: string; name: string; phone: string; address: string; active: boolean };
export type LbItem = { id: string; name: string; unit: (typeof LB_UNITS)[number]; min_stock: number; active: boolean };
export type LbMove = {
  id: string;
  item_id: string;
  date: string;
  kind: MoveKind;
  qty: number;
  member_id: string | null;
  party: string;
  households: number;
  amount: number;
  note: string;
  created_at: string;
};
export type LbLoan = { id: string; member_id: string; item_id: string; date: string; qty: number; fee_pct: number; due: string | null; note: string; created_at: string };
export type LbRepay = { id: string; loan_id: string; date: string; qty: number; note: string; created_at: string };

export function isMissingLbTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /lb_|schema cache/i.test(error.message ?? '');
}

const r2 = (n: number) => Math.round(n * 100) / 100;
export const isIn = (k: MoveKind) => (MOVE_IN as readonly string[]).includes(k);

/** Stok per jenis pangan dari semua mutasi, pinjaman, dan pengembalian. */
export function stockByItem(moves: LbMove[], loans: LbLoan[], repays: LbRepay[]) {
  const s: Record<string, number> = {};
  for (const m of moves) s[m.item_id] = r2((s[m.item_id] ?? 0) + (isIn(m.kind) ? 1 : -1) * Number(m.qty));
  const loanItem = new Map(loans.map((l) => [l.id, l.item_id]));
  for (const l of loans) s[l.item_id] = r2((s[l.item_id] ?? 0) - Number(l.qty));
  for (const r of repays) {
    const it = loanItem.get(r.loan_id);
    if (it) s[it] = r2((s[it] ?? 0) + Number(r.qty));
  }
  return s;
}

/** Kewajiban satu pinjaman: pokok + jasa, sudah kembali, sisa, dan statusnya pada `today`. */
export function loanStatus(l: LbLoan, repays: LbRepay[], today: string) {
  const owed = r2(Number(l.qty) * (1 + Number(l.fee_pct) / 100));
  const paid = r2(repays.filter((r) => r.loan_id === l.id).reduce((a, r) => a + Number(r.qty), 0));
  const left = r2(Math.max(0, owed - paid));
  const state: 'lunas' | 'terlambat' | 'berjalan' = left <= 0 ? 'lunas' : l.due && l.due < today ? 'terlambat' : 'berjalan';
  return { owed, paid, left, state };
}

/** Rekap satu periode per jenis pangan: masuk/keluar per jenis mutasi, dipinjam, kembali; plus KK penerima dan uang beli/jual. */
export function summarizeLb(f: { start: string; end: string }, moves: LbMove[], loans: LbLoan[], repays: LbRepay[]) {
  const inR = (d: string) => d >= f.start && d < f.end;
  const items: Record<string, { byKind: Record<string, number>; inQty: number; outQty: number; loaned: number; returned: number }> = {};
  const get = (id: string) => (items[id] ??= { byKind: {}, inQty: 0, outQty: 0, loaned: 0, returned: 0 });
  let households = 0;
  let distributions = 0;
  let bought = 0;
  let sold = 0;
  const depositors = new Set<string>();
  for (const m of moves) {
    if (!inR(m.date)) continue;
    const x = get(m.item_id);
    x.byKind[m.kind] = r2((x.byKind[m.kind] ?? 0) + Number(m.qty));
    if (isIn(m.kind)) x.inQty = r2(x.inQty + Number(m.qty));
    else x.outQty = r2(x.outQty + Number(m.qty));
    if (m.kind === 'distribusi') {
      households += m.households;
      distributions += 1;
    }
    if (m.kind === 'beli') bought += Number(m.amount);
    if (m.kind === 'jual') sold += Number(m.amount);
    if (m.kind === 'setor' && m.member_id) depositors.add(m.member_id);
  }
  const loanItem = new Map(loans.map((l) => [l.id, l.item_id]));
  const borrowers = new Set<string>();
  for (const l of loans) {
    if (!inR(l.date)) continue;
    get(l.item_id).loaned = r2(get(l.item_id).loaned + Number(l.qty));
    borrowers.add(l.member_id);
  }
  for (const r of repays) {
    if (!inR(r.date)) continue;
    const it = loanItem.get(r.loan_id);
    if (it) get(it).returned = r2(get(it).returned + Number(r.qty));
  }
  return { items, households, distributions, bought, sold, depositors: depositors.size, borrowers: borrowers.size };
}
