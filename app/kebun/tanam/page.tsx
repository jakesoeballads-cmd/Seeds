import Link from 'next/link';
import { DeleteKb, PlantingForm, PlantingStatus } from '@/components/kebun/Forms';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import type { KbPlanting } from '@/lib/kebun';
import { getKbPlantings, getKbPlots } from '@/lib/kebun-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Catatan tanam: form, tanaman yang sedang tumbuh, dan yang selesai/gagal 90 hari terakhir. */
export default async function PlantPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  let data;
  try {
    const [plots, plantings] = await Promise.all([getKbPlots(supabase, user.id), getKbPlantings(supabase, user.id, addDays(today, -90))]);
    data = { plots, plantings };
  } catch {
    return null;
  }
  const plotName = new Map(data.plots.map((p) => [p.id, p.name]));
  const growing = data.plantings.filter((p) => p.status === 'tumbuh' || p.status === 'panen');
  const past = data.plantings.filter((p) => p.status === 'selesai' || p.status === 'gagal');
  const Row = ({ p }: { p: KbPlanting }) => (
    <li>
      <span className="stack tight">
        <span>
          <strong>{p.crop}</strong>
          {p.plot_id && <span className="muted"> · {plotName.get(p.plot_id)}</span>}
          {Number(p.quantity) > 0 && (
            <span className="muted">
              {' '}
              · {f.num(Number(p.quantity))} {t('kb.u.' + p.unit)}
            </span>
          )}
        </span>
        <span className="muted small-print">
          {t('kb.plant.on', { date: f.date(p.date) })}
          {p.expected_harvest && <span className={p.status === 'tumbuh' && p.expected_harvest < today ? 'minus' : ''}> · {t('kb.plant.expectedOn', { date: f.date(p.expected_harvest) })}</span>}
          {p.note && ` · ${p.note}`}
        </span>
        <span className="row">
          <PlantingStatus p={p} />
          {(p.status === 'tumbuh' || p.status === 'panen') && (
            <Link className="btn small" href={`/kebun/panen?tanam=${p.id}`}>
              {t('kb.harv.record')}
            </Link>
          )}
          <DeleteKb table="kb_plantings" id={p.id} />
        </span>
      </span>
    </li>
  );
  return (
    <>
      <details className="card" open={data.plantings.length === 0}>
        <summary className="bank-summary">{t('kb.plant.new')}</summary>
        <PlantingForm userId={user.id} plots={data.plots.filter((p) => p.active)} />
      </details>
      <section className="card stack tight">
        <h2>{t('kb.plant.growing', { n: growing.length })}</h2>
        {growing.length === 0 ? (
          <p className="muted">{t('kb.plant.none')}</p>
        ) : (
          <ul className="history bank-entries">
            {growing.map((p) => (
              <Row key={p.id} p={p} />
            ))}
          </ul>
        )}
        {past.length > 0 && (
          <details>
            <summary className="bank-summary">{t('kb.plant.past', { n: past.length })}</summary>
            <ul className="history bank-entries">
              {past.map((p) => (
                <Row key={p.id} p={p} />
              ))}
            </ul>
          </details>
        )}
      </section>
    </>
  );
}
