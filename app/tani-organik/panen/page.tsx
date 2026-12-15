import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { LotForm } from '@/components/tani-organik/Forms';
import { DeleteOg } from '@/components/tani-organik/Lands';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { lotBalances } from '@/lib/tani-organik';
import { getOgLands, getOgLots, getOgSalesOfLots } from '@/lib/tani-organik-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Panen per lot: form dan daftar lot per bulan dengan terjual/sisa. */
export default async function LotsPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, lands] = await Promise.all([getOgLots(supabase, user.id, m), getOgLands(supabase, user.id)]);
    const sales = await getOgSalesOfLots(supabase, user.id, rows);
    data = { rows, lands, sales };
  } catch {
    return null;
  }
  const bal = lotBalances(data.rows, data.sales);
  const landName = new Map(data.lands.map((l) => [l.id, l.name]));
  const total = data.rows.reduce((s, l) => s + Number(l.kg), 0);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 2 });
  return (
    <>
      <section className="card stack tight">
        <h2>{t('og.lot.new')}</h2>
        <LotForm userId={user.id} lands={data.lands.filter((l) => l.active)} codes={data.rows.map((l) => l.code)} />
        <p className="muted small-print">{t('og.lot.hint')}</p>
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/tani-organik/panen?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/tani-organik/panen?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>
          {t('bs.rep.total')} <strong>{num(total)} kg</strong> · {t('og.lot.count', { n: data.rows.length })}
        </p>
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((l) => (
              <li key={l.id}>
                <span className="stack tight">
                  <span>
                    <code className="og-code">{l.code}</code> <strong>{l.crop}</strong>
                    <span className="muted"> · {f.date(l.date)}</span>
                    {l.land_id && <span className="muted"> · {landName.get(l.land_id)}</span>}
                    {l.grade && <span className="muted"> · {l.grade}</span>}
                    {l.note && <span className="muted"> · {l.note}</span>}
                  </span>
                  <span className="row">
                    {bal[l.id].left > 0 && (
                      <Link className="btn small" href={`/tani-organik/penjualan?lot=${l.id}`}>
                        {t('og.lot.sell')}
                      </Link>
                    )}
                    <DeleteOg table="og_lots" id={l.id} />
                  </span>
                </span>
                <span className="bank-amount">
                  <strong>{num(Number(l.kg))} kg</strong>
                  <span className={bal[l.id].left > 0 ? 'muted small-print' : 'plus small-print'}>{bal[l.id].left > 0 ? t('og.lot.left', { kg: num(bal[l.id].left) }) : t('og.lot.soldOut')}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
