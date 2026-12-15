import Link from 'next/link';
import { mdiAlertOutline, mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { InputForm } from '@/components/tani-organik/Forms';
import { DeleteOg } from '@/components/tani-organik/Lands';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getOgInputs, getOgLands } from '@/lib/tani-organik-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Catatan input per bulan dan form input. */
export default async function InputsPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, lands] = await Promise.all([getOgInputs(supabase, user.id, m), getOgLands(supabase, user.id)]);
    data = { rows, lands };
  } catch {
    return null;
  }
  const landName = new Map(data.lands.map((l) => [l.id, l.name]));
  return (
    <>
      <section className="card stack tight">
        <h2>{t('og.in.new')}</h2>
        <InputForm userId={user.id} lands={data.lands.filter((l) => l.active)} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/tani-organik/input?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/tani-organik/input?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((i) => (
              <li key={i.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(i.date)}</span> · <strong>{i.product}</strong> · <span className="eco-badge">{t('og.ik.' + i.kind)}</span>
                    {i.land_id && <span className="muted"> · {landName.get(i.land_id)}</span>}
                    <span className="muted"> · {t('og.src.' + i.source)}{i.supplier && ` (${i.supplier})`}</span>
                    {i.note && <span className="muted"> · {i.note}</span>}
                  </span>
                  {!i.allowed && (
                    <span className="minus small-print">
                      <Icon path={mdiAlertOutline} /> {t('og.in.notAllowed')}
                    </span>
                  )}
                  <DeleteOg table="og_inputs" id={i.id} />
                </span>
                <strong className="nowrap">{Number(i.quantity) > 0 ? `${f.num(Number(i.quantity))} ${i.unit}` : ''}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
