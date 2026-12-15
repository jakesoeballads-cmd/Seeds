import { Donors, Recipients } from '@/components/food-bank/Partners';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { summarizeFb } from '@/lib/food-bank';
import { getFbDonors, getFbIn, getFbOut, getFbRecipients } from '@/lib/food-bank-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Donatur dan penerima, dengan ringkasan tahun ini. */
export default async function PartnersPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const y = yearRange(null, todayIn());
  let data;
  try {
    const [donors, recipients, ins, outs] = await Promise.all([getFbDonors(supabase, user.id), getFbRecipients(supabase, user.id), getFbIn(supabase, user.id, y), getFbOut(supabase, user.id, y)]);
    data = { donors, recipients, ins, outs };
  } catch {
    return null;
  }
  const s = summarizeFb(y, data.ins, data.outs);
  const dStats = Object.fromEntries(Object.entries(s.donors).map(([id, x]) => [id, t('fb.don.stat', { kg: f.num(x.kg), n: x.n })]));
  const rStats = Object.fromEntries(Object.entries(s.recipients).map(([id, x]) => [id, t('fb.rec.stat', { kg: f.num(x.kg), p: f.num(x.portions) })]));
  return (
    <>
      <Donors userId={user.id} donors={data.donors} stats={dStats} />
      <Recipients userId={user.id} recipients={data.recipients} stats={rStats} />
    </>
  );
}
