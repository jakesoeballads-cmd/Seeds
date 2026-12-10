import { Schools, Team } from '@/components/adiwiyata/Team';
import { getAdwMembers, getAdwSchools } from '@/lib/adiwiyata-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Tim Adiwiyata, kader lingkungan, dan sekolah imbas. */
export default async function TeamPage() {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [members, schools] = await Promise.all([getAdwMembers(supabase, user.id), getAdwSchools(supabase, user.id)]);
    data = { members, schools };
  } catch {
    return null;
  }
  return (
    <>
      <Team userId={user.id} members={data.members} />
      <Schools userId={user.id} schools={data.schools} />
    </>
  );
}
