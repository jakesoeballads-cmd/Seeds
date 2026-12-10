import type { SupabaseClient } from '@supabase/supabase-js';
import type { Deposit, Payout, WasteBalance, WasteCustomer, WasteType } from './bank-sampah';

/** Supabase membatasi 1.000 baris per permintaan: ambil per halaman sampai habis (paling banyak 20.000 baris). */
export async function fetchAll<R>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>) {
  const size = 1000;
  const out: R[] = [];
  for (let from = 0; from < 20000; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw error;
    const rows = (data ?? []) as R[];
    out.push(...rows);
    if (rows.length < size) break;
  }
  return out;
}

const DEPOSIT_COLS = 'id, customer_id, date, note, total, created_at, items:waste_deposit_items(type_name, unit, quantity, price, amount)';
const PAYOUT_COLS = 'id, customer_id, date, amount, note, created_at';

export const getTypes = (sb: SupabaseClient, uid: string) =>
  fetchAll<WasteType>((a, b) => sb.from('waste_types').select('id, name, unit, price, active').eq('owner_id', uid).order('name').range(a, b));

export const getCustomers = (sb: SupabaseClient, uid: string) =>
  fetchAll<WasteCustomer>((a, b) =>
    sb.from('waste_customers').select('id, code, name, phone, address, active, created_at').eq('owner_id', uid).order('name').range(a, b),
  );

export const getBalances = (sb: SupabaseClient, uid: string) =>
  fetchAll<WasteBalance>((a, b) =>
    sb.from('waste_customer_balances').select('customer_id, deposited, paid_out, balance, last_date').eq('owner_id', uid).range(a, b),
  );

/** Setoran (dengan rincian) dalam rentang tanggal [start, end), atau semua milik satu nasabah. */
export const getDeposits = (sb: SupabaseClient, uid: string, f: { start?: string; end?: string; customer?: string }) =>
  fetchAll<Deposit>((a, b) => {
    let q = sb.from('waste_deposits').select(DEPOSIT_COLS).eq('owner_id', uid);
    if (f.start) q = q.gte('date', f.start);
    if (f.end) q = q.lt('date', f.end);
    if (f.customer) q = q.eq('customer_id', f.customer);
    return q.order('date').order('created_at').range(a, b);
  });

export const getPayouts = (sb: SupabaseClient, uid: string, f: { start?: string; end?: string; customer?: string }) =>
  fetchAll<Payout>((a, b) => {
    let q = sb.from('waste_payouts').select(PAYOUT_COLS).eq('owner_id', uid);
    if (f.start) q = q.gte('date', f.start);
    if (f.end) q = q.lt('date', f.end);
    if (f.customer) q = q.eq('customer_id', f.customer);
    return q.order('date').order('created_at').range(a, b);
  });

/** Transaksi terakhir (setoran dan penarikan), terbaru dulu. */
export async function getRecent(sb: SupabaseClient, uid: string, n = 10) {
  const [d, p] = await Promise.all([
    sb.from('waste_deposits').select(DEPOSIT_COLS).eq('owner_id', uid).order('created_at', { ascending: false }).limit(n),
    sb.from('waste_payouts').select(PAYOUT_COLS).eq('owner_id', uid).order('created_at', { ascending: false }).limit(n),
  ]);
  if (d.error) throw d.error;
  if (p.error) throw p.error;
  return { deposits: (d.data ?? []) as unknown as Deposit[], payouts: (p.data ?? []) as unknown as Payout[] };
}
