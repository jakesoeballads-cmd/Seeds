import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { CleanupForm, DeleteSg } from '@/components/sungai-pantai/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { wasteByCleanup } from '@/lib/sungai-pantai';
import { getSgBook } from '@/lib/sungai-pantai-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Aksi bersih per bulan, dengan form aksi baru dan rincian sampah tiap aksi. */
export default async function CleanupsPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getSgBook(supabase, user.id);
  } catch {
    return null;
  }
  const site = new Map(book.sites.map((s) => [s.id, s.name]));
  const w = wasteByCleanup(book.waste);
  const rows = book.cleanups.filter((c) => c.date >= m.start && c.date < m.end);
  const kg = rows.reduce((a, c) => a + (w[c.id]?.kg ?? 0), 0);
  const vol = rows.reduce((a, c) => a + c.volunteers, 0);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  const active = book.sites.filter((s) => s.active);
  return (
    <>
      <section className="card stack tight">
        <h2>{t('sg.cl.new')}</h2>
        {active.length ? (
          <CleanupForm userId={user.id} sites={active} />
        ) : (
          <p className="muted">
            {t('sg.noSites')} <Link href="/sungai-pantai/lokasi">{t('sg.site.add')}</Link>
          </p>
        )}
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/sungai-pantai/aksi?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/sungai-pantai/aksi?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>{t('sg.cl.totals', { n: rows.length, v: f.num(vol), kg: num(kg) })}</p>
        {rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {rows.map((c) => (
              <li key={c.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(c.date)}</span> · <strong>{site.get(c.site_id)}</strong>
                    <span className="muted">
                      {' '}
                      · {t('sg.volN', { n: f.num(c.volunteers) })}
                      {Number(c.hours) > 0 && ` · ${t('sg.hoursN', { n: num(Number(c.hours)) })}`}
                      {c.length_m > 0 && ` · ${f.num(c.length_m)} m`}
                      {c.partner && ` · ${c.partner}`}
                    </span>
                  </span>
                  {w[c.id] && (
                    <span className="row sg-chips">
                      {w[c.id].lines.map((l) => (
                        <span key={l.id} className={`eco-badge sg-f-${l.fate}`} title={t('sg.fate.' + l.fate)}>
                          {t('sg.cat.' + l.category)} {num(Number(l.kg))} kg
                        </span>
                      ))}
                    </span>
                  )}
                  {c.note && <span className="muted small-print">{c.note}</span>}
                  <DeleteSg table="sg_cleanups" id={c.id} />
                </span>
                <strong className="sg-kg">{num(w[c.id]?.kg ?? 0)} kg</strong>
              </li>
            ))}
          </ul>
        )}
        <p className="muted small-print row sg-chips">
          {t('sg.cl.fate')}:
          {(['bank_sampah', 'daur_ulang', 'kompos', 'tpa'] as const).map((x) => (
            <span key={x} className={`eco-badge sg-f-${x}`}>{t('sg.fate.' + x)}</span>
          ))}
        </p>
      </section>
    </>
  );
}
