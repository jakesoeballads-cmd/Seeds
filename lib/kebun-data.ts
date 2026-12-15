import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { KbActivity, KbHarvest, KbMember, KbPlanting, KbPlot } from './kebun';

type Range = { start: string; end: string };

export const getKbMembers = (sb: SupabaseClient, uid: string) =>
  fetchAll<KbMember>((a, b) => sb.from('kb_members').select('id, name, phone, joined, active').eq('owner_id', uid).order('name').range(a, b));

export const getKbPlots = (sb: SupabaseClient, uid: string) =>
  fetchAll<KbPlot>((a, b) => sb.from('kb_plots').select('id, name, kind, area_m2, member_id, active, note').eq('owner_id', uid).order('name').range(a, b));

export const KB_PLANTING_COLS = 'id, plot_id, crop, date, quantity, unit, expected_harvest, status, note, created_at';

/** Tanaman yang masih tumbuh/dipanen, plus semua yang ditanam sejak `since`. */
export const getKbPlantings = (sb: SupabaseClient, uid: string, since: string) =>
  fetchAll<KbPlanting>((a, b) =>
    sb
      .from('kb_plantings')
      .select(KB_PLANTING_COLS)
      .eq('owner_id', uid)
      .or(`status.in.(tumbuh,panen),date.gte.${since}`)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getKbHarvests = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<KbHarvest>((a, b) =>
    sb
      .from('kb_harvests')
      .select('id, plot_id, planting_id, crop, date, kg, use, amount, recipient, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getKbActivities = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<KbActivity>((a, b) =>
    sb
      .from('kb_activities')
      .select('id, date, kind, plot_id, quantity, participants, hours, note, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );
