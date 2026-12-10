import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { CashForm, DeleteRv } from '@/components/relawan/CashForm';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { cashSummary } from '@/lib/relawan';
import { getRvBalance, getRvCash, getRvMembers } from '@/lib/relawan-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Iuran dan kas kecil per bulan, dengan saldo keseluruhan. */
export default async function CashPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, members, balance] = await Promise.all([getRvCash(supabase, user.id, m), getRvMembers(supabase, user.id), getRvBalance(supabase, user.id)]);
    data = { rows, members, balance };
  } catch {
    return null;
  }
  const s = cashSummary(data.rows);
  const names = new Map(data.members.map((x) => [x.id, x.name]));
  return (
    <>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('rv.cash.new')}</h2>
          <span>
            {t('rv.stat.balance')}: <strong>{f.rp(data.balance)}</strong>
          </span>
        </div>
        <CashForm userId={user.id} members={data.members.filter((x) => x.active)} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/relawan/kas?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/relawan/kas?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>
          {t('rv.dir.masuk')} <strong className="plus">{f.rp(s.masuk)}</strong> · {t('rv.dir.keluar')} <strong className="minus">{f.rp(s.keluar)}</strong>
        </p>
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((r) => (
              <li key={r.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(r.date)}</span> · {t('rv.cat.' + r.category)}
                    {r.member_id && ` · ${names.get(r.member_id) ?? '—'}`}
                    {r.note && <span className="muted"> · {r.note}</span>}
                  </span>
                  <DeleteRv table="rv_cash" id={r.id} />
                </span>
                <span className="bank-amount">
                  <strong className={r.direction === 'masuk' ? 'plus' : 'minus'}>
                    {r.direction === 'masuk' ? '+' : '−'}
                    {f.rp(r.amount)}
                  </strong>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
