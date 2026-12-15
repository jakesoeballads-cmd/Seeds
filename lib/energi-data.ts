import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { EtMaint, EtReading, EtUnit } from './energi';

export const getEtUnits = (sb: SupabaseClient, uid: string) =>
  fetchAll<EtUnit>((a, b) => sb.from('et_units').select('id, name, kind, capacity, installed, place, households, active').eq('owner_id', uid).order('name').range(a, b));

export const getEtReadings = (sb: SupabaseClient, uid: string) =>
  fetchAll<EtReading>((a, b) =>
    sb.from('et_readings').select('id, unit_id, date, amount, days, note, created_at').eq('owner_id', uid).order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b),
  );

export const getEtMaint = (sb: SupabaseClient, uid: string) =>
  fetchAll<EtMaint>((a, b) =>
    sb
      .from('et_maint')
      .select('id, unit_id, date, kind, downtime_h, cost, resolved, note, created_at')
      .eq('owner_id', uid)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

/** Unit, semua catatan produksi, dan semua perawatan sekaligus. */
export async function getEtBook(sb: SupabaseClient, uid: string) {
  const [units, readings, maint] = await Promise.all([getEtUnits(sb, uid), getEtReadings(sb, uid), getEtMaint(sb, uid)]);
  return { units, readings, maint };
}
