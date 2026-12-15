import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { DeleteKt, YieldForm } from '@/components/kth/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getKtMembers, getKtPlots, getKtYields } from '@/lib/kth-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Hasil hutan per bulan dan form hasil. */
export default async function YieldPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, plots, members] = await Promise.all([getKtYields(supabase, user.id, m), getKtPlots(supabase, user.id), getKtMembers(supabase, user.id)]);
    data = { rows, plots, members };
  } catch {
    return null;
  }
  const plotName = new Map(data.plots.map((p) => [p.id, p.name]));
  const memberName = new Map(data.members.map((x) => [x.id, x.name]));
  const amount = data.rows.reduce((a, x) => a + Number(x.amount), 0);
  return (
    <>
      <section className="card stack tight">
        <h2>{t('kt.yield.new')}</h2>
        <YieldForm userId={user.id} plots={data.plots.filter((p) => p.active)} members={data.members.filter((x) => x.active)} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/kth/hasil?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/kth/hasil?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>
          {t('kt.yield.count', { n: data.rows.length })}
          {amount > 0 && (
            <>
              {' '}
              · {t('kt.stat.value')} <strong className="plus">{f.rp(amount)}</strong>
            </>
          )}
        </p>
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((x) => (
              <li key={x.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(x.date)}</span> · <strong>{x.product}</strong>
                    {x.member_id && <span> · {memberName.get(x.member_id)}</span>}
                    {x.plot_id && <span className="muted"> · {plotName.get(x.plot_id)}</span>}
                    {x.buyer && <span className="muted"> · {x.buyer}</span>}
                    {x.note && <span className="muted"> · {x.note}</span>}
                  </span>
                  <DeleteKt table="kt_yields" id={x.id} />
                </span>
                <span className="bank-amount">
                  <strong>
                    {f.num(Number(x.quantity))} {t('kt.u.' + x.unit)}
                  </strong>
                  {Number(x.amount) > 0 && <span className="plus small-print">{f.rp(Number(x.amount))}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
