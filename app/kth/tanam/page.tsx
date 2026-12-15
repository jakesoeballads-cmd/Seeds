import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { CheckForm, DeleteKt, PlantingForm } from '@/components/kth/Forms';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { checksByPlanting, survival } from '@/lib/kth';
import { getKtChecks, getKtPlantings, getKtPlots } from '@/lib/kth-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Penanaman setahun, dengan daya hidup dan form cek tumbuh per penanaman. */
export default async function PlantPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, plots, checks] = await Promise.all([getKtPlantings(supabase, user.id, y), getKtPlots(supabase, user.id), getKtChecks(supabase, user.id, y.start)]);
    data = { rows, plots, checks };
  } catch {
    return null;
  }
  const byP = checksByPlanting(data.checks);
  const plotName = new Map(data.plots.map((p) => [p.id, p.name]));
  const total = data.rows.reduce((a, p) => a + p.count, 0);
  return (
    <>
      <section className="card stack tight">
        <h2>{t('kt.plant.new')}</h2>
        <PlantingForm userId={user.id} plots={data.plots.filter((p) => p.active)} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/kth/tanam?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{y.year}</h2>
          <Link className="btn small ghost" href={`/kth/tanam?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>
          {t('bs.rep.total')} <strong>{t('kt.trees', { n: f.num(total) })}</strong>
        </p>
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((p) => {
              const sv = survival(p, byP[p.id]);
              return (
                <li key={p.id} className="kt-planting">
                  <span className="stack tight">
                    <span>
                      <span className="muted">{f.date(p.date)}</span> · <strong>{p.species}</strong>
                      {p.plot_id && <span className="muted"> · {plotName.get(p.plot_id)}</span>}
                      <span className="muted"> · {t('kt.src.' + p.source)}</span>
                      {p.note && <span className="muted"> · {p.note}</span>}
                    </span>
                    {sv && (
                      <span className="small-print">
                        {t('kt.check.last', { alive: f.num(sv.alive), planted: f.num(sv.planted), date: f.date(sv.date) })}
                      </span>
                    )}
                    <span className="row">
                      <CheckForm userId={user.id} p={p} />
                      <DeleteKt table="kt_plantings" id={p.id} />
                    </span>
                  </span>
                  <span className="bank-amount">
                    <strong>{f.num(p.count)}</strong>
                    {sv ? <span className={`eco-badge ${sv.pct >= 80 ? 'kt-good' : sv.pct >= 60 ? 'kt-mid' : 'kt-low'}`}>{t('kt.alivePct', { pct: sv.pct })}</span> : <span className="muted small-print">{t('kt.check.never')}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="muted small-print">{t('kt.check.hint')}</p>
      </section>
    </>
  );
}
