import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { DeleteFb, OutForm } from '@/components/food-bank/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { stockByCategory } from '@/lib/food-bank';
import { getFbLedger, getFbRecipients } from '@/lib/food-bank-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Penyaluran dan pangan tidak layak per bulan, dengan form keluar. */
export default async function OutPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [ledger, recipients] = await Promise.all([getFbLedger(supabase, user.id), getFbRecipients(supabase, user.id)]);
    data = { ...ledger, recipients };
  } catch {
    return null;
  }
  const stock = stockByCategory(data.ins, data.outs);
  const rows = data.outs.filter((x) => x.date >= m.start && x.date < m.end);
  const recName = new Map(data.recipients.map((r) => [r.id, r.name]));
  const given = rows.filter((x) => x.fate === 'salur');
  const kg = given.reduce((a, x) => a + Number(x.kg), 0);
  const portions = given.reduce((a, x) => a + x.portions, 0);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  return (
    <>
      <section className="card stack tight">
        <h2>{t('fb.out.new')}</h2>
        {Object.values(stock).some((v) => v > 0) ? <OutForm userId={user.id} recipients={data.recipients.filter((r) => r.active)} stock={stock} /> : <p className="muted">{t('fb.out.noStock')}</p>}
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/food-bank/salur?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/food-bank/salur?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>
          {t('fb.out.totals', { kg: num(kg), p: f.num(portions) })}
        </p>
        {rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {rows.map((x) => (
              <li key={x.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(x.date)}</span> · <span className={`eco-badge fb-fate-${x.fate}`}>{t('fb.fate.' + x.fate)}</span>{' '}
                    {x.recipient_id && <strong>{recName.get(x.recipient_id)}</strong>}
                    <span className="muted"> · {t('fb.cat.' + x.category)}</span>
                    {x.people > 0 && <span className="muted"> · {t('fb.peopleN', { n: f.num(x.people) })}</span>}
                    {x.note && <span className="muted"> · {x.note}</span>}
                  </span>
                  <DeleteFb table="fb_out" id={x.id} />
                </span>
                <span className="bank-amount">
                  <strong className={x.fate === 'salur' ? '' : 'muted'}>{num(Number(x.kg))} kg</strong>
                  {x.portions > 0 && <span className="plus small-print">{t('fb.portionsN', { n: f.num(x.portions) })}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
