import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { DeleteEt, ReadingForm } from '@/components/energi/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { isGas } from '@/lib/energi';
import { getEtBook } from '@/lib/energi-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Catatan produksi per bulan, dengan form catat produksi. */
export default async function ReadingsPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getEtBook(supabase, user.id);
  } catch {
    return null;
  }
  const unit = new Map(book.units.map((u) => [u.id, u]));
  const rows = book.readings.filter((r) => r.date >= m.start && r.date < m.end);
  const kwh = rows.filter((r) => !isGas(unit.get(r.unit_id)?.kind ?? '')).reduce((a, r) => a + Number(r.amount), 0);
  const gas = rows.filter((r) => isGas(unit.get(r.unit_id)?.kind ?? '')).reduce((a, r) => a + Number(r.amount), 0);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  const active = book.units.filter((u) => u.active);
  return (
    <>
      <section className="card stack tight">
        <h2>{t('et.rd.new')}</h2>
        {active.length ? (
          <ReadingForm userId={user.id} units={active} />
        ) : (
          <p className="muted">
            {t('et.noUnits')} <Link href="/energi/unit">{t('et.unit.add')}</Link>
          </p>
        )}
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/energi/produksi?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/energi/produksi?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>{t('et.rd.totals', { k: num(kwh), g: num(gas) })}</p>
        {rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {rows.map((r) => {
              const u = unit.get(r.unit_id);
              return (
                <li key={r.id}>
                  <span className="stack tight">
                    <span>
                      <span className="muted">{f.date(r.date)}</span> · <strong>{u?.name}</strong>
                      <span className="muted">
                        {' '}
                        · {t('et.daysN', { n: r.days })}
                        {r.note && ` · ${r.note}`}
                      </span>
                    </span>
                    <DeleteEt table="et_readings" id={r.id} />
                  </span>
                  <strong className="sg-kg">
                    {num(Number(r.amount))} {isGas(u?.kind ?? '') ? 'm³' : 'kWh'}
                  </strong>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
