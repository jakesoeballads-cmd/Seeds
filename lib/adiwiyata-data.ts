import type { SupabaseClient } from '@supabase/supabase-js';
import type { AdwActivity, AdwMember, AdwRecord, AdwSchool } from './adiwiyata';
import { fetchAll } from './bank-sampah-data';

type Range = { start: string; end: string };

export const getAdwMembers = (sb: SupabaseClient, uid: string) =>
  fetchAll<AdwMember>((a, b) => sb.from('adw_members').select('id, name, role, class_name, kader, active').eq('owner_id', uid).order('name').range(a, b));

export const getAdwSchools = (sb: SupabaseClient, uid: string) =>
  fetchAll<AdwSchool>((a, b) => sb.from('adw_schools').select('id, name, npsn, city, since, note').eq('owner_id', uid).order('name').range(a, b));

export const getAdwActivities = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<AdwActivity>((a, b) =>
    sb
      .from('adw_activities')
      .select('id, date, title, component, topic, participants, in_lesson, partner, description, evidence_url, created_at')
      .eq('owner_id', uid)
      .gte('date', f.start)
      .lt('date', f.end)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(a, b),
  );

export const getAdwRecords = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<AdwRecord>((a, b) =>
    sb.from('adw_records').select('id, date, kind, quantity, note, created_at').eq('owner_id', uid).gte('date', f.start).lt('date', f.end).order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b),
  );
