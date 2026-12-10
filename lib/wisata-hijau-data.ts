import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { EcoBooking, EcoPackage, EcoPartner } from './wisata-hijau';

const BOOKING_COLS =
  'id, package_id, package_name, price, visit_date, guest_name, guest_phone, origin, guests, total, status, paid, note, trees, waste_kg, conservation, created_at, shares:eco_booking_shares(partner_id, partner_name, partner_role, amount)';

export const getPackages = (sb: SupabaseClient, uid: string) =>
  fetchAll<EcoPackage>((a, b) =>
    sb.from('eco_packages').select('id, name, duration, price, capacity, green_activity, active').eq('owner_id', uid).order('name').range(a, b),
  );

export const getPartners = (sb: SupabaseClient, uid: string) =>
  fetchAll<EcoPartner>((a, b) => sb.from('eco_partners').select('id, name, role, phone, active, created_at').eq('owner_id', uid).order('name').range(a, b));

/** Pemesanan dengan tanggal kunjungan dalam rentang [start, end), urut tanggal. */
export const getBookings = (sb: SupabaseClient, uid: string, f: { start: string; end: string }) =>
  fetchAll<EcoBooking>((a, b) =>
    sb
      .from('eco_bookings')
      .select(BOOKING_COLS)
      .eq('owner_id', uid)
      .gte('visit_date', f.start)
      .lt('visit_date', f.end)
      .order('visit_date')
      .order('created_at')
      .range(a, b),
  );

export async function getBooking(sb: SupabaseClient, uid: string, id: string) {
  const { data, error } = await sb.from('eco_bookings').select(BOOKING_COLS).eq('owner_id', uid).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as EcoBooking | null;
}
