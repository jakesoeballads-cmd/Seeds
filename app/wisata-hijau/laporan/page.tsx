import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { summarizeEco } from '@/lib/wisata-hijau';
import { getBookings } from '@/lib/wisata-hijau-data';

export const dynamic = 'force-dynamic';

/** Laporan bulanan: tamu, pendapatan, bagian warga lokal, dampak, per paket, per mitra, asal tamu, ekspor CSV. */
export default async function EcoReportPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const today = todayIn();
  const m = monthRange(sp.bulan, today);
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, { data: profile }] = await Promise.all([getBookings(supabase, user.id, m), supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()]);
    data = { rows, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizeEco(data.rows);
  const pct = (n: number) => f.num(n, { style: 'percent', maximumFractionDigits: 0 });
  const csv = (kind: string) => `/wisata-hijau/ekspor?jenis=${kind}&bulan=${m.ym}`;

  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/wisata-hijau/laporan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{f.monthYear(m.start)}</h2>
        <Link className="btn small ghost" href={`/wisata-hijau/laporan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>

      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('wh.rep.printTitle', { month: f.monthYear(m.start) })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('wh.stat.guests')}</span>
            <span className="stat-value">{f.num(s.guests)}</span>
            <span className="muted">{t('wh.rep.visits', { n: s.done, c: s.cancelled })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('wh.stat.revenue')}</span>
            <span className="stat-value">{f.rp(s.revenue)}</span>
            {s.unpaid > 0 && <span className="muted">{t('wh.stat.unpaid', { amount: f.rp(s.unpaid) })}</span>}
          </div>
          <div className="stat">
            <span className="stat-label">{t('wh.stat.local')}</span>
            <span className="stat-value">{f.rp(s.local)}</span>
            <span className="muted">{t('wh.stat.localPct', { pct: pct(s.localPct) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('wh.stat.impact')}</span>
            <span className="stat-value">{t('wh.treesN', { n: f.num(s.trees) })}</span>
            <span className="muted">
              {t('wh.rep.waste', { kg: f.num(s.wasteKg, { maximumFractionDigits: 1 }) })} · {t('wh.rep.conservation', { amount: f.rp(s.conservation) })}
            </span>
          </div>
        </div>

        <h3>{t('wh.rep.byPackage')}</h3>
        {s.byPackage.length === 0 ? (
          <p className="muted">{t('wh.rep.none')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('wh.bk.package')}</th>
                  <th className="num">{t('wh.rep.bookings')}</th>
                  <th className="num">{t('wh.stat.guests')}</th>
                  <th className="num">{t('wh.stat.revenue')}</th>
                </tr>
              </thead>
              <tbody>
                {s.byPackage.map((r) => (
                  <tr key={r.name}>
                    <td>{r.name}</td>
                    <td className="num">{f.num(r.bookings)}</td>
                    <td className="num">{f.num(r.guests)}</td>
                    <td className="num">{f.rp(r.revenue)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>{t('bs.rep.total')}</th>
                  <th className="num">{f.num(s.done)}</th>
                  <th className="num">{f.num(s.guests)}</th>
                  <th className="num">{f.rp(s.revenue)}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <h3>{t('wh.rep.byPartner')}</h3>
        {s.byPartner.length === 0 ? (
          <p className="muted">{t('wh.rep.noShares')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('wh.ptn.name')}</th>
                  <th>{t('wh.ptn.role')}</th>
                  <th className="num">{t('wh.rep.visitsCol')}</th>
                  <th className="num">{t('wh.rep.share')}</th>
                </tr>
              </thead>
              <tbody>
                {s.byPartner.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{t('wh.role.' + r.role)}</td>
                    <td className="num">{f.num(r.visits)}</td>
                    <td className="num">{f.rp(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={3}>
                    {t('bs.rep.total')} ({pct(s.localPct)})
                  </th>
                  <th className="num">{f.rp(s.local)}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {s.origins.length > 0 && (
          <>
            <h3>{t('wh.rep.origins')}</h3>
            <p>{s.origins.map((o) => `${o.origin} (${f.num(o.guests)})`).join(' · ')}</p>
          </>
        )}
      </section>

      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <p className="muted">{t('bs.rep.exportHint')}</p>
        <div className="row">
          <a className="btn small ghost" href={csv('pemesanan')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('wh.rep.csvBookings')}
          </a>
          <a className="btn small ghost" href={csv('mitra')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('wh.rep.csvPartners')}
          </a>
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
