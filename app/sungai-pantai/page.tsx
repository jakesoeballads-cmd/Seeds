import Link from 'next/link';
import { mdiAccountGroup, mdiPlus, mdiRecycleVariant, mdiRuler, mdiWeightKilogram } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { addDays } from '@/lib/wisata-hijau';
import { health, latestCheck, summarizeSg, wasteByCleanup } from '@/lib/sungai-pantai';
import { getSgBook } from '@/lib/sungai-pantai-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ringkasan: kondisi tiap lokasi, angka tahun ini, aksi bersih terakhir. */
export default async function SgHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getSgBook(supabase, user.id);
  } catch {
    return null;
  }
  const { sites, cleanups, waste, checks } = book;
  if (sites.length === 0 || (cleanups.length === 0 && checks.length === 0)) {
    return (
      <section className="card stack tight">
        <h2>{t('sg.start.title')}</h2>
        <p>{t('rv.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/sungai-pantai/lokasi">{t('sg.start.sites')}</Link>
          </li>
          <li>
            <Link href="/sungai-pantai/aksi">{t('sg.start.cleanup')}</Link>
          </li>
          <li>
            <Link href="/sungai-pantai/pantau">{t('sg.start.check')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const today = todayIn();
  const y = yearRange(null, today);
  const s = summarizeSg(y, cleanups, waste, checks);
  const last = latestCheck(checks);
  const lastClean: Record<string, string> = {};
  for (const c of cleanups) if (!lastClean[c.site_id] || c.date > lastClean[c.site_id]) lastClean[c.site_id] = c.date;
  const stale = addDays(today, -30);
  const w = wasteByCleanup(waste);
  const siteName = new Map(sites.map((x) => [x.id, x.name]));
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/sungai-pantai/aksi">
          <Icon path={mdiPlus} /> {t('sg.cl.new')}
        </Link>
        <Link className="btn ghost" href="/sungai-pantai/pantau">
          <Icon path={mdiPlus} /> {t('sg.ck.new')}
        </Link>
      </div>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('sg.sitesTitle')}</h2>
          <Link href="/sungai-pantai/pantau">{t('sg.nav.checks')}</Link>
        </div>
        <div className="sg-sites">
          {sites
            .filter((x) => x.active)
            .map((x) => {
              const c = last[x.id];
              const h = c ? health(c) : null;
              return (
                <div key={x.id} className={`sg-site${h ? ` sg-site-${h}` : ''}`}>
                  <div className="list-header">
                    <strong>{x.name}</strong>
                    {h ? <span className={`eco-badge sg-h-${h}`}>{t('sg.h.' + h)}</span> : <span className="eco-badge">{t('sg.h.none')}</span>}
                  </div>
                  <span className="small-print muted">
                    {t('sg.k.' + x.kind)}
                    {x.area && ` · ${x.area}`}
                  </span>
                  {c && (
                    <span className="small-print">
                      <span className={`sg-dot sg-c-${c.color}`} aria-hidden /> {t('sg.color.' + c.color)} · {t('sg.trash.' + c.trash)}
                      {c.ph != null && ` · pH ${num(Number(c.ph))}`}
                    </span>
                  )}
                  <span className={`small-print ${!c || c.date < stale ? 'ps-late' : 'muted'}`}>{c ? t('sg.lastCheck', { date: f.date(c.date) }) : t('sg.neverChecked')}</span>
                  <span className="small-print muted">{lastClean[x.id] ? t('sg.lastClean', { date: f.date(lastClean[x.id]) }) : t('sg.neverCleaned')}</span>
                </div>
              );
            })}
        </div>
      </section>
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('sg.stat.kg')}</span>
          <span className="stat-value">
            <Icon path={mdiWeightKilogram} /> {num(s.kg)} kg
          </span>
          <span className="muted">{t('sg.stat.actions', { n: s.actions })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sg.stat.volunteers')}</span>
          <span className="stat-value">
            <Icon path={mdiAccountGroup} /> {f.num(s.volunteers)}
          </span>
          <span className="muted">{t('sg.stat.hours', { n: num(s.personHours) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sg.stat.diverted')}</span>
          <span className="stat-value">
            <Icon path={mdiRecycleVariant} /> {s.divertedPct == null ? '—' : `${s.divertedPct}%`}
          </span>
          <span className="muted">{t('sg.stat.tpa', { kg: num(s.fates.tpa) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sg.stat.length')}</span>
          <span className="stat-value">
            <Icon path={mdiRuler} /> {s.lengthM >= 1000 ? `${num(s.lengthM / 1000)} km` : `${f.num(s.lengthM)} m`}
          </span>
          <span className="muted">{t('sg.stat.checks', { n: s.checks })}</span>
        </div>
      </div>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('sg.recent')}</h2>
          <Link href="/sungai-pantai/laporan">{t('sg.nav.report')}</Link>
        </div>
        {cleanups.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {cleanups.slice(0, 6).map((c) => (
              <li key={c.id}>
                <span>
                  <span className="muted">{f.date(c.date)}</span> · <strong>{siteName.get(c.site_id)}</strong>
                  <span className="muted"> · {t('sg.volN', { n: f.num(c.volunteers) })}</span>
                </span>
                <strong>{num(w[c.id]?.kg ?? 0)} kg</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
