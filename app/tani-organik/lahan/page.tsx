import { Certs, Lands } from '@/components/tani-organik/Lands';
import { getOgCerts, getOgLands } from '@/lib/tani-organik-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Lahan dan sertifikat organik. */
export default async function LandsPage() {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [lands, certs] = await Promise.all([getOgLands(supabase, user.id), getOgCerts(supabase, user.id)]);
    data = { lands, certs };
  } catch {
    return null;
  }
  return (
    <>
      <Lands userId={user.id} lands={data.lands} />
      <Certs userId={user.id} certs={data.certs} />
    </>
  );
}
