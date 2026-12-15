import Link from 'next/link';
import { mdiAccountGroupOutline, mdiBeehiveOutline, mdiHeartPulse, mdiPlus, mdiTreeOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { checksByPlanting, dueChecks, KT_SCHEMES, summarizeKt } from '@/lib/kth';
import { getKtActivities, getKtChecks, getKtMembers, getKtPlantings, getKtPlots, getKtYields } from '@/lib/kth-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Ringkasan: angka tahun ini, penanaman yang perlu dicek, lahan per skema, hasil hutan terakhir. */
export default async function KtHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  const y = yearRange(null, today);
  const since = addDays(today, -3 * 365);
  let data;
  try {
    const [members, plots, plantings, checks, yields, activities] = await Promise.all([
      getKtMembers(supabase, user.id),
      getKtPlots(supabase, user.id),
      getKtPlantings(supabase, user.id, { start: since, end: addDays(today, 2) }),
      getKtChecks(supabase, user.id, since),
      getKtYields(supabase, user.id, y),
      getKtActivities(supabase, user.id, y),
    ]);
    data = { members, plots, plantings, checks, yields, activities };
  } catch {
    return null;
  }
  const { members, plots, plantings, checks, yields, activities } = data;
  if (members.length === 0 && plots.length === 0 && plantings.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('kt.start.title')}</h2>
        <p>{t('rv.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/kth/anggota">{t('kt.start.members')}</Link>
          </li>
          <li>
            <Link href="/kth/tanam">{t('kt.start.plant')}</Link>
          </li>
          <li>
            <Link href="/kth/hasil">{t('kt.start.yield')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const s = summarizeKt(y, plantings, checks, yields, activities);
  const all = summarizeKt({ start: since, end: '9999-12-31' }, plantings, checks, [], []);
  const byP = checksByPlanting(checks);
  const due = dueChecks(plantings, byP, today);
  const active = plots.filter((p) => p.active);
  const ha = active.reduce((a, p) => a + Number(p.area_ha), 0);
  const bySchema = KT_SCHEMES.map((k) => ({ k, ha: active.filter((p) => p.scheme === k).reduce((a, p) => a + Number(p.area_ha), 0), n: active.filter((p) => p.scheme === k).length })).filter((x) => x.n);
  const plotName = new Map(plots.map((p) => [p.id, p.name]));
  const memberName = new Map(members.map((m) => [m.id, m.name]));
  const num = (n: number) => f.num(n, { maximumFractionDigits: 2 });
  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/kth/tanam">
          <Icon path={mdiPlus} /> {t('kt.plant.new')}
        </Link>
        <Link className="btn ghost" href="/kth/hasil">
          <Icon path={mdiPlus} /> {t('kt.yield.new')}
        </Link>
        <Link className="btn ghost" href="/kth/kegiatan">
          <Icon path={mdiPlus} /> {t('kt.act.new')}
        </Link>
      </div>
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('kt.stat.trees')}</span>
          <span className="stat-value">
            <Icon path={mdiTreeOutline} /> {f.num(s.trees)}
          </span>
          <span className="muted">{t('kt.stat.species', { n: s.species.length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('kt.stat.survival')}</span>
          <span className="stat-value">
            <Icon path={mdiHeartPulse} /> {all.survivalPct == null ? '—' : `${all.survivalPct}%`}
          </span>
          <span className="muted">{t('kt.stat.survivalHint')}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('kt.stat.value')}</span>
          <span className="stat-value">
            <Icon path={mdiBeehiveOutline} /> {f.rp(s.amount)}
          </span>
          <span className="muted">{t('kt.stat.products', { n: s.products.length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('kt.stat.members')}</span>
          <span className="stat-value">
            <Icon path={mdiAccountGroupOutline} /> {members.filter((m) => m.active).length}
          </span>
          <span className="muted">{t('kt.stat.area', { ha: num(ha), n: active.length })}</span>
        </div>
      </div>
      {due.length > 0 && (
        <section className="card stack tight">
          <div className="list-header">
            <h2>{t('kt.due')}</h2>
            <Link href="/kth/tanam">{t('kt.nav.plant')}</Link>
          </div>
          <ul className="history bank-entries">
            {due.slice(0, 8).map((p) => (
              <li key={p.id}>
                <span>
                  <strong>{p.species}</strong> · {t('kt.trees', { n: f.num(p.count) })}
                  {p.plot_id && <span className="muted"> · {plotName.get(p.plot_id)}</span>}
                  <span className="muted small-print"> · {byP[p.id]?.length ? t('kt.due.last', { date: f.date(byP[p.id][0].date) }) : t('kt.due.planted', { date: f.date(p.date) })}</span>
                </span>
                <Link className="btn small" href={`/kth/tanam?tahun=${p.date.slice(0, 4)}`}>
                  {t('kt.check.open')}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {bySchema.length > 0 && (
        <section className="card stack tight">
          <div className="list-header">
            <h2>{t('kt.plot.title')}</h2>
            <Link href="/kth/anggota">{t('kt.nav.members')}</Link>
          </div>
          <div className="kb-map">
            {bySchema.map((x) => (
              <div key={x.k} className="kb-plot on">
                <strong>{t('kt.sch.' + x.k)}</strong>
                <span className="muted small-print">{t('kt.stat.area', { ha: num(x.ha), n: x.n })}</span>
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('kt.recent')}</h2>
          <Link href="/kth/hasil">{t('kt.nav.yield')}</Link>
        </div>
        {yields.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {yields.slice(0, 6).map((x) => (
              <li key={x.id}>
                <span>
                  <span className="muted">{f.date(x.date)}</span> · <strong>{x.product}</strong>
                  {x.member_id && <span className="muted"> · {memberName.get(x.member_id)}</span>}
                </span>
                <span className="bank-amount">
                  <strong>
                    {num(Number(x.quantity))} {t('kt.u.' + x.unit)}
                  </strong>
                  {Number(x.amount) > 0 && <span className="plus small-print">{f.rp(Number(x.amount))}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
