import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { KT_ACTS, KT_SCHEMES, summarizeKt } from '@/lib/kth';
import { getKtActivities, getKtChecks, getKtMembers, getKtPlantings, getKtPlots, getKtYields } from '@/lib/kth-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Laporan tahunan kelompok: lahan per skema, penanaman dan daya hidup per jenis, hasil hutan, per anggota, kegiatan. CSV dan cetak. */
export default async function KtReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f, lang } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [members, plots, plantings, checks, yields, activities, { data: profile }] = await Promise.all([
      getKtMembers(supabase, user.id),
      getKtPlots(supabase, user.id),
      getKtPlantings(supabase, user.id, y),
      getKtChecks(supabase, user.id, y.start),
      getKtYields(supabase, user.id, y),
      getKtActivities(supabase, user.id, y),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { members, plots, plantings, checks, yields, activities, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizeKt(y, data.plantings, data.checks, data.yields, data.activities);
  const active = data.plots.filter((p) => p.active);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 2 });
  const max = Math.max(1, ...s.months);
  const monthName = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-GB' : 'id-ID', { month: 'short', timeZone: 'UTC' });
  const csv = (kind: string) => `/kth/ekspor?jenis=${kind}&tahun=${y.year}`;
  const memberRows = data.members.filter((m) => s.members[m.id]).sort((a, b) => s.members[b.id].amount - s.members[a.id].amount);
  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/kth/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/kth/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('kt.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('kt.stat.trees')}</span>
            <span className="stat-value">{f.num(s.trees)}</span>
            <span className="muted">{s.survivalPct == null ? t('kt.check.never') : t('kt.alivePct', { pct: s.survivalPct })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('kt.stat.value')}</span>
            <span className="stat-value">{f.rp(s.amount)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('kb.rep.work')}</span>
            <span className="stat-value">{f.num(s.personHours)}</span>
            <span className="muted">{s.seedlings ? t('kt.rep.seedlings', { n: f.num(s.seedlings) }) : t('kb.rep.workHint')}</span>
          </div>
        </div>

        <h3>{t('kt.rep.land')}</h3>
        <p>
          {KT_SCHEMES.filter((k) => active.some((p) => p.scheme === k))
            .map((k) => `${t('kt.sch.' + k)} ${num(active.filter((p) => p.scheme === k).reduce((a, p) => a + Number(p.area_ha), 0))} ha`)
            .join(' · ') || '—'}
        </p>

        <h3>{t('kt.rep.species')}</h3>
        {s.species.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('kt.species')}</th>
                  <th className="num">{t('kt.rep.planted')}</th>
                  <th className="num">{t('kt.rep.alive')}</th>
                  <th className="num">%</th>
                </tr>
              </thead>
              <tbody>
                {s.species.map((x) => (
                  <tr key={x.species}>
                    <td>{x.species}</td>
                    <td className="num">{f.num(x.planted)}</td>
                    <td className="num">{x.checkedPlanted ? f.num(x.alive) : '—'}</td>
                    <td className="num">{x.checkedPlanted ? Math.round((x.alive / x.checkedPlanted) * 100) : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>{t('bs.rep.total')}</th>
                  <th className="num">{f.num(s.trees)}</th>
                  <th className="num">{f.num(s.alive)}</th>
                  <th className="num">{s.survivalPct ?? '—'}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <h3>{t('kt.rep.monthly')}</h3>
        <div className="kb-bars" role="img" aria-label={t('kt.rep.monthly')}>
          {s.months.map((v, i) => (
            <div key={i} className="kb-bar">
              <span className="kb-bar-v">{v ? f.num(v) : ''}</span>
              <span className="kb-bar-b" style={{ height: `${Math.round((v / max) * 100)}%` }} />
              <span className="kb-bar-m">{monthName.format(new Date(Date.UTC(y.year, i, 1)))}</span>
            </div>
          ))}
        </div>

        <h3>{t('kt.rep.products')}</h3>
        {s.products.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('kt.yield.product')}</th>
                  <th className="num">{t('kb.rep.times')}</th>
                  <th className="num">{t('th.qty')}</th>
                  <th className="num">{t('kt.stat.value')}</th>
                </tr>
              </thead>
              <tbody>
                {s.products.map((x) => (
                  <tr key={x.product + x.unit}>
                    <td>{x.product}</td>
                    <td className="num">{x.n}</td>
                    <td className="num">
                      {num(x.qty)} {t('kt.u.' + x.unit)}
                    </td>
                    <td className="num">{x.amount ? f.rp(x.amount) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {memberRows.length > 0 && (
          <>
            <h3>{t('kt.rep.members')}</h3>
            <div className="table-wrap">
              <table className="table bank-table">
                <tbody>
                  {memberRows.map((m) => (
                    <tr key={m.id}>
                      <td>{m.name}</td>
                      <td className="num">{t('kt.mem.yields', { n: s.members[m.id].n })}</td>
                      <td className="num">{s.members[m.id].amount ? f.rp(s.members[m.id].amount) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <h3>{t('kt.rep.acts')}</h3>
        <div className="table-wrap">
          <table className="table bank-table">
            <tbody>
              {KT_ACTS.filter((k) => s.acts[k]).map((k) => (
                <tr key={k}>
                  <td>{t('kt.act.' + k)}</td>
                  <td className="num">{t('kb.rep.times2', { n: s.acts[k].n })}</td>
                  <td className="num">{t('kt.rep.people', { n: s.acts[k].people })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small-print">{t('kt.rep.note')}</p>
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <div className="row">
          {(['tanam', 'hasil', 'kegiatan'] as const).map((k) => (
            <a key={k} className="btn small ghost" href={csv(k)} download>
              <Icon path={mdiFileDelimitedOutline} /> {t('kt.csv.' + k)}
            </a>
          ))}
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
