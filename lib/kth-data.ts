import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { KtActivity, KtCheck, KtMember, KtPlanting, KtPlot, KtYield } from './kth';

type Range = { start: string; end: string };

export const getKtMembers = (sb: SupabaseClient, uid: string) =>
  fetchAll<KtMember>((a, b) => sb.from('kt_members').select('id, name, phone, role, active').eq('owner_id', uid).order('name').range(a, b));

export const getKtPlots = (sb: SupabaseClient, uid: string) =>
  fetchAll<KtPlot>((a, b) => sb.from('kt_plots').select('id, name, member_id, area_ha, scheme, location, active, note').eq('owner_id', uid).order('name').range(a, b));

export const getKtPlantings = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<KtPlanting>((a, b) =>
    sb
      .from('kt_plantings')
      .select('id, plot_id, date, species, count, source, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

/** Semua cek tumbuh sejak `since` (cek tidak bisa sebelum tanggal tanam, jadi cukup sejak penanaman tertua yang dipakai). */
export const getKtChecks = (sb: SupabaseClient, uid: string, since: string) =>
  fetchAll<KtCheck>((a, b) =>
    sb
      .from('kt_checks')
      .select('id, planting_id, date, alive, replanted, note, created_at')
      .eq('owner_id', uid)
      .gte('date', since)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getKtYields = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<KtYield>((a, b) =>
    sb
      .from('kt_yields')
      .select('id, date, plot_id, member_id, product, quantity, unit, amount, buyer, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getKtActivities = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<KtActivity>((a, b) =>
    sb
      .from('kt_activities')
      .select('id, date, kind, plot_id, participants, hours, seedlings, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );
