/**
 * Buku komunitas relawan: modul dashboard untuk komunitas relawan, pecinta alam, dan pramuka.
 * Tabel dan fungsi database ada di supabase/tahap18-relawan.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku komunitas relawan di dashboard. */
export const RV_FIELDS = ['relawan'];

export const RV_ROLES = ['anggota', 'pengurus', 'pembina'] as const;
export const RV_CONDITIONS = ['baik', 'perlu_perbaikan', 'rusak'] as const;
export const RV_CASH_IN = ['iuran', 'donasi', 'lainnya'] as const;
export const RV_CASH_OUT = ['alat', 'konsumsi', 'transport', 'lainnya'] as const;

export type RvMember = { id: string; name: string; role: (typeof RV_ROLES)[number]; phone: string; skills: string; joined: string | null; active: boolean };
export type RvAttendance = { member_id: string; hours: number };
export type RvEvent = { id: string; date: string; title: string; location: string; hours: number; note: string; created_at: string; attendance?: RvAttendance[] };
export type RvItem = { id: string; name: string; quantity: number; condition: (typeof RV_CONDITIONS)[number]; note: string };
export type RvLoan = { id: string; item_id: string; borrower: string; quantity: number; out_date: string; due_date: string | null; returned_date: string | null; note: string };
export type RvCash = { id: string; date: string; direction: 'masuk' | 'keluar'; category: string; amount: number; member_id: string | null; note: string; created_at: string };

export function isMissingRvTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /rv_|schema cache/i.test(error.message ?? '');
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Jam relawan dan jumlah kegiatan per anggota, terbanyak dulu. */
export function hoursByMember(events: RvEvent[]) {
  const m = new Map<string, { member_id: string; hours: number; events: number }>();
  for (const e of events)
    for (const a of e.attendance ?? []) {
      const row = m.get(a.member_id) ?? { member_id: a.member_id, hours: 0, events: 0 };
      row.hours = r2(row.hours + Number(a.hours));
      row.events += 1;
      m.set(a.member_id, row);
    }
  return [...m.values()].sort((a, b) => b.hours - a.hours || b.events - a.events);
}

/** Alat tersedia = jumlah - yang sedang dipinjam. Juga daftar pinjaman yang lewat tenggat. */
export function itemStatus(items: RvItem[], loans: RvLoan[], today: string) {
  const out = new Map<string, number>();
  for (const l of loans) if (!l.returned_date) out.set(l.item_id, (out.get(l.item_id) ?? 0) + l.quantity);
  return {
    available: Object.fromEntries(items.map((i) => [i.id, Math.max(0, i.quantity - (out.get(i.id) ?? 0))])) as Record<string, number>,
    borrowed: Object.fromEntries(items.map((i) => [i.id, out.get(i.id) ?? 0])) as Record<string, number>,
    overdue: loans.filter((l) => !l.returned_date && l.due_date && l.due_date < today),
  };
}

/** Rekap kas: masuk, keluar, saldo, per kategori. */
export function cashSummary(rows: RvCash[]) {
  const byCategory: Record<string, { masuk: number; keluar: number }> = {};
  let masuk = 0;
  let keluar = 0;
  for (const r of rows) {
    const c = (byCategory[r.category] ??= { masuk: 0, keluar: 0 });
    c[r.direction] += r.amount;
    if (r.direction === 'masuk') masuk += r.amount;
    else keluar += r.amount;
  }
  return { masuk, keluar, saldo: masuk - keluar, byCategory };
}
