import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import { KOP_DEFAULTS, type KopLedger, type KopLoan, type KopMember, type KopRepayment, type KopSaving, type KopSettings, type KopUnit } from './koperasi';

type Range = { start: string; end: string };

export async function getKopSettings(sb: SupabaseClient, uid: string): Promise<KopSettings> {
  const { data, error } = await sb.from('kop_settings').select('pokok, wajib, loan_rate, shu_modal, shu_usaha').eq('owner_id', uid).maybeSingle();
  if (error) throw error;
  return data ? { pokok: data.pokok, wajib: data.wajib, loan_rate: Number(data.loan_rate), shu_modal: Number(data.shu_modal), shu_usaha: Number(data.shu_usaha) } : KOP_DEFAULTS;
}

export const getKopMembers = (sb: SupabaseClient, uid: string) =>
  fetchAll<KopMember>((a, b) => sb.from('kop_members').select('id, number, name, phone, address, joined, active').eq('owner_id', uid).order('name').range(a, b));

const SAVING_COLS = 'id, member_id, date, kind, direction, amount, note, created_at';

/** Semua simpanan (saldo butuh seluruh riwayat); dengan `f` hanya rentang itu. */
export const getKopSavings = (sb: SupabaseClient, uid: string, f?: Range, member?: string) =>
  fetchAll<KopSaving>((a, b) => {
    let q = sb.from('kop_savings').select(SAVING_COLS).eq('owner_id', uid);
    if (f) q = q.gte('date', f.start).lt('date', f.end);
    if (member) q = q.eq('member_id', member);
    return q.order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b);
  });

export const getKopLoans = (sb: SupabaseClient, uid: string, member?: string) =>
  fetchAll<KopLoan>((a, b) => {
    let q = sb.from('kop_loans').select('id, member_id, date, principal, rate, months, purpose, created_at').eq('owner_id', uid);
    if (member) q = q.eq('member_id', member);
    return q.order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b);
  });

export const getKopRepayments = (sb: SupabaseClient, uid: string, f?: Range) =>
  fetchAll<KopRepayment>((a, b) => {
    let q = sb.from('kop_repayments').select('id, loan_id, date, amount, note, created_at').eq('owner_id', uid);
    if (f) q = q.gte('date', f.start).lt('date', f.end);
    return q.order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b);
  });

export const getKopUnits = (sb: SupabaseClient, uid: string) =>
  fetchAll<KopUnit>((a, b) => sb.from('kop_units').select('id, name, active').eq('owner_id', uid).order('name').range(a, b));

export const getKopLedger = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<KopLedger>((a, b) =>
    sb.from('kop_ledger').select('id, unit_id, date, direction, amount, note, created_at').eq('owner_id', uid).gte('date', f.start).lt('date', f.end).order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b),
  );
