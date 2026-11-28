import { sampleActivities } from './sample';
import { createClient } from './supabase/server';
import type { EntityResult } from './entities';
import type { Activity, Conversation, Member } from './types';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Supa = NonNullable<Awaited<ReturnType<typeof createClient>>>;

/** Profil member untuk /member/[id]. Di mode contoh hanya ada member "sample". */
export async function getMember(supabase: Supa | null, id: string): Promise<{ member: Member; activities: Activity[] } | null> {
  if (!supabase) {
    if (id !== 'sample') return null;
    return {
      member: { id, full_name: null, created_at: null, locked: false, is_private: false, bio: null, city: 'Jakarta', attended: 3, member_type: 'yayasan_ngo', avatar_url: null, entity_sector: 'nirlaba', entity_fields: ['bank_sampah', 'kompos_maggot'] },
      activities: sampleActivities(),
    };
  }
  if (!UUID_RE.test(id)) return null;
  try {
    const [{ data: profile }, { data: pub }] = await Promise.all([
      // "*" agar halaman tetap jalan sebelum kolom member_type/avatar_url (tahap4-profil.sql) dibuat.
      supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
      supabase.rpc('member_public', { p_user: id }).maybeSingle(),
    ]);
    if (!profile) return null;
    const p = (pub ?? {}) as Partial<{ locked: boolean; is_private: boolean; bio: string | null; city: string | null; attended_count: number | null }>;
    const member: Member = {
      id: profile.id,
      full_name: profile.full_name,
      created_at: profile.created_at,
      locked: !!p.locked,
      is_private: !!p.is_private,
      bio: p.bio ?? null,
      city: p.city ?? null,
      attended: p.attended_count ?? 0,
      member_type: profile.member_type ?? null,
      avatar_url: profile.avatar_url ?? null,
      entity_sector: profile.entity_sector ?? null,
      entity_fields: profile.entity_fields ?? [],
    };
    if (member.locked) return { member, activities: [] };
    const { data } = await supabase
      .from('activities')
      .select('id, owner_id, title, category, org_name, org_type, location_name, date, start_time, end_time, collected_benih, target_benih')
      .eq('owner_id', id)
      .order('date', { ascending: false })
      .limit(50);
    return { member, activities: (data ?? []) as unknown as Activity[] };
  } catch (err) {
    console.error('[benih] Gagal memuat profil member:', err);
    return null;
  }
}

type DmRow = { sender_id: string; recipient_id: string; body: string; read_at: string | null; created_at: string };
type AmRow = {
  activity_id: string;
  participant_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
  activity: { title: string; owner_id: string; org_name: string } | null;
};

/** Kotak masuk: pesan langsung + percakapan kegiatan, terbaru di atas. RLS membatasi ke percakapan milik user. */
export async function getConversations(supabase: Supa, me: string): Promise<Conversation[]> {
  const [dm, am] = await Promise.all([
    supabase
      .from('direct_messages')
      .select('sender_id, recipient_id, body, read_at, created_at')
      .or(`sender_id.eq.${me},recipient_id.eq.${me}`)
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('activity_messages')
      .select('activity_id, participant_id, sender_id, body, read_at, created_at, activity:activities(title, owner_id, org_name)')
      .order('created_at', { ascending: false })
      .limit(500),
  ]);

  const threads = new Map<string, Omit<Conversation, 'otherName' | 'otherAvatar'> & { orgName?: string }>();
  const add = (key: string, m: { sender_id: string; body: string; read_at: string | null; created_at: string }, base: Pick<Conversation, 'kind' | 'otherId' | 'url' | 'activityTitle'> & { orgName?: string }) => {
    const unread = m.sender_id !== me && !m.read_at ? 1 : 0;
    const t = threads.get(key);
    if (t) {
      t.unread += unread;
      return;
    }
    threads.set(key, { ...base, lastBody: m.body, lastAt: m.created_at, lastFromMe: m.sender_id === me, unread });
  };

  for (const m of (dm.data ?? []) as DmRow[]) {
    const other = m.sender_id === me ? m.recipient_id : m.sender_id;
    add(`dm:${other}`, m, { kind: 'direct', otherId: other, url: `/pesan/${other}`, activityTitle: null });
  }
  for (const m of (am.data ?? []) as unknown as AmRow[]) {
    if (!m.activity) continue;
    const organizer = m.activity.owner_id === me;
    add(`act:${m.activity_id}:${m.participant_id}`, m, {
      kind: 'activity',
      otherId: organizer ? m.participant_id : m.activity.owner_id,
      orgName: organizer ? undefined : m.activity.org_name,
      activityTitle: m.activity.title,
      url: organizer ? `/kegiatan/${m.activity_id}/pesan/${m.participant_id}` : `/kegiatan/${m.activity_id}/pesan`,
    });
  }

  const list = [...threads.values()].sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));
  const ids = [...new Set(list.map((c) => c.otherId))];
  const names = new Map<string, string>();
  const avatars = new Map<string, string>();
  if (ids.length) {
    const { data } = await supabase.from('profiles').select('*').in('id', ids);
    for (const p of data ?? []) {
      names.set(p.id, p.full_name ?? '');
      if (p.avatar_url) avatars.set(p.id, p.avatar_url);
    }
  }
  return list.map(({ orgName, ...c }) => ({ ...c, otherName: names.get(c.otherId) || orgName || '', otherAvatar: avatars.get(c.otherId) ?? null }));
}

/** Jumlah pesan belum dibaca untuk lencana menu. 0 bila tabel pesan belum ada. */
export async function getUnreadCount(supabase: Supa | null): Promise<number> {
  if (!supabase) return 0;
  try {
    const { data, error } = await supabase.rpc('unread_message_count');
    return error ? 0 : Number(data) || 0;
  } catch {
    return 0;
  }
}

/** Contoh hasil /cari untuk mode tanpa Supabase. */
const SAMPLE_ENTITIES: EntityResult[] = [
  { id: 'sample', full_name: 'Bank Sampah Berseri', avatar_url: null, member_type: 'yayasan_ngo', entity_sector: 'nirlaba', entity_fields: ['bank_sampah', 'kompos_maggot'], city: 'Bandung', activity_count: 4 },
  { id: 'sample', full_name: 'Toko Curah Hijau', avatar_url: null, member_type: 'badan_usaha', entity_sector: 'umkm', entity_fields: ['zero_waste', 'toko_curah'], city: 'Jakarta Selatan', activity_count: 2 },
  { id: 'sample', full_name: 'DLH Kota Contoh', avatar_url: null, member_type: 'badan_usaha', entity_sector: 'pemerintah', entity_fields: ['tps3r', 'proklim'], city: 'Bogor', activity_count: 6 },
  { id: 'sample', full_name: 'Persemaian Rimba Lestari', avatar_url: null, member_type: 'badan_usaha', entity_sector: 'badan_usaha', entity_fields: ['persemaian', 'kth_agroforestri'], city: 'Sukabumi', activity_count: 3 },
  { id: 'sample', full_name: 'Kelompok Mangrove Pesisir', avatar_url: null, member_type: 'yayasan_ngo', entity_sector: 'nirlaba', entity_fields: ['mangrove_terumbu', 'pokmaswas'], city: 'Pekalongan', activity_count: 5 },
  { id: 'sample', full_name: 'Desa Wisata Kali Bening', avatar_url: null, member_type: 'badan_usaha', entity_sector: 'pemerintah', entity_fields: ['ekowisata', 'koperasi_bumdes', 'sungai_pantai'], city: 'Magelang', activity_count: 1 },
  { id: 'sample', full_name: '#TanpaSedotan', avatar_url: null, member_type: 'perorangan', entity_sector: 'kampanye', entity_fields: ['zero_waste'], city: 'Surabaya', activity_count: 0 },
];

/**
 * Cari penggiat ekologi untuk /cari. null = fungsi cari_entitas belum ada (tahap7 belum dijalankan).
 * Profil yang dikunci tidak pernah ikut.
 */
export async function searchEntities(
  supabase: Supa | null,
  { q, sector, field }: { q: string; sector: string | null; field: string | null },
): Promise<{ list: EntityResult[]; sample: boolean } | null> {
  if (!supabase) {
    const needle = q.toLowerCase();
    const list = SAMPLE_ENTITIES.filter(
      (e) =>
        (!sector || e.entity_sector === sector) &&
        (!field || e.entity_fields.includes(field)) &&
        (!needle || `${e.full_name} ${e.city}`.toLowerCase().includes(needle)),
    );
    return { list, sample: true };
  }
  // % dan _ adalah karakter khusus ilike; dibuang agar kata kunci dibaca apa adanya.
  const clean = q.replace(/[%_\\]/g, ' ').trim();
  const { data, error } = await supabase.rpc('cari_entitas', { p_q: clean || null, p_sector: sector, p_field: field });
  if (error) {
    console.error('[benih] Gagal mencari entitas:', error.message);
    return null;
  }
  return { list: ((data ?? []) as EntityResult[]).map((e) => ({ ...e, entity_fields: e.entity_fields ?? [] })), sample: false };
}

export type Contact = { id: string; name: string; avatar: string | null; memberType: string | null };

/** Apakah `other` ada di kontak user yang sedang masuk. False bila tabel kontak belum ada (tahap 8 belum dijalankan). */
export async function isContact(supabase: Supa | null, me: string | undefined, other: string): Promise<boolean> {
  if (!supabase || !me || me === other) return false;
  const { data, error } = await supabase.from('contacts').select('contact_id').eq('owner_id', me).eq('contact_id', other).maybeSingle();
  if (error) return false;
  return !!data;
}

/** Kontak milik user, urut nama. RLS hanya mengembalikan baris milik user sendiri. */
export async function getContacts(supabase: Supa, me: string): Promise<Contact[]> {
  const { data, error } = await supabase.from('contacts').select('contact_id').eq('owner_id', me).limit(500);
  if (error || !data?.length) return [];
  const ids = data.map((r: { contact_id: string }) => r.contact_id);
  const { data: profiles } = await supabase.from('profiles').select('id, full_name, avatar_url, member_type').in('id', ids);
  return (profiles ?? [])
    .map((p: { id: string; full_name: string | null; avatar_url: string | null; member_type: string | null }) => ({
      id: p.id,
      name: p.full_name ?? '',
      avatar: p.avatar_url,
      memberType: p.member_type,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));
}
