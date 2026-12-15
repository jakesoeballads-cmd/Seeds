import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { ACT_KINDS, ACT_UNIT, HARVEST_USES, summarizeKb } from '@/lib/kebun';
import { getKbActivities, getKbHarvests, getKbPlots } from '@/lib/kebun-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Laporan tahunan: panen per komoditas dan per bulan, pemakaian hasil, perawatan dan kompos, CSV dan cetak. */
export default async function KbReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f, lang } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [harvests, activities, plots, { data: profile }] = await Promise.all([
      getKbHarvests(supabase, user.id, y),
      getKbActivities(supabase, user.id, y),
      getKbPlots(supabase, user.id),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { harvests, activities, plots, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizeKb(y, data.harvests, data.activities);
  const area = data.plots.filter((p) => p.active).reduce((a, p) => a + Number(p.area_m2), 0);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  const max = Math.max(1, ...s.months);
  const monthName = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-GB' : 'id-ID', { month: 'short', timeZone: 'UTC' });
  const csv = (kind: string) => `/kebun/ekspor?jenis=${kind}&tahun=${y.year}`;
  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/kebun/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/kebun/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('kb.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('kb.stat.harvest')}</span>
            <span className="stat-value">{num(s.kg)} kg</span>
            {area > 0 && <span className="muted">{t('kb.rep.perM2', { kg: f.num(s.kg / area, { maximumFractionDigits: 2 }), m2: num(area) })}</span>}
          </div>
          <div className="stat">
            <span className="stat-label">{t('kb.stat.sales')}</span>
            <span className="stat-value">{f.rp(s.sales)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('kb.rep.work')}</span>
            <span className="stat-value">{num(s.personHours)}</span>
            <span className="muted">{t('kb.rep.workHint')}</span>
          </div>
        </div>

        <h3>{t('kb.rep.byCrop')}</h3>
        {s.crops.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('kb.crop')}</th>
                  <th className="num">{t('kb.rep.times')}</th>
                  <th className="num">kg</th>
                  <th className="num">{t('kb.stat.sales')}</th>
                </tr>
              </thead>
              <tbody>
                {s.crops.map((c) => (
                  <tr key={c.crop}>
                    <td>{c.crop}</td>
                    <td className="num">{c.times}</td>
                    <td className="num">{num(c.kg)}</td>
                    <td className="num">{c.amount ? f.rp(c.amount) : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>{t('bs.rep.total')}</th>
                  <th className="num">{s.crops.reduce((a, c) => a + c.times, 0)}</th>
                  <th className="num">{num(s.kg)}</th>
                  <th className="num">{f.rp(s.sales)}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <h3>{t('kb.rep.byUse')}</h3>
        <p>{HARVEST_USES.map((u) => `${t('kb.use.' + u)} ${num(s.byUse[u] ?? 0)} kg`).join(' · ')}</p>

        <h3>{t('kb.rep.monthly')}</h3>
        <div className="kb-bars" role="img" aria-label={t('kb.rep.monthly')}>
          {s.months.map((v, i) => (
            <div key={i} className="kb-bar">
              <span className="kb-bar-v">{v ? num(v) : ''}</span>
              <span className="kb-bar-b" style={{ height: `${Math.round((v / max) * 100)}%` }} />
              <span className="kb-bar-m">{monthName.format(new Date(Date.UTC(y.year, i, 1)))}</span>
            </div>
          ))}
        </div>

        <h3>{t('kb.rep.care')}</h3>
        <div className="table-wrap">
          <table className="table bank-table">
            <tbody>
              {ACT_KINDS.filter((k) => s.act[k]).map((k) => (
                <tr key={k}>
                  <td>{t('kb.act.' + k)}</td>
                  <td className="num">{t('kb.rep.times2', { n: s.act[k].n })}</td>
                  <td className="num">{ACT_UNIT[k] && s.act[k].qty ? `${num(s.act[k].qty)} ${ACT_UNIT[k]}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small-print">{t('kb.rep.note')}</p>
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <div className="row">
          {(['panen', 'tanam', 'perawatan'] as const).map((k) => (
            <a key={k} className="btn small ghost" href={csv(k)} download>
              <Icon path={mdiFileDelimitedOutline} /> {t('kb.csv.' + k)}
            </a>
          ))}
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
