import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { summarizeShop } from '@/lib/toko-hijau';
import { getRestocks, getSales } from '@/lib/toko-hijau-data';

export const dynamic = 'force-dynamic';

/** Laporan bulanan toko: omzet, cara bayar, per produk, isi ulang, produk lokal, stok masuk, ekspor CSV. */
export default async function ShopReportPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [sales, restocks, { data: profile }] = await Promise.all([getSales(supabase, user.id, m), getRestocks(supabase, user.id, m), supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()]);
    data = { sales, restocks, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizeShop(data.sales, data.restocks);
  const pct = (n: number) => f.num(n, { style: 'percent', maximumFractionDigits: 0 });
  const csv = (kind: string) => `/toko-hijau/ekspor?jenis=${kind}&bulan=${m.ym}`;
  const refill = Object.entries(s.refillQty).map(([u, q]) => `${f.num(q, { maximumFractionDigits: 1 })} ${t('th.unit.' + u)}`).join(' + ');

  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/toko-hijau/laporan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{f.monthYear(m.start)}</h2>
        <Link className="btn small ghost" href={`/toko-hijau/laporan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('th.rep.printTitle', { month: f.monthYear(m.start) })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('th.stat.revenue')}</span>
            <span className="stat-value">{f.rp(s.revenue)}</span>
            <span className="muted">{t('th.stat.avg', { n: s.sales, avg: f.rp(s.avg) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('th.stat.containers')}</span>
            <span className="stat-value">{f.num(s.containers)}</span>
            {refill && <span className="muted">{t('th.stat.refill', { q: refill })}</span>}
          </div>
          <div className="stat">
            <span className="stat-label">{t('th.stat.local')}</span>
            <span className="stat-value">{pct(s.localPct)}</span>
            <span className="muted">{t('th.stat.localAmount', { amount: f.rp(s.localRevenue) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('th.rep.restock')}</span>
            <span className="stat-value">{f.rp(s.restockCost)}</span>
            <span className="muted">{t('th.rep.restockN', { n: data.restocks.length })}</span>
          </div>
        </div>

        {Object.keys(s.byMethod).length > 0 && (
          <p>
            <strong>{t('th.sale.method')}:</strong>{' '}
            {Object.entries(s.byMethod)
              .map(([k, v]) => `${t('th.pay.' + k)} ${f.rp(v)}`)
              .join(' · ')}
          </p>
        )}

        <h3>{t('th.rep.byProduct')}</h3>
        {s.byProduct.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('th.prod.name')}</th>
                  <th className="num">{t('th.qty')}</th>
                  <th className="num">{t('th.stat.revenue')}</th>
                </tr>
              </thead>
              <tbody>
                {s.byProduct.map((r) => (
                  <tr key={r.name + r.unit}>
                    <td>
                      {r.name}
                      {r.local && <span className="eco-badge st-datang"> {t('th.prod.localShort')}</span>}
                    </td>
                    <td className="num">
                      {f.num(r.quantity, { maximumFractionDigits: 2 })} {t('th.unit.' + r.unit)}
                    </td>
                    <td className="num">{f.rp(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={2}>{t('bs.rep.total')}</th>
                  <th className="num">{f.rp(s.revenue)}</th>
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
          <a className="btn small ghost" href={csv('produk')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('th.rep.csvProducts')}
          </a>
          <a className="btn small ghost" href={csv('penjualan')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('th.rep.csvSales')}
          </a>
          <a className="btn small ghost" href={csv('stok')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('th.rep.csvStock')}
          </a>
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
