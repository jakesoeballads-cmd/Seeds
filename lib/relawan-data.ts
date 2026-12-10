import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { RvCash, RvEvent, RvItem, RvLoan, RvMember } from './relawan';

type Range = { start: string; end: string };
export const RV_EVENT_COLS = 'id, date, title, location, hours, note, created_at, attendance:rv_attendance(member_id, hours)';

export const getRvMembers = (sb: SupabaseClient, uid: string) =>
  fetchAll<RvMember>((a, b) => sb.from('rv_members').select('id, name, role, phone, skills, joined, active').eq('owner_id', uid).order('name').range(a, b));

export const getRvEvents = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<RvEvent>((a, b) =>
    sb.from('rv_events').select(RV_EVENT_COLS).eq('owner_id', uid).gte('date', f.start).lt('date', f.end).order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b),
  );

export const getRvItems = (sb: SupabaseClient, uid: string) =>
  fetchAll<RvItem>((a, b) => sb.from('rv_items').select('id, name, quantity, condition, note').eq('owner_id', uid).order('name').range(a, b));

/** Pinjaman yang belum kembali, plus yang kembali dalam 30 hari terakhir. */
export const getRvLoans = (sb: SupabaseClient, uid: string, since: string) =>
  fetchAll<RvLoan>((a, b) =>
    sb
      .from('rv_loans')
      .select('id, item_id, borrower, quantity, out_date, due_date, returned_date, note')
      .eq('owner_id', uid)
      .or(`returned_date.is.null,returned_date.gte.${since}`)
      .order('out_date', { ascending: false })
      .range(a, b),
  );

export const getRvCash = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<RvCash>((a, b) =>
    sb.from('rv_cash').select('id, date, direction, category, amount, member_id, note, created_at').eq('owner_id', uid).gte('date', f.start).lt('date', f.end).order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b),
  );

/** Saldo kas sepanjang waktu (semua catatan). */
export async function getRvBalance(sb: SupabaseClient, uid: string) {
  const rows = await fetchAll<{ direction: string; amount: number }>((a, b) => sb.from('rv_cash').select('direction, amount').eq('owner_id', uid).range(a, b));
  return rows.reduce((s, r) => s + (r.direction === 'masuk' ? r.amount : -r.amount), 0);
}
