import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { DeleteLb, MoveForm } from '@/components/lumbung/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { isIn, stockByItem } from '@/lib/lumbung';
import { getLbItems, getLbLedger, getLbMembers } from '@/lib/lumbung-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Mutasi stok per bulan dan form masuk/keluar. */
export default async function MovesPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [items, members, ledger] = await Promise.all([getLbItems(supabase, user.id), getLbMembers(supabase, user.id), getLbLedger(supabase, user.id)]);
    data = { items, members, ...ledger };
  } catch {
    return null;
  }
  const stock = stockByItem(data.moves, data.loans, data.repays);
  const rows = data.moves.filter((x) => x.date >= m.start && x.date < m.end);
  const item = new Map(data.items.map((i) => [i.id, i]));
  const memberName = new Map(data.members.map((x) => [x.id, x.name]));
  const active = data.items.filter((i) => i.active);
  return (
    <>
      <section className="card stack tight">
        <h2>{t('lb.move.new')}</h2>
        {active.length === 0 ? (
          <p className="muted">
            {t('lb.item.none')} <Link href="/lumbung/anggota">{t('lb.nav.members')}</Link>
          </p>
        ) : (
          <MoveForm userId={user.id} items={active} members={data.members.filter((x) => x.active)} stock={stock} />
        )}
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/lumbung/mutasi?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/lumbung/mutasi?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        {rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {rows.map((x) => {
              const i = item.get(x.item_id);
              const inc = isIn(x.kind);
              return (
                <li key={x.id}>
                  <span className="stack tight">
                    <span>
                      <span className="muted">{f.date(x.date)}</span> · <span className={`eco-badge ${inc ? 'lb-in' : 'lb-out'}`}>{t('lb.k.' + x.kind)}</span> <strong>{i?.name}</strong>
                      {x.member_id && <span> · {memberName.get(x.member_id)}</span>}
                      {x.party && <span className="muted"> · {x.party}</span>}
                      {x.households > 0 && <span className="muted"> · {t('lb.hhN', { n: x.households })}</span>}
                      {x.note && <span className="muted"> · {x.note}</span>}
                    </span>
                    <DeleteLb table="lb_moves" id={x.id} />
                  </span>
                  <span className="bank-amount">
                    <strong className={inc ? 'plus' : 'minus'}>
                      {inc ? '+' : '−'}
                      {f.num(Number(x.qty))} {i?.unit}
                    </strong>
                    {Number(x.amount) > 0 && <span className="muted small-print">{f.rp(Number(x.amount))}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
