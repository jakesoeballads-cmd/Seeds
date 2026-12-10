import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { REPAIR_CATEGORIES, summarizeSrv } from '@/lib/servis-sewa';
import { getRentals, getRepairs, getThrift } from '@/lib/servis-sewa-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Laporan bulanan: pendapatan servis, sewa, thrift; bagian penitip yang harus dibayar; barang terselamatkan. */
export default async function SrvReportPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const since = addDays(m.start, -365);
    const [repairs, rentals, thrift, { data: profile }] = await Promise.all([
      getRepairs(supabase, user.id, since),
      getRentals(supabase, user.id, m.start),
      getThrift(supabase, user.id, m.start),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { repairs, rentals, thrift, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizeSrv(m, data.repairs, data.rentals, data.thrift);
  const consign = data.thrift.filter((x) => x.status === 'terjual' && x.source === 'titip' && x.sold_date && x.sold_date >= m.start && x.sold_date < m.end);
  const byConsignor = new Map<string, { n: number; amount: number }>();
  for (const x of consign) {
    const c = byConsignor.get(x.consignor) ?? { n: 0, amount: 0 };
    c.n += 1;
    c.amount += x.cost;
    byConsignor.set(x.consignor, c);
  }
  const ym = m.start.slice(0, 7);
  const csv = (kind: string) => `/servis-sewa/ekspor?jenis=${kind}&bulan=${ym}`;
  const unpaid = data.repairs.filter((r) => r.price > 0 && !r.paid && r.status !== 'batal').reduce((a, r) => a + r.price, 0) + data.rentals.filter((r) => r.total > 0 && !r.paid).reduce((a, r) => a + r.total, 0);

  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/servis-sewa/laporan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{f.monthYear(m.start)}</h2>
        <Link className="btn small ghost" href={`/servis-sewa/laporan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('sr.rep2.printTitle', { month: f.monthYear(m.start) })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('sr.rep2.income')}</span>
            <span className="stat-value">{f.rp(s.income)}</span>
            {unpaid > 0 && <span className="minus">{t('sr.rep2.unpaid', { amount: f.rp(unpaid) })}</span>}
          </div>
          <div className="stat">
            <span className="stat-label">{t('sr.stat.savedShort')}</span>
            <span className="stat-value">{f.num(s.savedKg, { maximumFractionDigits: 1 })} kg</span>
          </div>
        </div>
        <div className="table-wrap">
          <table className="table bank-table">
            <thead>
              <tr>
                <th />
                <th className="num">{t('sr.rep2.count')}</th>
                <th className="num">{t('sr.rep2.revenue')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  {t('sr.nav.repair')}
                  {s.free > 0 && <span className="muted"> · {t('sr.rep2.free', { n: s.free })}</span>}
                </td>
                <td className="num">{s.repairs}</td>
                <td className="num">{f.rp(s.repairIncome)}</td>
              </tr>
              <tr>
                <td>
                  {t('sr.nav.rent')} <span className="muted">· {t('sr.rep2.rentDays', { n: s.rentDays })}</span>
                </td>
                <td className="num">{s.rentals}</td>
                <td className="num">{f.rp(s.rentIncome)}</td>
              </tr>
              <tr>
                <td>
                  {t('sr.nav.thrift')}
                  {s.given > 0 && <span className="muted"> · {t('sr.rep2.given', { n: s.given })}</span>}
                </td>
                <td className="num">{s.sold}</td>
                <td className="num">{f.rp(s.thriftIncome)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th>{t('bs.rep.total')}</th>
                <th className="num">{s.repairs + s.rentals + s.sold}</th>
                <th className="num">{f.rp(s.income)}</th>
              </tr>
            </tfoot>
          </table>
        </div>
        {s.thriftCost > 0 && <p className="muted">{t('sr.rep2.thriftCost', { cost: f.rp(s.thriftCost), margin: f.rp(s.thriftIncome - s.thriftCost) })}</p>}

        {s.repairs > 0 && (
          <>
            <h3>{t('sr.rep2.byCategory')}</h3>
            <p>
              {REPAIR_CATEGORIES.filter((c) => s.byCategory[c])
                .map((c) => `${t('sr.cat.' + c)} ${s.byCategory[c]}`)
                .join(' · ')}
            </p>
          </>
        )}

        <h3>{t('sr.rep2.consignors')}</h3>
        {byConsignor.size === 0 ? (
          <p className="muted">{t('sr.rep2.noConsign')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('sr.th.consignor')}</th>
                  <th className="num">{t('sr.rep2.itemsSold')}</th>
                  <th className="num">{t('sr.rep2.toPay')}</th>
                </tr>
              </thead>
              <tbody>
                {[...byConsignor.entries()].map(([k, c]) => (
                  <tr key={k}>
                    <td>{k || '—'}</td>
                    <td className="num">{c.n}</td>
                    <td className="num">{f.rp(c.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted small-print">{t('sr.rep2.note')}</p>
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <div className="row">
          {(['servis', 'sewa', 'thrift'] as const).map((k) => (
            <a key={k} className="btn small ghost" href={csv(k)} download>
              <Icon path={mdiFileDelimitedOutline} /> {t('sr.csv.' + k)}
            </a>
          ))}
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
