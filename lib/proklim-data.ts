import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAll } from './bank-sampah-data';
import type { PkAction, PkGroup, PkOutput } from './proklim';

type Range = { start: string; end: string };
export const PK_ACTION_COLS = 'id, date, title, component, location, group_id, participants, funding, description, evidence_url, created_at';

export const getPkGroups = (sb: SupabaseClient, uid: string) =>
  fetchAll<PkGroup>((a, b) => sb.from('pk_groups').select('id, name, kind, leader, phone, members, active').eq('owner_id', uid).order('name').range(a, b));

export const getPkActions = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<PkAction>((a, b) =>
    sb.from('pk_actions').select(PK_ACTION_COLS).eq('owner_id', uid).gte('date', f.start).lt('date', f.end).order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b),
  );

export const getPkOutputs = (sb: SupabaseClient, uid: string, f: Range) =>
  fetchAll<PkOutput>((a, b) =>
    sb.from('pk_outputs').select('id, date, indicator, quantity, location, note, created_at').eq('owner_id', uid).gte('date', f.start).lt('date', f.end).order('date', { ascending: false }).order('created_at', { ascending: false }).range(a, b),
  );
