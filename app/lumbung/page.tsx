import Link from 'next/link';
import { mdiAlertOutline, mdiArrowDownBold, mdiArrowUpBold, mdiHandCoinOutline, mdiHomeGroup, mdiPlus } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { isIn, loanStatus, stockByItem, summarizeLb } from '@/lib/lumbung';
import { getLbItems, getLbLedger, getLbMembers } from '@/lib/lumbung-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ringkasan: stok per jenis pangan (dengan cadangan minimal), pinjaman terlambat, angka tahun ini, mutasi terakhir. */
export default async function LbHome() {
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
  const { items, members, moves, loans, repays } = data;
  if (items.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('lb.start.title')}</h2>
        <p>{t('rv.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/lumbung/anggota">{t('lb.start.items')}</Link>
          </li>
          <li>
            <Link href="/lumbung/mutasi">{t('lb.start.moves')}</Link>
          </li>
          <li>
            <Link href="/lumbung/pinjaman">{t('lb.start.loans')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const today = todayIn();
  const y = yearRange(null, today);
  const stock = stockByItem(moves, loans, repays);
  const s = summarizeLb(y, moves, loans, repays);
  const item = new Map(items.map((i) => [i.id, i]));
  const memberName = new Map(members.map((x) => [x.id, x.name]));
  const st = loans.map((l) => ({ l, s: loanStatus(l, repays, today) })).filter((x) => x.s.left > 0);
  const late = st.filter((x) => x.s.state === 'terlambat');
  const low = items.filter((i) => i.active && Number(i.min_stock) > 0 && (stock[i.id] ?? 0) < Number(i.min_stock));
  const sumKg = (pick: (x: (typeof s.items)[string]) => number) => Object.entries(s.items).reduce((a, [id, x]) => a + (item.get(id)?.unit === 'kg' ? pick(x) : 0), 0);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/lumbung/mutasi">
          <Icon path={mdiPlus} /> {t('lb.move.new')}
        </Link>
        <Link className="btn ghost" href="/lumbung/pinjaman">
          <Icon path={mdiPlus} /> {t('lb.loan.new')}
        </Link>
      </div>
      {(low.length > 0 || late.length > 0) && (
        <div className="stack tight">
          {low.map((i) => (
            <p key={i.id} className="alert info">
              <Icon path={mdiAlertOutline} /> {t('lb.warn.low', { name: i.name, n: num(stock[i.id] ?? 0), min: num(Number(i.min_stock)), unit: i.unit })}
            </p>
          ))}
          {late.length > 0 && (
            <p className="alert info">
              <Icon path={mdiAlertOutline} /> {t('lb.warn.late', { n: late.length })} <Link href="/lumbung/pinjaman">{t('lb.nav.loans')}</Link>
            </p>
          )}
        </div>
      )}
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('lb.stockTitle')}</h2>
          <Link href="/lumbung/anggota">{t('lb.nav.members')}</Link>
        </div>
        <div className="kb-map lb-stock">
          {items
            .filter((i) => i.active)
            .map((i) => {
              const v = stock[i.id] ?? 0;
              const min = Number(i.min_stock);
              const pct = min > 0 ? Math.min(100, Math.round((v / (min * 2)) * 100)) : 100;
              return (
                <div key={i.id} className={`kb-plot on${min > 0 && v < min ? ' lb-low' : ''}`}>
                  <span className="small-print muted">{i.name}</span>
                  <strong className="lb-big">
                    {num(v)} {i.unit}
                  </strong>
                  {min > 0 && (
                    <>
                      <span className="lb-meter" aria-hidden="true">
                        <span style={{ width: `${pct}%` }} />
                      </span>
                      <span className="muted small-print">{t('lb.item.minN', { n: num(min), unit: i.unit })}</span>
                    </>
                  )}
                </div>
              );
            })}
        </div>
      </section>
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('lb.stat.in')}</span>
          <span className="stat-value">
            <Icon path={mdiArrowDownBold} /> {num(sumKg((x) => x.inQty))} kg
          </span>
          <span className="muted">{t('lb.stat.depositors', { n: s.depositors })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('lb.stat.dist')}</span>
          <span className="stat-value">
            <Icon path={mdiHomeGroup} /> {t('lb.hhN', { n: f.num(s.households) })}
          </span>
          <span className="muted">{t('lb.stat.distKg', { kg: num(sumKg((x) => x.byKind.distribusi ?? 0)), n: s.distributions })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('lb.stat.loans')}</span>
          <span className="stat-value">
            <Icon path={mdiHandCoinOutline} /> {st.length}
          </span>
          <span className="muted">{t('lb.stat.loansHint', { late: late.length, kg: num(st.filter((x) => item.get(x.l.item_id)?.unit === 'kg').reduce((a, x) => a + x.s.left, 0)) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('lb.stat.out')}</span>
          <span className="stat-value">
            <Icon path={mdiArrowUpBold} /> {num(sumKg((x) => x.outQty))} kg
          </span>
          <span className="muted">{s.sold ? t('lb.stat.sold', { rp: f.rp(s.sold) }) : t('lb.stat.outHint')}</span>
        </div>
      </div>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('lb.recent')}</h2>
          <Link href="/lumbung/mutasi">{t('lb.nav.moves')}</Link>
        </div>
        {moves.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {moves.slice(0, 6).map((x) => {
              const inc = isIn(x.kind);
              const i = item.get(x.item_id);
              return (
                <li key={x.id}>
                  <span>
                    <span className="muted">{f.date(x.date)}</span> · <span className={`eco-badge ${inc ? 'lb-in' : 'lb-out'}`}>{t('lb.k.' + x.kind)}</span> {i?.name}
                    {x.member_id && <span className="muted"> · {memberName.get(x.member_id)}</span>}
                    {x.party && <span className="muted"> · {x.party}</span>}
                  </span>
                  <strong className={inc ? 'plus' : 'minus'}>
                    {inc ? '+' : '−'}
                    {num(Number(x.qty))} {i?.unit}
                  </strong>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
