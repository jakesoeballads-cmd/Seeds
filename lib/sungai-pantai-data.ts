import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { SgCheck, SgCleanup, SgSite, SgWaste } from './sungai-pantai';

type Range = { start: string; end: string };
const ALL = { start: '2000-01-01', end: '9999-12-31' };

export const getSgSites = (sb: SupabaseClient, uid: string) =>
  fetchAll<SgSite>((a, b) => sb.from('sg_sites').select('id, name, kind, area, length_m, active').eq('owner_id', uid).order('name').range(a, b));

export const getSgCleanups = (sb: SupabaseClient, uid: string, f: Range = ALL) =>
  fetchAll<SgCleanup>((a, b) =>
    sb
      .from('sg_cleanups')
      .select('id, site_id, date, volunteers, hours, length_m, partner, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

/** Semua baris sampah milik pengguna (dipasangkan ke aksi lewat cleanup_id). */
export const getSgWaste = (sb: SupabaseClient, uid: string) =>
  fetchAll<SgWaste>((a, b) => sb.from('sg_waste').select('id, cleanup_id, category, kg, fate').eq('owner_id', uid).order('created_at').range(a, b));

export const getSgChecks = (sb: SupabaseClient, uid: string, f: Range = ALL) =>
  fetchAll<SgCheck>((a, b) =>
    sb
      .from('sg_checks')
      .select('id, site_id, date, color, smell, trash, ph, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

/** Lokasi, semua aksi, sampah, dan pemantauan sekaligus. */
export async function getSgBook(sb: SupabaseClient, uid: string) {
  const [sites, cleanups, waste, checks] = await Promise.all([getSgSites(sb, uid), getSgCleanups(sb, uid), getSgWaste(sb, uid), getSgChecks(sb, uid)]);
  return { sites, cleanups, waste, checks };
}
