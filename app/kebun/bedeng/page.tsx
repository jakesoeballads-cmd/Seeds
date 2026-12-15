import { KbMembers, Plots } from '@/components/kebun/Plots';
import { todayIn } from '@/lib/bank-sampah';
import { cropsByPlot } from '@/lib/kebun';
import { getKbMembers, getKbPlantings, getKbPlots } from '@/lib/kebun-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Bedeng/kavling dan penggarap. */
export default async function PlotsPage() {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [plots, members, plantings] = await Promise.all([getKbPlots(supabase, user.id), getKbMembers(supabase, user.id), getKbPlantings(supabase, user.id, addDays(todayIn(), -1))]);
    data = { plots, members, plantings };
  } catch {
    return null;
  }
  const byPlot = cropsByPlot(data.plantings);
  const crops = Object.fromEntries(Object.entries(byPlot).map(([k, v]) => [k, v.map((x) => x.crop).join(', ')]));
  const plotCount: Record<string, number> = {};
  for (const p of data.plots) if (p.member_id) plotCount[p.member_id] = (plotCount[p.member_id] ?? 0) + 1;
  return (
    <>
      <Plots userId={user.id} plots={data.plots} members={data.members} crops={crops} />
      <KbMembers userId={user.id} members={data.members} plotCount={plotCount} />
    </>
  );
}
