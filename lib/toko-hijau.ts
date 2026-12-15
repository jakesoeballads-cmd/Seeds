/**
 * Buku toko hijau: modul dashboard untuk toko zero waste, toko curah/isi ulang, produk lokal, dan toko organik.
 * Tabel dan fungsi database ada di supabase/tahap15-toko-hijau.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku toko hijau di dashboard. */
export const SHOP_FIELDS = ['zero_waste', 'produk_lokal', 'organik', 'toko_curah'];

export const SHOP_UNITS = ['pcs', 'kg', 'gram', 'liter', 'ml'] as const;
export type ShopUnit = (typeof SHOP_UNITS)[number];
export const PAY_METHODS = ['tunai', 'qris', 'transfer', 'lainnya'] as const;
export type PayMethod = (typeof PAY_METHODS)[number];

/** Contoh produk untuk memulai. Harga hanya perkiraan, pemilik menyesuaikan. */
export const PRODUCT_TEMPLATE: { name: string; unit: ShopUnit; price: number; refill: boolean; local: boolean; min_stock: number }[] = [
  { name: 'Sabun cuci piring curah', unit: 'liter', price: 25000, refill: true, local: false, min_stock: 5 },
  { name: 'Sabun mandi cair curah', unit: 'liter', price: 40000, refill: true, local: false, min_stock: 5 },
  { name: 'Beras organik lokal', unit: 'kg', price: 18000, refill: true, local: true, min_stock: 10 },
  { name: 'Minyak kelapa lokal', unit: 'liter', price: 35000, refill: true, local: true, min_stock: 3 },
  { name: 'Sedotan bambu', unit: 'pcs', price: 5000, refill: false, local: true, min_stock: 20 },
  { name: 'Tas belanja kain', unit: 'pcs', price: 25000, refill: false, local: true, min_stock: 10 },
  { name: 'Sikat gigi bambu', unit: 'pcs', price: 15000, refill: false, local: false, min_stock: 10 },
];

export type ShopSupplier = { id: string; name: string; city: string; phone: string; local: boolean; active: boolean };
export type ShopProduct = {
  id: string;
  name: string;
  unit: ShopUnit;
  price: number;
  refill: boolean;
  local: boolean;
  supplier_id: string | null;
  stock: number;
  min_stock: number;
  active: boolean;
};
export type SaleItem = { product_id: string; product_name: string; unit: string; local: boolean; quantity: number; price: number; amount: number; own_container: boolean };
export type Sale = { id: string; date: string; method: PayMethod; note: string; total: number; created_at: string; items?: SaleItem[] };
export type Restock = { id: string; product_id: string; product_name: string; unit: string; supplier_name: string; date: string; quantity: number; cost: number; note: string; created_at: string };

/** Tabel belum ada: tahap15 belum dijalankan di Supabase. */
export function isMissingShopTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /shop_|schema cache/i.test(error.message ?? '');
}

/** Produk aktif yang stoknya di bawah atau sama dengan batas minimum, paling kritis dulu. */
export function lowStock(products: ShopProduct[]) {
  return products
    .filter((p) => p.active && Number(p.stock) <= Number(p.min_stock))
    .sort((a, b) => Number(a.stock) - Number(a.min_stock) - (Number(b.stock) - Number(b.min_stock)) || a.name.localeCompare(b.name));
}

export type ShopReport = {
  revenue: number;
  sales: number;
  avg: number;
  containers: number; // kemasan sekali pakai yang dihemat (baris isi ulang dengan wadah pembeli)
  refillQty: Record<string, number>; // jumlah isi ulang per satuan
  localRevenue: number;
  localPct: number;
  byMethod: Record<string, number>;
  byProduct: { name: string; unit: string; quantity: number; amount: number; local: boolean }[];
  restockCost: number;
  days: { date: string; amount: number }[];
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Rekap penjualan dan stok masuk satu bulan. */
export function summarizeShop(sales: Sale[], restocks: Restock[] = []): ShopReport {
  const prod = new Map<string, ShopReport['byProduct'][number]>();
  const byMethod: Record<string, number> = {};
  const refillQty: Record<string, number> = {};
  const days = new Map<string, number>();
  let containers = 0;
  let localRevenue = 0;
  for (const s of sales) {
    byMethod[s.method] = (byMethod[s.method] ?? 0) + s.total;
    days.set(s.date, (days.get(s.date) ?? 0) + s.total);
    for (const it of s.items ?? []) {
      const k = `${it.product_name}\u0000${it.unit}`;
      const row = prod.get(k) ?? { name: it.product_name, unit: it.unit, quantity: 0, amount: 0, local: it.local };
      row.quantity = r2(row.quantity + Number(it.quantity));
      row.amount += it.amount;
      prod.set(k, row);
      if (it.local) localRevenue += it.amount;
      if (it.own_container) {
        containers += 1;
        refillQty[it.unit] = r2((refillQty[it.unit] ?? 0) + Number(it.quantity));
      }
    }
  }
  const revenue = sales.reduce((s, x) => s + x.total, 0);
  return {
    revenue,
    sales: sales.length,
    avg: sales.length ? Math.round(revenue / sales.length) : 0,
    containers,
    refillQty,
    localRevenue,
    localPct: revenue > 0 ? localRevenue / revenue : 0,
    byMethod,
    byProduct: [...prod.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)),
    restockCost: restocks.reduce((s, r) => s + r.cost, 0),
    days: [...days.entries()].map(([date, amount]) => ({ date, amount })).sort((a, b) => a.date.localeCompare(b.date)),
  };
}
