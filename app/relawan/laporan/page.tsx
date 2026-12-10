import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { EventList } from '@/components/relawan/EventList';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { cashSummary, hoursByMember, RV_CASH_IN, RV_CASH_OUT } from '@/lib/relawan';
import { getRvCash, getRvEvents, getRvMembers } from '@/lib/relawan-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Rekap tahunan: kegiatan, jam relawan per anggota, kas per kategori. Bisa dicetak dan diekspor CSV. */
export default async function RvReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [events, members, cash, { data: profile }] = await Promise.all([
      getRvEvents(supabase, user.id, y),
      getRvMembers(supabase, user.id),
      getRvCash(supabase, user.id, y),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { events, members, cash, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const names = new Map(data.members.map((m) => [m.id, m.name]));
  const hours = hoursByMember(data.events);
  const totalHours = hours.reduce((s, r) => s + r.hours, 0);
  const c = cashSummary(data.cash);
  const cats = [...new Set([...RV_CASH_IN, ...RV_CASH_OUT])].filter((k) => c.byCategory[k]);
  const csv = (kind: string) => `/relawan/ekspor?jenis=${kind}&tahun=${y.year}`;
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });

  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/relawan/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/relawan/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('rv.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('rv.rep.events')}</span>
            <span className="stat-value">{f.num(data.events.length)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('rv.stat.hours')}</span>
            <span className="stat-value">{num(totalHours)}</span>
            <span className="muted">{t('rv.rep.volunteers', { n: hours.length })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('rv.rep.cash')}</span>
            <span className="stat-value">{f.rp(c.saldo)}</span>
            <span className="muted">
              +{f.rp(c.masuk)} · −{f.rp(c.keluar)}
            </span>
          </div>
        </div>

        <h3>{t('rv.rep.hours')}</h3>
        {hours.length === 0 ? (
          <p className="muted">{t('rv.ev.list0')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('rv.rep.member')}</th>
                  <th className="num">{t('rv.rep.events')}</th>
                  <th className="num">{t('rv.ev.hours')}</th>
                </tr>
              </thead>
              <tbody>
                {hours.map((r) => (
                  <tr key={r.member_id}>
                    <td>{names.get(r.member_id) ?? '—'}</td>
                    <td className="num">{r.events}</td>
                    <td className="num">{num(r.hours)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3>{t('rv.rep.cashByCat')}</h3>
        {cats.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('rv.cash.category')}</th>
                  <th className="num">{t('rv.dir.masuk')}</th>
                  <th className="num">{t('rv.dir.keluar')}</th>
                </tr>
              </thead>
              <tbody>
                {cats.map((k) => (
                  <tr key={k}>
                    <td>{t('rv.cat.' + k)}</td>
                    <td className="num">{c.byCategory[k].masuk ? f.rp(c.byCategory[k].masuk) : '—'}</td>
                    <td className="num">{c.byCategory[k].keluar ? f.rp(c.byCategory[k].keluar) : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>{t('bs.rep.total')}</th>
                  <th className="num">{f.rp(c.masuk)}</th>
                  <th className="num">{f.rp(c.keluar)}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <h3>{t('rv.rep.list')}</h3>
        <EventList rows={data.events} names={names} actions={false} />
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <p className="muted">{t('rv.rep.exportHint')}</p>
        <div className="row">
          <a className="btn small ghost" href={csv('kegiatan')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('rv.rep.csvEvents')}
          </a>
          <a className="btn small ghost" href={csv('anggota')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('rv.rep.csvMembers')}
          </a>
          <a className="btn small ghost" href={csv('kas')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('rv.rep.csvCash')}
          </a>
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
