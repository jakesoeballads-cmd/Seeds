import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { summarizePs } from '@/lib/persemaian';
import { getPsBook } from '@/lib/persemaian-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Laporan tahunan: bibit tersalur per bulan, per jenis (disemai, % hidup, tersalur, mati, stok), penerima. CSV dan cetak. */
export default async function PsReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f, lang } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [book, { data: profile }] = await Promise.all([getPsBook(supabase, user.id), supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()]);
    data = { ...book, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizePs(y, data.species, data.batches, data.moves);
  const max = Math.max(1, ...s.months);
  const monthName = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-GB' : 'id-ID', { month: 'short', timeZone: 'UTC' });
  const species = data.species.filter((x) => s.species[x.id]).sort((a, b) => s.species[b.id].out - s.species[a.id].out || a.name.localeCompare(b.name));
  const parties = Object.entries(s.parties).sort((a, b) => b[1].qty - a[1].qty);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/persemaian/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/persemaian/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('ps.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('ps.stat.out')}</span>
            <span className="stat-value">{f.num(s.distributed)}</span>
            <span className="muted">{t('ps.stat.outSplit', { j: f.num(s.out.jual), d: f.num(s.out.donasi), t: f.num(s.out.tanam) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('ps.stat.sown')}</span>
            <span className="stat-value">{f.num(s.sown)}</span>
            <span className="muted">{t('ps.rep.aliveLine', { p: s.alivePct == null ? '—' : `${s.alivePct}%`, d: f.num(s.out.mati) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('ps.stat.revenue')}</span>
            <span className="stat-value">{f.rp(s.revenue)}</span>
            <span className="muted">{t('ps.stat.stockLine', { n: f.num(s.stock) })}</span>
          </div>
        </div>

        <h3>{t('ps.rep.monthly')}</h3>
        <div className="kb-bars" role="img" aria-label={t('ps.rep.monthly')}>
          {s.months.map((v, i) => (
            <div key={i} className="kb-bar">
              <span className="kb-bar-v">{v ? f.num(v) : ''}</span>
              <span className="kb-bar-b" style={{ height: `${Math.round((v / max) * 100)}%` }} />
              <span className="kb-bar-m">{monthName.format(new Date(Date.UTC(y.year, i, 1)))}</span>
            </div>
          ))}
        </div>

        <h3>{t('ps.rep.species')}</h3>
        <div className="table-wrap">
          <table className="table bank-table">
            <thead>
              <tr>
                <th>{t('ps.species')}</th>
                <th className="num">{t('ps.rep.sown')}</th>
                <th className="num">{t('ps.rep.alive')}</th>
                <th className="num">{t('ps.rep.out')}</th>
                <th className="num">{t('ps.rep.dead')}</th>
                <th className="num">{t('ps.stockNow')}</th>
              </tr>
            </thead>
            <tbody>
              {species.map((x) => {
                const r = s.species[x.id];
                return (
                  <tr key={x.id}>
                    <td>
                      {x.name} {x.latin && <em className="muted small-print">{x.latin}</em>}
                    </td>
                    <td className="num">{r.sown ? f.num(r.sown) : '—'}</td>
                    <td className="num">{pct(r.alive, r.checked)}</td>
                    <td className="num">{f.num(r.out)}</td>
                    <td className="num">{r.dead ? f.num(r.dead) : '—'}</td>
                    <td className="num">{f.num(r.stock)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {parties.length > 0 && (
          <>
            <h3>{t('ps.rep.parties')}</h3>
            <div className="table-wrap">
              <table className="table bank-table">
                <tbody>
                  {parties.slice(0, 20).map(([name, p]) => (
                    <tr key={name}>
                      <td>{name}</td>
                      <td className="num">{t('kb.rep.times2', { n: p.n })}</td>
                      <td className="num">{t('ps.seedlingsN', { n: f.num(p.qty) })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="muted small-print">{t('ps.rep.note')}</p>
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <div className="row">
          {(['batch', 'keluar'] as const).map((k) => (
            <a key={k} className="btn small ghost" href={`/persemaian/ekspor?jenis=${k}&tahun=${y.year}`} download>
              <Icon path={mdiFileDelimitedOutline} /> {t('ps.csv.' + k)}
            </a>
          ))}
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
