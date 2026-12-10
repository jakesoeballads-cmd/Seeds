/**
 * Buku thrift, servis & sewa: modul dashboard untuk thrift shop, repair café, bengkel servis, dan sewa barang.
 * Tabel dan aturan database ada di supabase/tahap20-servis-sewa.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu modul ini di dashboard. */
export const SRV_FIELDS = ['thrift_repair'];

export const REPAIR_STATUSES = ['diterima', 'dikerjakan', 'selesai', 'diambil', 'batal'] as const;
export const REPAIR_CATEGORIES = ['elektronik', 'gawai', 'pakaian', 'sepatu_tas', 'sepeda', 'perabot', 'lainnya'] as const;
export const THRIFT_CATEGORIES = ['pakaian', 'sepatu_tas', 'buku', 'perabot', 'elektronik', 'mainan', 'lainnya'] as const;
export const THRIFT_SOURCES = ['donasi', 'beli', 'titip'] as const;

export type RepairStatus = (typeof REPAIR_STATUSES)[number];
export type Repair = {
  id: string;
  received: string;
  customer: string;
  phone: string;
  item: string;
  category: string;
  problem: string;
  status: RepairStatus;
  estimate: number;
  price: number;
  paid: boolean;
  done_date: string | null;
  picked_date: string | null;
  warranty_days: number;
  weight_kg: number;
  note: string;
  created_at: string;
};
export type RentItem = { id: string; name: string; quantity: number; daily_rate: number; deposit: number; active: boolean };
export type Rental = {
  id: string;
  item_id: string;
  customer: string;
  phone: string;
  quantity: number;
  start_date: string;
  due_date: string;
  returned_date: string | null;
  total: number;
  deposit: number;
  deposit_back: boolean;
  paid: boolean;
  note: string;
  created_at: string;
};
export type Thrift = {
  id: string;
  date_in: string;
  name: string;
  category: string;
  source: (typeof THRIFT_SOURCES)[number];
  consignor: string;
  cost: number;
  price: number;
  weight_kg: number;
  status: 'tersedia' | 'terjual' | 'disalurkan';
  sold_date: string | null;
  sold_price: number | null;
  note: string;
  created_at: string;
};

export function isMissingSrvTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /srv_|schema cache/i.test(error.message ?? '');
}

/** Jumlah hari sewa (inklusif: ambil dan kembali di hari yang sama = 1 hari). */
export function rentDays(start: string, end: string) {
  const ms = Date.parse(end + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z');
  return Math.max(1, Math.round(ms / 86400000) + 1);
}

/** Harga sewa = tarif harian × hari × jumlah. */
export const rentPrice = (item: Pick<RentItem, 'daily_rate'>, quantity: number, start: string, end: string) => item.daily_rate * Math.max(1, quantity) * rentDays(start, end);

/** Barang yang sedang keluar per jenis hari ini, dan sewa yang lewat tenggat. */
export function rentalStatus(items: RentItem[], rentals: Rental[], today: string) {
  const out = new Map<string, number>();
  for (const r of rentals) if (!r.returned_date && r.start_date <= today) out.set(r.item_id, (out.get(r.item_id) ?? 0) + r.quantity);
  return {
    available: Object.fromEntries(items.map((i) => [i.id, Math.max(0, i.quantity - (out.get(i.id) ?? 0))])) as Record<string, number>,
    out: rentals.filter((r) => !r.returned_date && r.start_date <= today),
    upcoming: rentals.filter((r) => !r.returned_date && r.start_date > today),
    overdue: rentals.filter((r) => !r.returned_date && r.due_date < today),
  };
}

/** Garansi masih berlaku? Dihitung dari tanggal diambil (atau selesai). */
export function warrantyUntil(r: Pick<Repair, 'warranty_days' | 'picked_date' | 'done_date'>) {
  const from = r.picked_date ?? r.done_date;
  if (!from || r.warranty_days <= 0) return null;
  const d = new Date(from + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + r.warranty_days);
  return d.toISOString().slice(0, 10);
}

const inRange = (d: string | null, f: { start: string; end: string }) => !!d && d >= f.start && d < f.end;
const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Rekap satu periode. Servis dihitung saat diambil (atau selesai bila belum diambil), sewa saat mulai,
 * thrift saat terjual. Barang terselamatkan (kg) = servis yang selesai/diambil + thrift terjual/disalurkan.
 */
export function summarizeSrv(f: { start: string; end: string }, repairs: Repair[], rentals: Rental[], thrift: Thrift[]) {
  const doneRepairs = repairs.filter((r) => (r.status === 'selesai' || r.status === 'diambil') && inRange(r.picked_date ?? r.done_date, f));
  const startedRentals = rentals.filter((r) => inRange(r.start_date, f));
  const sold = thrift.filter((x) => x.status === 'terjual' && inRange(x.sold_date, f));
  const given = thrift.filter((x) => x.status === 'disalurkan' && inRange(x.sold_date, f));
  const repairIncome = doneRepairs.reduce((s, r) => s + r.price, 0);
  const rentIncome = startedRentals.reduce((s, r) => s + r.total, 0);
  const thriftIncome = sold.reduce((s, x) => s + (x.sold_price ?? 0), 0);
  // Bagian penitip dan harga beli adalah biaya barang thrift yang terjual.
  const thriftCost = sold.reduce((s, x) => s + (x.source === 'donasi' ? 0 : x.cost), 0);
  const consignorDue = sold.filter((x) => x.source === 'titip').reduce((s, x) => s + x.cost, 0);
  const byCategory: Record<string, number> = {};
  for (const r of doneRepairs) byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
  return {
    repairs: doneRepairs.length,
    repairIncome,
    free: doneRepairs.filter((r) => r.price === 0).length,
    rentals: startedRentals.length,
    rentIncome,
    rentDays: startedRentals.reduce((s, r) => s + rentDays(r.start_date, r.returned_date ?? r.due_date) * r.quantity, 0),
    sold: sold.length,
    given: given.length,
    thriftIncome,
    thriftCost,
    consignorDue,
    income: repairIncome + rentIncome + thriftIncome,
    savedKg: r2(doneRepairs.reduce((s, r) => s + Number(r.weight_kg), 0) + [...sold, ...given].reduce((s, x) => s + Number(x.weight_kg), 0)),
    byCategory,
  };
}
