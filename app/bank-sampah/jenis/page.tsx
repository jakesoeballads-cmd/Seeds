import { WasteTypes } from '@/components/bank/WasteTypes';
import { getTypes } from '@/lib/bank-sampah-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Jenis sampah yang diterima dan harga belinya. */
export default async function TypesPage() {
  const { t } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let types;
  try {
    types = await getTypes(supabase, user.id);
  } catch {
    return null;
  }
  return (
    <>
      <p className="muted">{t('bs.type.intro')}</p>
      <WasteTypes userId={user.id} types={types} />
    </>
  );
}
