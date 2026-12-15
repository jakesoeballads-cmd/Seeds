import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { OgCert, OgInput, OgLand, OgLot, OgSale } from './tani-organik';

type Range = { start: string; end: string };

export const getOgLands = (sb: SupabaseClient, uid: string) =>
  fetchAll<OgLand>((a, b) => sb.from('og_lands').select('id, name, area_m2, status, conversion_start, location, active, note').eq('owner_id', uid).order('name').range(a, b));

export const getOgCerts = (sb: SupabaseClient, uid: string) =>
  fetchAll<OgCert>((a, b) => sb.from('og_certs').select('id, scheme, body, number, issued, expires, scope').eq('owner_id', uid).order('expires', { ascending: true, nullsFirst: false }).range(a, b));

export const getOgInputs = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<OgInput>((a, b) =>
    sb
      .from('og_inputs')
      .select('id, date, land_id, kind, product, source, supplier, quantity, unit, allowed, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getOgLots = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<OgLot>((a, b) =>
    sb
      .from('og_lots')
      .select('id, code, land_id, crop, date, kg, grade, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getOgSales = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<OgSale>((a, b) =>
    sb
      .from('og_sales')
      .select('id, lot_id, date, buyer, channel, kg, amount, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

/** Semua penjualan dari lot-lot ini (penjualan tidak bisa sebelum tanggal panen, jadi cukup sejak lot tertua). */
export async function getOgSalesOfLots(sb: SupabaseClient, uid: string, lots: OgLot[]) {
  if (lots.length === 0) return [];
  const start = lots.reduce((m, l) => (l.date < m ? l.date : m), lots[0].date);
  const ids = new Set(lots.map((l) => l.id));
  return (await getOgSales(sb, uid, { start, end: '9999-12-31' })).filter((s) => ids.has(s.lot_id));
}
