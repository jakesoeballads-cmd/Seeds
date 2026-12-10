import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { Restock, Sale, ShopProduct, ShopSupplier } from './toko-hijau';

const SALE_COLS = 'id, date, method, note, total, created_at, items:shop_sale_items(product_id, product_name, unit, local, quantity, price, amount, own_container)';
const RESTOCK_COLS = 'id, product_id, product_name, unit, supplier_name, date, quantity, cost, note, created_at';

export const getProducts = (sb: SupabaseClient, uid: string) =>
  fetchAll<ShopProduct>((a, b) =>
    sb.from('shop_products').select('id, name, unit, price, refill, local, supplier_id, stock, min_stock, active').eq('owner_id', uid).order('name').range(a, b),
  );

export const getSuppliers = (sb: SupabaseClient, uid: string) =>
  fetchAll<ShopSupplier>((a, b) => sb.from('shop_suppliers').select('id, name, city, phone, local, active').eq('owner_id', uid).order('name').range(a, b));

/** Penjualan (dengan rincian) dalam rentang tanggal [start, end). */
export const getSales = (sb: SupabaseClient, uid: string, f: { start: string; end: string }) =>
  fetchAll<Sale>((a, b) => sb.from('shop_sales').select(SALE_COLS).eq('owner_id', uid).gte('date', f.start).lt('date', f.end).order('date').order('created_at').range(a, b));

export const getRestocks = (sb: SupabaseClient, uid: string, f: { start: string; end: string }) =>
  fetchAll<Restock>((a, b) => sb.from('shop_restocks').select(RESTOCK_COLS).eq('owner_id', uid).gte('date', f.start).lt('date', f.end).order('date').order('created_at').range(a, b));

/** Transaksi terakhir, terbaru dulu. */
export async function getRecentShop(sb: SupabaseClient, uid: string, n = 10) {
  const [s, r] = await Promise.all([
    sb.from('shop_sales').select(SALE_COLS).eq('owner_id', uid).order('created_at', { ascending: false }).limit(n),
    sb.from('shop_restocks').select(RESTOCK_COLS).eq('owner_id', uid).order('created_at', { ascending: false }).limit(n),
  ]);
  if (s.error) throw s.error;
  if (r.error) throw r.error;
  return { sales: (s.data ?? []) as unknown as Sale[], restocks: (r.data ?? []) as unknown as Restock[] };
}
