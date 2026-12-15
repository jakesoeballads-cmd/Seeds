import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { ActivityForm, DeleteKt } from '@/components/kth/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getKtActivities, getKtPlots } from '@/lib/kth-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Kegiatan kelompok per bulan dan form kegiatan. */
export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, plots] = await Promise.all([getKtActivities(supabase, user.id, m), getKtPlots(supabase, user.id)]);
    data = { rows, plots };
  } catch {
    return null;
  }
  const plotName = new Map(data.plots.map((p) => [p.id, p.name]));
  return (
    <>
      <section className="card stack tight">
        <h2>{t('kt.act.new')}</h2>
        <ActivityForm userId={user.id} plots={data.plots.filter((p) => p.active)} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/kth/kegiatan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/kth/kegiatan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((a) => (
              <li key={a.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(a.date)}</span> · <strong>{t('kt.act.' + a.kind)}</strong>
                    {a.plot_id && <span className="muted"> · {plotName.get(a.plot_id)}</span>}
                    {a.seedlings > 0 && <span> · {t('kt.act.seedlingsN', { n: f.num(a.seedlings) })}</span>}
                    {a.note && <span className="muted"> · {a.note}</span>}
                  </span>
                  <DeleteKt table="kt_activities" id={a.id} />
                </span>
                <span className="bank-amount">
                  {a.participants > 0 && <strong>{t('kt.people', { n: a.participants })}</strong>}
                  {Number(a.hours) > 0 && <span className="muted small-print">{t('kt.hours', { n: f.num(Number(a.hours)) })}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
