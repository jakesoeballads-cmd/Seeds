import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { ActivityForm, DeleteKb } from '@/components/kebun/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { ACT_UNIT } from '@/lib/kebun';
import { getKbActivities, getKbPlots } from '@/lib/kebun-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Perawatan dan kegiatan kebun per bulan: siram, pupuk, kompos, semai, hama, gotong royong, pelatihan. */
export default async function CarePage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, plots] = await Promise.all([getKbActivities(supabase, user.id, m), getKbPlots(supabase, user.id)]);
    data = { rows, plots };
  } catch {
    return null;
  }
  const plotName = new Map(data.plots.map((p) => [p.id, p.name]));
  return (
    <>
      <section className="card stack tight">
        <h2>{t('kb.act.new')}</h2>
        <ActivityForm userId={user.id} plots={data.plots.filter((p) => p.active)} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/kebun/perawatan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/kebun/perawatan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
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
                    <span className="muted">{f.date(a.date)}</span> · <strong>{t('kb.act.' + a.kind)}</strong>
                    {a.plot_id && <span className="muted"> · {plotName.get(a.plot_id)}</span>}
                    {a.participants > 0 && <span className="muted"> · {t('wh.guestsN', { n: a.participants })}</span>}
                    {Number(a.hours) > 0 && <span className="muted"> · {t('rv.hoursN', { n: f.num(Number(a.hours)) })}</span>}
                    {a.note && <span className="muted"> · {a.note}</span>}
                  </span>
                  <DeleteKb table="kb_activities" id={a.id} />
                </span>
                <span className="bank-amount">{ACT_UNIT[a.kind] && Number(a.quantity) > 0 && <strong>{`${f.num(Number(a.quantity))} ${ACT_UNIT[a.kind]}`}</strong>}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
