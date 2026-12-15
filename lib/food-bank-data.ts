import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { FbDonor, FbIn, FbOut, FbRecipient } from './food-bank';

type Range = { start: string; end: string };

export const getFbDonors = (sb: SupabaseClient, uid: string) =>
  fetchAll<FbDonor>((a, b) => sb.from('fb_donors').select('id, name, kind, phone, address, active').eq('owner_id', uid).order('name').range(a, b));

export const getFbRecipients = (sb: SupabaseClient, uid: string) =>
  fetchAll<FbRecipient>((a, b) => sb.from('fb_recipients').select('id, name, kind, people, phone, address, active').eq('owner_id', uid).order('name').range(a, b));

export const getFbIn = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<FbIn>((a, b) =>
    sb
      .from('fb_in')
      .select('id, date, donor_id, category, kg, best_before, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getFbOut = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<FbOut>((a, b) =>
    sb
      .from('fb_out')
      .select('id, date, fate, recipient_id, category, kg, portions, people, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

const ALL = { start: '2000-01-01', end: '9999-12-31' };

/** Seluruh riwayat masuk dan keluar (untuk stok per kategori). */
export async function getFbLedger(sb: SupabaseClient, uid: string) {
  const [ins, outs] = await Promise.all([getFbIn(sb, uid, ALL), getFbOut(sb, uid, ALL)]);
  return { ins, outs };
}
