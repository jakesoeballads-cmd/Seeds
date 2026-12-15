import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { FB_CATEGORIES, summarizeFb } from '@/lib/food-bank';
import { getFbDonors, getFbIn, getFbOut, getFbRecipients } from '@/lib/food-bank-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Laporan tahunan: diselamatkan per bulan, per kategori, donatur, penerima, tujuan pangan tidak layak. CSV dan cetak. */
export default async function FbReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f, lang } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [ins, outs, donors, recipients, { data: profile }] = await Promise.all([
      getFbIn(supabase, user.id, y),
      getFbOut(supabase, user.id, y),
      getFbDonors(supabase, user.id),
      getFbRecipients(supabase, user.id),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { ins, outs, donors, recipients, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizeFb(y, data.ins, data.outs);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  const max = Math.max(1, ...s.months);
  const monthName = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-GB' : 'id-ID', { month: 'short', timeZone: 'UTC' });
  const csv = (kind: string) => `/food-bank/ekspor?jenis=${kind}&tahun=${y.year}`;
  const donors = data.donors.filter((d) => s.donors[d.id]).sort((a, b) => s.donors[b.id].kg - s.donors[a.id].kg);
  const recipients = data.recipients.filter((r) => s.recipients[r.id]).sort((a, b) => s.recipients[b.id].kg - s.recipients[a.id].kg);
  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/food-bank/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/food-bank/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('fb.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('fb.stat.rescued')}</span>
            <span className="stat-value">{num(s.rescued)} kg</span>
            <span className="muted">{t('fb.stat.pickups', { n: s.pickups, d: donors.length })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('fb.stat.portions')}</span>
            <span className="stat-value">{f.num(s.portions)}</span>
            <span className="muted">{t('fb.stat.distributed', { kg: num(s.distributed) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('fb.stat.toPeople')}</span>
            <span className="stat-value">{s.toPeoplePct == null ? '—' : `${s.toPeoplePct}%`}</span>
            <span className="muted">{t('fb.rep.wasteLine', { k: num(s.waste.kompos), p: num(s.waste.pakan), b: num(s.waste.buang) })}</span>
          </div>
        </div>

        <h3>{t('fb.rep.monthly')}</h3>
        <div className="kb-bars" role="img" aria-label={t('fb.rep.monthly')}>
          {s.months.map((v, i) => (
            <div key={i} className="kb-bar">
              <span className="kb-bar-v">{v ? num(v) : ''}</span>
              <span className="kb-bar-b" style={{ height: `${Math.round((v / max) * 100)}%` }} />
              <span className="kb-bar-m">{monthName.format(new Date(Date.UTC(y.year, i, 1)))}</span>
            </div>
          ))}
        </div>

        <h3>{t('fb.rep.cats')}</h3>
        <div className="table-wrap">
          <table className="table bank-table">
            <thead>
              <tr>
                <th>{t('fb.category')}</th>
                <th className="num">{t('fb.rep.in')}</th>
                <th className="num">{t('fb.rep.out')}</th>
                <th className="num">{t('fb.rep.waste')}</th>
              </tr>
            </thead>
            <tbody>
              {FB_CATEGORIES.filter((c) => s.cats[c]).map((c) => (
                <tr key={c}>
                  <td>{t('fb.cat.' + c)}</td>
                  <td className="num">{num(s.cats[c].inKg)}</td>
                  <td className="num">{num(s.cats[c].outKg)}</td>
                  <td className="num">{s.cats[c].wasteKg ? num(s.cats[c].wasteKg) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {donors.length > 0 && (
          <>
            <h3>{t('fb.rep.donors')}</h3>
            <div className="table-wrap">
              <table className="table bank-table">
                <tbody>
                  {donors.map((d) => (
                    <tr key={d.id}>
                      <td>
                        {d.name} <span className="muted small-print">{t('fb.don.k.' + d.kind)}</span>
                      </td>
                      <td className="num">{t('kb.rep.times2', { n: s.donors[d.id].n })}</td>
                      <td className="num">{num(s.donors[d.id].kg)} kg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {recipients.length > 0 && (
          <>
            <h3>{t('fb.rep.recipients')}</h3>
            <div className="table-wrap">
              <table className="table bank-table">
                <tbody>
                  {recipients.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {r.name} <span className="muted small-print">{t('fb.rec.k.' + r.kind)}</span>
                      </td>
                      <td className="num">{t('kb.rep.times2', { n: s.recipients[r.id].n })}</td>
                      <td className="num">{num(s.recipients[r.id].kg)} kg</td>
                      <td className="num">{t('fb.portionsN', { n: f.num(s.recipients[r.id].portions) })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="muted small-print">{t('fb.rep.note')}</p>
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <div className="row">
          {(['masuk', 'keluar'] as const).map((k) => (
            <a key={k} className="btn small ghost" href={csv(k)} download>
              <Icon path={mdiFileDelimitedOutline} /> {t('fb.csv.' + k)}
            </a>
          ))}
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
