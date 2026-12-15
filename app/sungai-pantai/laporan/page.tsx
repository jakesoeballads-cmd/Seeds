import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { SG_CATEGORIES, SG_FATES, health, latestCheck, summarizeSg } from '@/lib/sungai-pantai';
import { getSgBook } from '@/lib/sungai-pantai-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Laporan tahunan: sampah per bulan, per jenis, per tujuan, per lokasi, relawan. CSV dan cetak. */
export default async function SgReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f, lang } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [book, { data: profile }] = await Promise.all([getSgBook(supabase, user.id), supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()]);
    data = { ...book, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizeSg(y, data.cleanups, data.waste, data.checks);
  const last = latestCheck(data.checks.filter((c) => c.date < y.end));
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  const max = Math.max(1, ...s.months);
  const monthName = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-GB' : 'id-ID', { month: 'short', timeZone: 'UTC' });
  const cats = SG_CATEGORIES.filter((c) => s.cats[c]).sort((a, b) => s.cats[b] - s.cats[a]);
  const sites = data.sites.filter((x) => s.sites[x.id]).sort((a, b) => s.sites[b.id].kg - s.sites[a.id].kg);
  const pct = (v: number) => (s.kg ? `${Math.round((v / s.kg) * 100)}%` : '—');
  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/sungai-pantai/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/sungai-pantai/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('sg.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('sg.stat.kg')}</span>
            <span className="stat-value">{num(s.kg)} kg</span>
            <span className="muted">{t('sg.stat.actions', { n: s.actions })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('sg.stat.volunteers')}</span>
            <span className="stat-value">{f.num(s.volunteers)}</span>
            <span className="muted">{t('sg.stat.hours', { n: num(s.personHours) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('sg.stat.diverted')}</span>
            <span className="stat-value">{s.divertedPct == null ? '—' : `${s.divertedPct}%`}</span>
            <span className="muted">{t('sg.stat.lengthLine', { m: f.num(s.lengthM) })}</span>
          </div>
        </div>

        <h3>{t('sg.rep.monthly')}</h3>
        <div className="kb-bars" role="img" aria-label={t('sg.rep.monthly')}>
          {s.months.map((v, i) => (
            <div key={i} className="kb-bar">
              <span className="kb-bar-v">{v ? num(v) : ''}</span>
              <span className="kb-bar-b" style={{ height: `${Math.round((v / max) * 100)}%` }} />
              <span className="kb-bar-m">{monthName.format(new Date(Date.UTC(y.year, i, 1)))}</span>
            </div>
          ))}
        </div>

        <div className="sg-two">
          <div>
            <h3>{t('sg.rep.cats')}</h3>
            <table className="table bank-table">
              <tbody>
                {cats.map((c) => (
                  <tr key={c}>
                    <td>{t('sg.cat.' + c)}</td>
                    <td className="num">{num(s.cats[c])} kg</td>
                    <td className="num muted">{pct(s.cats[c])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h3>{t('sg.rep.fates')}</h3>
            <table className="table bank-table">
              <tbody>
                {SG_FATES.map((x) => (
                  <tr key={x}>
                    <td>
                      <span className={`eco-badge sg-f-${x}`}>{t('sg.fate.' + x)}</span>
                    </td>
                    <td className="num">{num(s.fates[x])} kg</td>
                    <td className="num muted">{pct(s.fates[x])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {sites.length > 0 && (
          <>
            <h3>{t('sg.rep.sites')}</h3>
            <div className="table-wrap">
              <table className="table bank-table">
                <thead>
                  <tr>
                    <th>{t('sg.site')}</th>
                    <th className="num">{t('sg.rep.actions')}</th>
                    <th className="num">{t('sg.cl.volunteers')}</th>
                    <th className="num">kg</th>
                    <th className="num">{t('sg.rep.checks')}</th>
                    <th>{t('sg.rep.lastState')}</th>
                  </tr>
                </thead>
                <tbody>
                  {sites.map((x) => {
                    const r = s.sites[x.id];
                    const c = last[x.id];
                    return (
                      <tr key={x.id}>
                        <td>
                          {x.name} <span className="muted small-print">{t('sg.k.' + x.kind)}</span>
                        </td>
                        <td className="num">{r.actions}</td>
                        <td className="num">{f.num(r.volunteers)}</td>
                        <td className="num">{num(r.kg)}</td>
                        <td className="num">{r.checks}</td>
                        <td>{c ? <span className={`eco-badge sg-h-${health(c)}`}>{t('sg.h.' + health(c))}</span> : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="muted small-print">{t('sg.rep.note')}</p>
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <div className="row">
          {(['aksi', 'sampah', 'pantau'] as const).map((k) => (
            <a key={k} className="btn small ghost" href={`/sungai-pantai/ekspor?jenis=${k}&tahun=${y.year}`} download>
              <Icon path={mdiFileDelimitedOutline} /> {t('sg.csv.' + k)}
            </a>
          ))}
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
