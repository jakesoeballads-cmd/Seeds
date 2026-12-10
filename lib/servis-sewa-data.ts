import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { Rental, RentItem, Repair, Thrift } from './servis-sewa';

export const REPAIR_COLS = 'id, received, customer, phone, item, category, problem, status, estimate, price, paid, done_date, picked_date, warranty_days, weight_kg, note, created_at';

/** Servis yang belum selesai urusannya, plus semua yang diterima sejak `since`. */
export const getRepairs = (sb: SupabaseClient, uid: string, since: string) =>
  fetchAll<Repair>((a, b) =>
    sb
      .from('srv_repairs')
      .select(REPAIR_COLS)
      .eq('owner_id', uid)
      .or(`status.in.(diterima,dikerjakan,selesai),received.gte.${since}`)
      .order('received', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getRentItems = (sb: SupabaseClient, uid: string) =>
  fetchAll<RentItem>((a, b) => sb.from('srv_rent_items').select('id, name, quantity, daily_rate, deposit, active').eq('owner_id', uid).order('name').range(a, b));

/** Sewa yang belum kembali, plus yang dimulai sejak `since`. */
export const getRentals = (sb: SupabaseClient, uid: string, since: string) =>
  fetchAll<Rental>((a, b) =>
    sb
      .from('srv_rentals')
      .select('id, item_id, customer, phone, quantity, start_date, due_date, returned_date, total, deposit, deposit_back, paid, note, created_at')
      .eq('owner_id', uid)
      .or(`returned_date.is.null,start_date.gte.${since}`)
      .order('start_date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

/** Stok thrift yang masih tersedia, plus yang terjual/disalurkan sejak `since`. */
export const getThrift = (sb: SupabaseClient, uid: string, since: string) =>
  fetchAll<Thrift>((a, b) =>
    sb
      .from('srv_thrift')
      .select('id, date_in, name, category, source, consignor, cost, price, weight_kg, status, sold_date, sold_price, note, created_at')
      .eq('owner_id', uid)
      .or(`status.eq.tersedia,sold_date.gte.${since}`)
      .order('date_in', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );
