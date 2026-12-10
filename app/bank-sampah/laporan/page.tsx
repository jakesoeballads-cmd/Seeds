import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { PrintButton } from '@/components/bank/PrintButton';
import { monthRange, summarize, todayIn } from '@/lib/bank-sampah';
import { getBalances, getCustomers, getDeposits, getPayouts } from '@/lib/bank-sampah-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Laporan bulanan: rekap per jenis sampah, setoran, penarikan, nasabah, dan ekspor CSV. */
export default async function ReportPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const today = todayIn();
  const m = monthRange(sp.bulan, today);
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [deposits, payouts, customers, balances, { data: profile }] = await Promise.all([
      getDeposits(supabase, user.id, m),
      getPayouts(supabase, user.id, m),
      getCustomers(supabase, user.id),
      getBalances(supabase, user.id),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { deposits, payouts, customers, balances, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarize(data.deposits, data.payouts);
  const newCustomers = data.customers.filter((c) => c.created_at.slice(0, 10) >= m.start && c.created_at.slice(0, 10) < m.end).length;
  const saved = data.balances.reduce((sum, b) => sum + Number(b.balance), 0);
  const isFuture = m.next > today.slice(0, 7);
  const csv = (kind: string) => `/bank-sampah/ekspor?jenis=${kind}&bulan=${m.ym}`;

  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/bank-sampah/laporan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{f.monthYear(m.start)}</h2>
        {isFuture ? (
          <span />
        ) : (
          <Link className="btn small ghost" href={`/bank-sampah/laporan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        )}
      </div>

      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('bs.rep.printTitle', { month: f.monthYear(m.start) })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('bs.stat.weight')}</span>
            <span className="stat-value">{f.num(s.byUnit.kg ?? 0, { maximumFractionDigits: 1 })} kg</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('bs.stat.deposits')}</span>
            <span className="stat-value">{f.rp(s.depositTotal)}</span>
            <span className="muted">{t('bs.stat.depositCount', { n: s.depositCount, c: s.activeCustomers })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('bs.rep.payouts')}</span>
            <span className="stat-value">{f.rp(s.payoutTotal)}</span>
            <span className="muted">{t('bs.rep.payoutCount', { n: s.payoutCount })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('bs.stat.savings')}</span>
            <span className="stat-value">{f.rp(saved)}</span>
            <span className="muted">{t('bs.rep.newCustomers', { n: newCustomers, total: data.customers.length })}</span>
          </div>
        </div>

        <h3>{t('bs.rep.byType')}</h3>
        {s.byType.length === 0 ? (
          <p className="muted">{t('bs.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('bs.type.name')}</th>
                  <th className="num">{t('bs.rep.qty')}</th>
                  <th className="num">{t('bs.rep.value')}</th>
                </tr>
              </thead>
              <tbody>
                {s.byType.map((r) => (
                  <tr key={r.name + r.unit}>
                    <td>{r.name}</td>
                    <td className="num">
                      {f.num(r.quantity, { maximumFractionDigits: 2 })} {t('bs.unit.' + r.unit)}
                    </td>
                    <td className="num">{f.rp(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>{t('bs.rep.total')}</th>
                  <th className="num">
                    {Object.entries(s.byUnit)
                      .map(([u, q]) => `${f.num(q, { maximumFractionDigits: 2 })} ${t('bs.unit.' + u)}`)
                      .join(' + ')}
                  </th>
                  <th className="num">{f.rp(s.depositTotal)}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <p className="muted">{t('bs.rep.exportHint')}</p>
        <div className="row">
          <a className="btn small ghost" href={csv('rekap')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('bs.rep.csvSummary')}
          </a>
          <a className="btn small ghost" href={csv('transaksi')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('bs.rep.csvEntries')}
          </a>
          <a className="btn small ghost" href={csv('nasabah')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('bs.rep.csvCustomers')}
          </a>
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
