import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { DeleteRow } from '@/components/adiwiyata/DeleteRow';
import { RecordForm } from '@/components/adiwiyata/RecordForm';
import { Icon } from '@/components/Icon';
import { KIND_UNIT } from '@/lib/adiwiyata';
import { getAdwRecords } from '@/lib/adiwiyata-data';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Catatan rutin per bulan: sampah, kompos, tanaman, biopori, listrik, air. */
export default async function RecordsPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let rows;
  try {
    rows = await getAdwRecords(supabase, user.id, m);
  } catch {
    return null;
  }
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(r.kind, (totals.get(r.kind) ?? 0) + Number(r.quantity));

  return (
    <>
      <section className="card stack tight">
        <h2>{t('aw.rec.new')}</h2>
        <RecordForm userId={user.id} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/adiwiyata/catatan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/adiwiyata/catatan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        {totals.size > 0 && (
          <p>
            {[...totals.entries()].map(([k, q]) => `${t('aw.kind.' + k)} ${f.num(q, { maximumFractionDigits: 1 })} ${KIND_UNIT[k as keyof typeof KIND_UNIT]}`).join(' · ')}
          </p>
        )}
        {rows.length === 0 ? (
          <p className="muted">{t('aw.rec.none')}</p>
        ) : (
          <ul className="history bank-entries">
            {rows.map((r) => (
              <li key={r.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(r.date)}</span> · {t('aw.kind.' + r.kind)}
                    {r.note && <span className="muted"> · {r.note}</span>}
                  </span>
                  <DeleteRow table="adw_records" id={r.id} />
                </span>
                <span className="bank-amount">
                  <strong>
                    {f.num(Number(r.quantity), { maximumFractionDigits: 2 })} {KIND_UNIT[r.kind]}
                  </strong>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
