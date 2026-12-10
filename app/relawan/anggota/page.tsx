import { Members } from '@/components/relawan/Members';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { hoursByMember } from '@/lib/relawan';
import { getRvEvents, getRvMembers } from '@/lib/relawan-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Anggota dengan jam relawan tahun ini dan tautan sertifikat. */
export default async function MembersPage() {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const y = yearRange(null, todayIn());
  let data;
  try {
    const [members, events] = await Promise.all([getRvMembers(supabase, user.id), getRvEvents(supabase, user.id, y)]);
    data = { members, events };
  } catch {
    return null;
  }
  const hours = Object.fromEntries(hoursByMember(data.events).map((r) => [r.member_id, r.hours]));
  return <Members userId={user.id} members={data.members} hours={hours} year={y.year} />;
}
