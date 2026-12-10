import { Groups } from '@/components/proklim/Groups';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getPkActions, getPkGroups } from '@/lib/proklim-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Kelompok warga penggerak dengan jumlah aksi tahun ini. */
export default async function GroupsPage() {
  const { t } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [groups, actions] = await Promise.all([getPkGroups(supabase, user.id), getPkActions(supabase, user.id, yearRange(null, todayIn()))]);
    data = { groups, actions };
  } catch {
    return null;
  }
  const counts: Record<string, number> = {};
  for (const a of data.actions) if (a.group_id) counts[a.group_id] = (counts[a.group_id] ?? 0) + 1;
  return (
    <>
      <p className="muted">{t('pk.grp.intro')}</p>
      <Groups userId={user.id} groups={data.groups} counts={counts} />
    </>
  );
}
