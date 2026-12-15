import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { LbItem, LbLoan, LbMember, LbMove, LbRepay } from './lumbung';

type Range = { start: string; end: string };

export const getLbMembers = (sb: SupabaseClient, uid: string) =>
  fetchAll<LbMember>((a, b) => sb.from('lb_members').select('id, name, phone, address, active').eq('owner_id', uid).order('name').range(a, b));

export const getLbItems = (sb: SupabaseClient, uid: string) =>
  fetchAll<LbItem>((a, b) => sb.from('lb_items').select('id, name, unit, min_stock, active').eq('owner_id', uid).order('name').range(a, b));

const MOVE_COLS = 'id, item_id, date, kind, qty, member_id, party, households, amount, note, created_at';

export const getLbMoves = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<LbMove>((a, b) =>
    sb.from('lb_moves').select(MOVE_COLS).eq('owner_id', uid).gte('date', f.start).lt('date', f.end).order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b),
  );

export const getLbLoans = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<LbLoan>((a, b) =>
    sb
      .from('lb_loans')
      .select('id, member_id, item_id, date, qty, fee_pct, due, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getLbRepays = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<LbRepay>((a, b) =>
    sb.from('lb_repays').select('id, loan_id, date, qty, note, created_at').eq('owner_id', uid).gte('date', f.start).lt('date', f.end).order('date', { ascending: false }).range(a, b),
  );

const ALL = { start: '2000-01-01', end: '9999-12-31' };

/** Semua data yang menentukan stok dan pinjaman (seluruh riwayat). */
export async function getLbLedger(sb: SupabaseClient, uid: string) {
  const [moves, loans, repays] = await Promise.all([getLbMoves(sb, uid, ALL), getLbLoans(sb, uid, ALL), getLbRepays(sb, uid, ALL)]);
  return { moves, loans, repays };
}
