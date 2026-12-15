import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { PsBatch, PsMove, PsSpecies } from './persemaian';

type Range = { start: string; end: string };
const ALL = { start: '2000-01-01', end: '9999-12-31' };

export const getPsSpecies = (sb: SupabaseClient, uid: string) =>
  fetchAll<PsSpecies>((a, b) => sb.from('ps_species').select('id, name, latin, kind, price, days_ready, active').eq('owner_id', uid).order('name').range(a, b));

/** Semua batch (stok dihitung dari seluruh riwayat). */
export const getPsBatches = (sb: SupabaseClient, uid: string) =>
  fetchAll<PsBatch>((a, b) =>
    sb
      .from('ps_batches')
      .select('id, species_id, code, sown, method, sown_qty, alive, checked_on, ready_on, place, note, created_at')
      .eq('owner_id', uid)
      .order('sown', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getPsMoves = (sb: SupabaseClient, uid: string, f: Range = ALL) =>
  fetchAll<PsMove>((a, b) =>
    sb
      .from('ps_moves')
      .select('id, batch_id, date, kind, qty, price, party, place, cause, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

/** Jenis, batch, dan seluruh riwayat keluar sekaligus. */
export async function getPsBook(sb: SupabaseClient, uid: string) {
  const [species, batches, moves] = await Promise.all([getPsSpecies(sb, uid), getPsBatches(sb, uid), getPsMoves(sb, uid)]);
  return { species, batches, moves };
}
