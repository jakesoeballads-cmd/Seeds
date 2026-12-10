import { Packages } from '@/components/wisata/Packages';
import { getUser } from '@/lib/supabase/server';
import { getPackages } from '@/lib/wisata-hijau-data';

export const dynamic = 'force-dynamic';

/** Paket wisata: harga per orang, kuota per hari, kegiatan hijau. */
export default async function PackagesPage() {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let packages;
  try {
    packages = await getPackages(supabase, user.id);
  } catch {
    return null;
  }
  return <Packages userId={user.id} packages={packages} />;
}
