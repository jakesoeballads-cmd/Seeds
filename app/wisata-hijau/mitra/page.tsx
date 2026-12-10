import { Partners } from '@/components/wisata/Partners';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { getBookings, getPartners } from '@/lib/wisata-hijau-data';

export const dynamic = 'force-dynamic';

/** Mitra warga lokal, dengan total bagian pendapatan tahun ini. */
export default async function PartnersPage() {
  const { t } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const y = todayIn().slice(0, 4);
  let data;
  try {
    const [partners, rows] = await Promise.all([getPartners(supabase, user.id), getBookings(supabase, user.id, { start: `${y}-01-01`, end: `${Number(y) + 1}-01-01` })]);
    data = { partners, rows };
  } catch {
    return null;
  }
  const totals: Record<string, number> = {};
  for (const b of data.rows) if (b.status === 'datang') for (const s of b.shares ?? []) totals[s.partner_id] = (totals[s.partner_id] ?? 0) + s.amount;
  return (
    <>
      <p className="muted">{t('wh.ptn.intro')}</p>
      <Partners userId={user.id} partners={data.partners} totals={totals} />
    </>
  );
}
