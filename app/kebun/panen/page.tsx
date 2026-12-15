import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { DeleteKb, HarvestForm } from '@/components/kebun/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getKbHarvests, getKbPlantings, getKbPlots } from '@/lib/kebun-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Panen per bulan dan form panen. ?tanam=<id> mengisi form dari catatan tanam. */
export default async function HarvestPage({ searchParams }: { searchParams: Promise<{ bulan?: string; tanam?: string }> }) {
  const sp = await searchParams;
  const today = todayIn();
  const m = monthRange(sp.bulan, today);
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, plots, plantings] = await Promise.all([getKbHarvests(supabase, user.id, m), getKbPlots(supabase, user.id), getKbPlantings(supabase, user.id, addDays(today, -30))]);
    data = { rows, plots, plantings };
  } catch {
    return null;
  }
  const growing = data.plantings.filter((p) => p.status === 'tumbuh' || p.status === 'panen');
  const from = sp.tanam ? growing.find((p) => p.id === sp.tanam) : undefined;
  const plotName = new Map(data.plots.map((p) => [p.id, p.name]));
  const total = data.rows.reduce((s, h) => s + Number(h.kg), 0);
  const sales = data.rows.reduce((s, h) => s + h.amount, 0);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 2 });
  return (
    <>
      <section className="card stack tight">
        <h2>{t('kb.harv.new')}</h2>
        <HarvestForm key={from?.id ?? 'baru'} userId={user.id} plots={data.plots.filter((p) => p.active)} plantings={growing} from={from} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/kebun/panen?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/kebun/panen?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>
          {t('bs.rep.total')} <strong>{num(total)} kg</strong>
          {sales > 0 && (
            <>
              {' '}
              · {t('kb.stat.sales')} <strong className="plus">{f.rp(sales)}</strong>
            </>
          )}
        </p>
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((h) => (
              <li key={h.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(h.date)}</span> · <strong>{h.crop}</strong>
                    {h.plot_id && <span className="muted"> · {plotName.get(h.plot_id)}</span>} · <span className={`eco-badge kb-use-${h.use}`}>{t('kb.use.' + h.use)}</span>
                    {h.recipient && <span className="muted"> · {h.recipient}</span>}
                    {h.note && <span className="muted"> · {h.note}</span>}
                  </span>
                  <DeleteKb table="kb_harvests" id={h.id} />
                </span>
                <span className="bank-amount">
                  <strong>{num(Number(h.kg))} kg</strong>
                  {h.amount > 0 && <span className="plus small-print">{f.rp(h.amount)}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
