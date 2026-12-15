import Link from 'next/link';
import { mdiBasketOutline, mdiCashMultiple, mdiHandHeartOutline, mdiPlus, mdiRecycle } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { cropsByPlot, summarizeKb, upcomingHarvests } from '@/lib/kebun';
import { getKbActivities, getKbHarvests, getKbPlantings, getKbPlots } from '@/lib/kebun-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Ringkasan kebun: angka tahun ini, siap panen, peta bedeng dengan tanaman yang sedang tumbuh, panen terakhir. */
export default async function KbHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  const y = yearRange(null, today);
  let data;
  try {
    const [plots, plantings, harvests, activities] = await Promise.all([
      getKbPlots(supabase, user.id),
      getKbPlantings(supabase, user.id, addDays(today, -90)),
      getKbHarvests(supabase, user.id, y),
      getKbActivities(supabase, user.id, y),
    ]);
    data = { plots, plantings, harvests, activities };
  } catch {
    return null;
  }
  const { plots, plantings, harvests, activities } = data;
  if (plots.length === 0 && plantings.length === 0 && harvests.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('kb.start.title')}</h2>
        <p>{t('rv.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/kebun/bedeng">{t('kb.start.plots')}</Link>
          </li>
          <li>
            <Link href="/kebun/tanam">{t('kb.start.plant')}</Link>
          </li>
          <li>
            <Link href="/kebun/panen">{t('kb.start.harvest')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const s = summarizeKb(y, harvests, activities);
  const soon = upcomingHarvests(plantings, today);
  const byPlot = cropsByPlot(plantings);
  const plotName = new Map(plots.map((p) => [p.id, p.name]));
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/kebun/panen">
          <Icon path={mdiPlus} /> {t('kb.harv.new')}
        </Link>
        <Link className="btn ghost" href="/kebun/tanam">
          <Icon path={mdiPlus} /> {t('kb.plant.new')}
        </Link>
        <Link className="btn ghost" href="/kebun/perawatan">
          <Icon path={mdiPlus} /> {t('kb.act.new')}
        </Link>
      </div>
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('kb.stat.harvest')}</span>
          <span className="stat-value">
            <Icon path={mdiBasketOutline} /> {num(s.kg)} kg
          </span>
          <span className="muted">{t('kb.stat.crops', { n: s.crops.length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('kb.stat.shared')}</span>
          <span className="stat-value">
            <Icon path={mdiHandHeartOutline} /> {num(s.byUse.dibagi + s.byUse.donasi + s.byUse.konsumsi)} kg
          </span>
          <span className="muted">{t('kb.stat.donated', { kg: num(s.byUse.donasi) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('kb.stat.sales')}</span>
          <span className="stat-value">
            <Icon path={mdiCashMultiple} /> {f.rp(s.sales)}
          </span>
          <span className="muted">{t('kb.stat.soldKg', { kg: num(s.byUse.dijual) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('kb.stat.organic')}</span>
          <span className="stat-value">
            <Icon path={mdiRecycle} /> {num(s.organicIn)} kg
          </span>
          <span className="muted">{t('kb.stat.compost', { kg: num(s.compost) })}</span>
        </div>
      </div>
      {soon.length > 0 && (
        <section className="card stack tight">
          <h2>{t('kb.soon')}</h2>
          <ul className="history bank-entries">
            {soon.map((p) => (
              <li key={p.id}>
                <span>
                  <strong>{p.crop}</strong>
                  {p.plot_id && <span className="muted"> · {plotName.get(p.plot_id)}</span>}
                  <span className={p.expected_harvest! < today ? 'minus small-print' : 'muted small-print'}> · {t('kb.plant.expectedOn', { date: f.date(p.expected_harvest!) })}</span>
                </span>
                <Link className="btn small" href={`/kebun/panen?tanam=${p.id}`}>
                  {t('kb.harv.record')}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {plots.length > 0 && (
        <section className="card stack tight">
          <div className="list-header">
            <h2>{t('kb.plot.title')}</h2>
            <Link href="/kebun/bedeng">{t('kb.nav.plots')}</Link>
          </div>
          <div className="kb-map">
            {plots
              .filter((p) => p.active)
              .map((p) => (
                <div key={p.id} className={`kb-plot kb-${p.kind}${byPlot[p.id] ? ' on' : ''}`}>
                  <strong>{p.name}</strong>
                  <span className="muted small-print">
                    {t('kb.kind.' + p.kind)}
                    {Number(p.area_m2) > 0 && ` · ${num(Number(p.area_m2))} m²`}
                  </span>
                  <span className="small-print">{byPlot[p.id]?.map((x) => x.crop).join(', ') || t('kb.plot.empty1')}</span>
                </div>
              ))}
          </div>
        </section>
      )}
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('kb.recent')}</h2>
          <Link href="/kebun/laporan">{t('kb.nav.report')}</Link>
        </div>
        {harvests.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {harvests.slice(0, 6).map((h) => (
              <li key={h.id}>
                <span>
                  <span className="muted">{f.date(h.date)}</span> · <strong>{h.crop}</strong>
                  {h.plot_id && <span className="muted"> · {plotName.get(h.plot_id)}</span>} · <span className={`eco-badge kb-use-${h.use}`}>{t('kb.use.' + h.use)}</span>
                </span>
                <strong>{num(Number(h.kg))} kg</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
