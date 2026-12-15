import { KtMembers, KtPlots } from '@/components/kth/Members';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getKtMembers, getKtPlots, getKtYields } from '@/lib/kth-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Anggota kelompok dan lahan garapan. */
export default async function MembersPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const y = yearRange(null, todayIn());
  let data;
  try {
    const [members, plots, yields] = await Promise.all([getKtMembers(supabase, user.id), getKtPlots(supabase, user.id), getKtYields(supabase, user.id, y)]);
    data = { members, plots, yields };
  } catch {
    return null;
  }
  const stats: Record<string, string> = {};
  for (const m of data.members) {
    const plots = data.plots.filter((p) => p.member_id === m.id);
    const ha = plots.reduce((a, p) => a + Number(p.area_ha), 0);
    const n = data.yields.filter((x) => x.member_id === m.id).length;
    const parts = [];
    if (plots.length) parts.push(t('kt.mem.plots', { n: plots.length, ha: f.num(ha, { maximumFractionDigits: 2 }) }));
    if (n) parts.push(t('kt.mem.yields', { n }));
    stats[m.id] = parts.join(' · ');
  }
  return (
    <>
      <KtMembers userId={user.id} members={data.members} stats={stats} />
      <KtPlots userId={user.id} plots={data.plots} members={data.members} />
    </>
  );
}
