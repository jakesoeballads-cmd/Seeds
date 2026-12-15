import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { loanStatus, MOVE_IN, MOVE_OUT, stockByItem, summarizeLb } from '@/lib/lumbung';
import { getLbItems, getLbLedger, getLbMembers } from '@/lib/lumbung-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Laporan tahunan: per jenis pangan stok awal, masuk/keluar per jenis mutasi, pinjaman, stok akhir; pinjaman beredar. CSV dan cetak. */
export default async function LbReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const today = todayIn();
  const y = yearRange(sp.tahun, today);
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [items, members, ledger, { data: profile }] = await Promise.all([
      getLbItems(supabase, user.id),
      getLbMembers(supabase, user.id),
      getLbLedger(supabase, user.id),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { items, members, ...ledger, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const before = (d: string) => d < y.start;
  const upto = (d: string) => d < y.end;
  const open = stockByItem(data.moves.filter((x) => before(x.date)), data.loans.filter((x) => before(x.date)), data.repays.filter((x) => before(x.date)));
  const close = stockByItem(data.moves.filter((x) => upto(x.date)), data.loans.filter((x) => upto(x.date)), data.repays.filter((x) => upto(x.date)));
  const s = summarizeLb(y, data.moves, data.loans, data.repays);
  const memberName = new Map(data.members.map((x) => [x.id, x.name]));
  const item = new Map(data.items.map((i) => [i.id, i]));
  const end = y.end <= today ? y.end : today;
  const outstanding = data.loans
    .filter((l) => l.date < y.end)
    .map((l) => ({ l, s: loanStatus(l, data.repays.filter((r) => r.date < y.end), end) }))
    .filter((x) => x.s.left > 0);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  const csv = (kind: string) => `/lumbung/ekspor?jenis=${kind}&tahun=${y.year}`;
  const shown = data.items.filter((i) => s.items[i.id] || open[i.id] || close[i.id]);
  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/lumbung/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/lumbung/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('lb.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('lb.stat.dist')}</span>
            <span className="stat-value">{t('lb.hhN', { n: f.num(s.households) })}</span>
            <span className="muted">{t('lb.rep.distN', { n: s.distributions })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('lb.rep.members')}</span>
            <span className="stat-value">{s.depositors}</span>
            <span className="muted">{t('lb.rep.borrowers', { n: s.borrowers })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('lb.rep.money')}</span>
            <span className="stat-value">{f.rp(s.sold)}</span>
            <span className="muted">{t('lb.rep.bought', { rp: f.rp(s.bought) })}</span>
          </div>
        </div>

        <h3>{t('lb.rep.items')}</h3>
        {shown.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table lb-report">
              <thead>
                <tr>
                  <th>{t('lb.item.one')}</th>
                  <th className="num">{t('lb.rep.open')}</th>
                  <th className="num">+ {t('lb.in')}</th>
                  <th className="num">− {t('lb.out')}</th>
                  <th className="num">− {t('lb.rep.loaned')}</th>
                  <th className="num">+ {t('lb.rep.returned')}</th>
                  <th className="num">{t('lb.rep.close')}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((i) => {
                  const x = s.items[i.id];
                  const c = (n: number | undefined) => (n ? num(n) : '—');
                  return (
                    <tr key={i.id}>
                      <td>
                        {i.name} <span className="muted small-print">({i.unit})</span>
                      </td>
                      <td className="num">{num(open[i.id] ?? 0)}</td>
                      <td className="num" title={MOVE_IN.filter((k) => x?.byKind[k]).map((k) => `${t('lb.k.' + k)} ${num(x!.byKind[k])}`).join(', ')}>{c(x?.inQty)}</td>
                      <td className="num" title={MOVE_OUT.filter((k) => x?.byKind[k]).map((k) => `${t('lb.k.' + k)} ${num(x!.byKind[k])}`).join(', ')}>{c(x?.outQty)}</td>
                      <td className="num">{c(x?.loaned)}</td>
                      <td className="num">{c(x?.returned)}</td>
                      <td className="num">
                        <strong>{num(close[i.id] ?? 0)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {shown.length > 0 && (
          <ul className="small-print muted lb-breakdown">
            {shown
              .filter((i) => s.items[i.id])
              .map((i) => (
                <li key={i.id}>
                  <strong>{i.name}:</strong>{' '}
                  {[...MOVE_IN, ...MOVE_OUT]
                    .filter((k) => s.items[i.id].byKind[k])
                    .map((k) => `${t('lb.k.' + k)} ${num(s.items[i.id].byKind[k])} ${i.unit}`)
                    .join(' · ')}
                </li>
              ))}
          </ul>
        )}

        <h3>{t('lb.rep.outstanding')}</h3>
        {outstanding.length === 0 ? (
          <p className="muted">{t('lb.loan.noneOpen')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('lb.member')}</th>
                  <th>{t('lb.item.one')}</th>
                  <th>{t('lb.loan.date')}</th>
                  <th>{t('lb.loan.due')}</th>
                  <th className="num">{t('lb.rep.owed')}</th>
                  <th className="num">{t('lb.rep.left')}</th>
                </tr>
              </thead>
              <tbody>
                {outstanding.map(({ l, s: x }) => (
                  <tr key={l.id}>
                    <td>{memberName.get(l.member_id)}</td>
                    <td>{item.get(l.item_id)?.name}</td>
                    <td>{f.date(l.date)}</td>
                    <td className={x.state === 'terlambat' ? 'minus' : ''}>{l.due ? f.date(l.due) : '—'}</td>
                    <td className="num">{num(x.owed)}</td>
                    <td className="num">
                      <strong>{num(x.left)}</strong> {item.get(l.item_id)?.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted small-print">{t('lb.rep.note')}</p>
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <div className="row">
          {(['mutasi', 'pinjaman'] as const).map((k) => (
            <a key={k} className="btn small ghost" href={csv(k)} download>
              <Icon path={mdiFileDelimitedOutline} /> {t('lb.csv.' + k)}
            </a>
          ))}
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
