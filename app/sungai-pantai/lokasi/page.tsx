import { SiteList } from '@/components/sungai-pantai/Sites';
import { wasteByCleanup } from '@/lib/sungai-pantai';
import { getSgBook } from '@/lib/sungai-pantai-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Lokasi yang diampu, dengan jumlah aksi dan total sampah yang diangkat. */
export default async function SitesPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getSgBook(supabase, user.id);
  } catch {
    return null;
  }
  const w = wasteByCleanup(book.waste);
  const per: Record<string, { n: number; kg: number }> = {};
  for (const c of book.cleanups) {
    const p = (per[c.site_id] ??= { n: 0, kg: 0 });
    p.n += 1;
    p.kg += w[c.id]?.kg ?? 0;
  }
  const stats = Object.fromEntries(Object.entries(per).map(([id, p]) => [id, t('sg.site.stat', { n: p.n, kg: f.num(p.kg, { maximumFractionDigits: 1 }) })]));
  return <SiteList userId={user.id} sites={book.sites} stats={stats} />;
}
