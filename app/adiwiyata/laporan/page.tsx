import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { ActivityList } from '@/components/adiwiyata/ActivityList';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { ADW_COMPONENTS, ADW_KINDS, ADW_TOPICS, KIND_UNIT, summarizeAdw, yearRange } from '@/lib/adiwiyata';
import { getAdwActivities, getAdwMembers, getAdwRecords, getAdwSchools } from '@/lib/adiwiyata-data';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Rekap tahunan untuk berkas Adiwiyata: komponen PBLHS, topik, angka per bulan, tim, sekolah imbas, daftar kegiatan. */
export default async function AdwReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f, lang } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [activities, records, members, schools, { data: profile }] = await Promise.all([
      getAdwActivities(supabase, user.id, y),
      getAdwRecords(supabase, user.id, y),
      getAdwMembers(supabase, user.id),
      getAdwSchools(supabase, user.id),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { activities, records, members, schools, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizeAdw(data.activities, data.records);
  const active = data.members.filter((m) => m.active);
  const kinds = ADW_KINDS.filter((k) => s.totals[k] != null);
  const monthName = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-GB' : 'id-ID', { month: 'short', timeZone: 'UTC' });
  const csv = (kind: string) => `/adiwiyata/ekspor?jenis=${kind}&tahun=${y.year}`;
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });

  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/adiwiyata/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/adiwiyata/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('aw.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('aw.stat.activities')}</span>
            <span className="stat-value">{f.num(s.activities)}</span>
            <span className="muted">{t('aw.rep.participants', { n: f.num(s.participants) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('aw.rep.lesson')}</span>
            <span className="stat-value">{f.num(s.inLesson)}</span>
            <span className="muted">{t('aw.rep.evidence', { n: s.withEvidence })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('aw.stat.team')}</span>
            <span className="stat-value">{f.num(active.filter((m) => m.kader).length)}</span>
            <span className="muted">{t('aw.stat.teamHint', { n: active.length, s: data.schools.length })}</span>
          </div>
        </div>

        <h3>{t('aw.rep.byComponent')}</h3>
        <div className="table-wrap">
          <table className="table bank-table">
            <tbody>
              {ADW_COMPONENTS.map((c) => (
                <tr key={c}>
                  <td>{t('aw.comp.' + c)}</td>
                  <td className="num">{f.num(s.byComponent[c] ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">
          {t('aw.act.topic')}: {ADW_TOPICS.filter((x) => s.byTopic[x]).map((x) => `${t('aw.topic.' + x)} ${s.byTopic[x]}`).join(' · ') || '—'}
        </p>

        <h3>{t('aw.rep.monthly')}</h3>
        <div className="table-wrap">
          <table className="table bank-table adw-months">
            <thead>
              <tr>
                <th>{t('aw.rep.month')}</th>
                <th className="num">{t('aw.stat.activities')}</th>
                {kinds.map((k) => (
                  <th key={k} className="num">
                    {t('aw.kind.' + k)} ({KIND_UNIT[k]})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.months.map((r) => (
                <tr key={r.month}>
                  <td>{monthName.format(new Date(Date.UTC(y.year, r.month - 1, 1)))}</td>
                  <td className="num">{r.activities || '—'}</td>
                  {kinds.map((k) => (
                    <td key={k} className="num">
                      {r.values[k] != null ? num(r.values[k]) : '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>{t('bs.rep.total')}</th>
                <th className="num">{f.num(s.activities)}</th>
                {kinds.map((k) => (
                  <th key={k} className="num">
                    {num(s.totals[k])}
                  </th>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>

        {data.schools.length > 0 && (
          <>
            <h3>{t('aw.school.title')}</h3>
            <p>{data.schools.map((x) => x.name + (x.city ? ` (${x.city})` : '')).join(' · ')}</p>
          </>
        )}

        <h3>{t('aw.rep.list')}</h3>
        <ActivityList rows={data.activities} actions={false} />
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <p className="muted">{t('aw.rep.exportHint')}</p>
        <div className="row">
          <a className="btn small ghost" href={csv('kegiatan')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('aw.rep.csvActivities')}
          </a>
          <a className="btn small ghost" href={csv('catatan')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('aw.rep.csvRecords')}
          </a>
          <a className="btn small ghost" href={csv('tim')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('aw.rep.csvTeam')}
          </a>
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
