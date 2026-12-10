/**
 * Buku wisata hijau: modul dashboard untuk desa wisata, ekowisata, homestay, dan pemandu.
 * Tabel dan fungsi database ada di supabase/tahap14-wisata-hijau.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku wisata hijau di dashboard. */
export const ECO_FIELDS = ['ekowisata'];

export const PARTNER_ROLES = ['pemandu', 'homestay', 'kuliner', 'kerajinan', 'transportasi', 'lainnya'] as const;
export type PartnerRole = (typeof PARTNER_ROLES)[number];

export const BOOKING_STATUSES = ['dipesan', 'datang', 'batal'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Contoh paket untuk memulai. Harga hanya perkiraan, pengelola menyesuaikan. */
export const PACKAGE_TEMPLATE: { name: string; duration: string; price: number; capacity: number; green_activity: string }[] = [
  { name: 'Jelajah desa dan tanam pohon', duration: '1 hari', price: 150000, capacity: 30, green_activity: 'Tanam 1 bibit pohon per tamu' },
  { name: 'Susur mangrove', duration: 'Setengah hari', price: 100000, capacity: 20, green_activity: 'Tanam mangrove dan pungut sampah pantai' },
  { name: 'Menginap di homestay warga', duration: '2 hari 1 malam', price: 450000, capacity: 12, green_activity: 'Kelas kompos dan masak bahan lokal' },
  { name: 'Kelas kerajinan bahan daur ulang', duration: '3 jam', price: 75000, capacity: 15, green_activity: 'Membuat kerajinan dari sampah plastik' },
];

export type EcoPackage = { id: string; name: string; duration: string; price: number; capacity: number; green_activity: string; active: boolean };
export type EcoPartner = { id: string; name: string; role: PartnerRole; phone: string; active: boolean; created_at: string };
export type EcoShare = { partner_id: string; partner_name: string; partner_role: string; amount: number };
export type EcoBooking = {
  id: string;
  package_id: string;
  package_name: string;
  price: number;
  visit_date: string;
  guest_name: string;
  guest_phone: string;
  origin: string;
  guests: number;
  total: number;
  status: BookingStatus;
  paid: boolean;
  note: string;
  trees: number;
  waste_kg: number;
  conservation: number;
  created_at: string;
  shares?: EcoShare[];
};

/** Tabel belum ada: tahap14 belum dijalankan di Supabase. */
export function isMissingEcoTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /eco_|schema cache/i.test(error.message ?? '');
}

/** Tambah n hari ke tanggal YYYY-MM-DD (aman terhadap zona waktu). */
export function addDays(date: string, n: number) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type QuotaCell = { date: string; used: number; capacity: number; left: number | null };

/**
 * Kuota per paket untuk `days` hari mulai `start`: tamu terpakai (selain batal) dan sisa tempat.
 * left = null bila paket tanpa batas (capacity 0).
 */
export function quotaGrid(packages: EcoPackage[], bookings: EcoBooking[], start: string, days = 14) {
  const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
  const used = new Map<string, number>();
  for (const b of bookings) {
    if (b.status === 'batal') continue;
    const k = `${b.package_id}|${b.visit_date}`;
    used.set(k, (used.get(k) ?? 0) + b.guests);
  }
  return {
    dates,
    rows: packages.map((p) => ({
      pkg: p,
      cells: dates.map<QuotaCell>((date) => {
        const u = used.get(`${p.id}|${date}`) ?? 0;
        return { date, used: u, capacity: p.capacity, left: p.capacity > 0 ? Math.max(p.capacity - u, 0) : null };
      }),
    })),
  };
}

export type EcoReport = {
  done: number; // pemesanan berstatus datang
  booked: number; // masih dipesan
  cancelled: number;
  guests: number; // tamu yang datang
  revenue: number; // total pembayaran tamu yang datang
  unpaid: number; // tagihan belum lunas (datang atau dipesan)
  local: number; // bagian untuk mitra warga lokal
  localPct: number; // local / revenue, 0..1
  trees: number;
  wasteKg: number;
  conservation: number;
  byPackage: { name: string; bookings: number; guests: number; revenue: number }[];
  byPartner: { id: string; name: string; role: string; visits: number; amount: number }[];
  byRole: Record<string, number>;
  origins: { origin: string; guests: number }[];
};

/** Rekap satu bulan. Pendapatan, tamu, bagian warga, dan dampak hanya dari kunjungan berstatus datang. */
export function summarizeEco(bookings: EcoBooking[]): EcoReport {
  const done = bookings.filter((b) => b.status === 'datang');
  const pk = new Map<string, EcoReport['byPackage'][number]>();
  const pt = new Map<string, EcoReport['byPartner'][number]>();
  const og = new Map<string, number>();
  const byRole: Record<string, number> = {};
  let local = 0;
  for (const b of done) {
    const p = pk.get(b.package_name) ?? { name: b.package_name, bookings: 0, guests: 0, revenue: 0 };
    p.bookings += 1;
    p.guests += b.guests;
    p.revenue += b.total;
    pk.set(b.package_name, p);
    const o = b.origin.trim() || '—';
    og.set(o, (og.get(o) ?? 0) + b.guests);
    for (const s of b.shares ?? []) {
      local += s.amount;
      byRole[s.partner_role] = (byRole[s.partner_role] ?? 0) + s.amount;
      const r = pt.get(s.partner_id) ?? { id: s.partner_id, name: s.partner_name, role: s.partner_role, visits: 0, amount: 0 };
      r.visits += 1;
      r.amount += s.amount;
      pt.set(s.partner_id, r);
    }
  }
  const revenue = done.reduce((s, b) => s + b.total, 0);
  return {
    done: done.length,
    booked: bookings.filter((b) => b.status === 'dipesan').length,
    cancelled: bookings.filter((b) => b.status === 'batal').length,
    guests: done.reduce((s, b) => s + b.guests, 0),
    revenue,
    unpaid: bookings.filter((b) => b.status !== 'batal' && !b.paid).reduce((s, b) => s + b.total, 0),
    local,
    localPct: revenue > 0 ? local / revenue : 0,
    trees: done.reduce((s, b) => s + b.trees, 0),
    wasteKg: Math.round(done.reduce((s, b) => s + Number(b.waste_kg), 0) * 100) / 100,
    conservation: done.reduce((s, b) => s + b.conservation, 0),
    byPackage: [...pk.values()].sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name)),
    byPartner: [...pt.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)),
    byRole,
    origins: [...og.entries()].map(([origin, guests]) => ({ origin, guests })).sort((a, b) => b.guests - a.guests || a.origin.localeCompare(b.origin)),
  };
}
