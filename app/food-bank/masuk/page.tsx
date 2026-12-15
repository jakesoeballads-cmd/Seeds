import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { DeleteFb, InForm } from '@/components/food-bank/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getFbDonors, getFbIn } from '@/lib/food-bank-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Pangan masuk per bulan dan form penjemputan/donasi. */
export default async function InPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, donors] = await Promise.all([getFbIn(supabase, user.id, m), getFbDonors(supabase, user.id)]);
    data = { rows, donors };
  } catch {
    return null;
  }
  const donorName = new Map(data.donors.map((d) => [d.id, d.name]));
  const total = data.rows.reduce((a, x) => a + Number(x.kg), 0);
  return (
    <>
      <section className="card stack tight">
        <h2>{t('fb.in.new')}</h2>
        <InForm userId={user.id} donors={data.donors.filter((d) => d.active)} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/food-bank/masuk?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/food-bank/masuk?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>
          {t('bs.rep.total')} <strong>{f.num(total, { maximumFractionDigits: 1 })} kg</strong> · {t('fb.in.count', { n: data.rows.length })}
        </p>
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((x) => (
              <li key={x.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(x.date)}</span> · <strong>{x.donor_id ? donorName.get(x.donor_id) : t('fb.in.noDonor')}</strong> · <span className="eco-badge">{t('fb.cat.' + x.category)}</span>
                    {x.best_before && <span className="muted small-print"> · {t('fb.in.bestOn', { date: f.date(x.best_before) })}</span>}
                    {x.note && <span className="muted"> · {x.note}</span>}
                  </span>
                  <DeleteFb table="fb_in" id={x.id} />
                </span>
                <strong className="plus">+{f.num(Number(x.kg))} kg</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
