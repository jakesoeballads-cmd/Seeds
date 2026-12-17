import { UnitList } from '@/components/energi/Units';
import { todayIn } from '@/lib/bank-sampah';
import { isGas, unitStatus } from '@/lib/energi';
import { getEtBook } from '@/lib/energi-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Unit pembangkit dengan rata-rata produksi harian 30 hari terakhir. */
export default async function UnitsPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getEtBook(supabase, user.id);
  } catch {
    return null;
  }
  const st = unitStatus(book.units, book.readings, book.maint, todayIn());
  const stats = Object.fromEntries(
    book.units.filter((u) => st[u.id].perDay != null).map((u) => [u.id, t('et.perDay', { n: f.num(st[u.id].perDay!, { maximumFractionDigits: 1 }), u: isGas(u.kind) ? 'm³' : 'kWh' })]),
  );
  return <UnitList userId={user.id} units={book.units} stats={stats} />;
}
