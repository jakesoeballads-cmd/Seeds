import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { CheckForm, DeleteSg } from '@/components/sungai-pantai/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { health, latestCheck } from '@/lib/sungai-pantai';
import { getSgBook } from '@/lib/sungai-pantai-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Pemantauan lokasi: form, kondisi terakhir tiap lokasi, dan riwayat per bulan. */
export default async function ChecksPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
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
  const last = latestCheck(book.checks);
  const rows = book.checks.filter((c) => c.date >= m.start && c.date < m.end);
  const active = book.sites.filter((s) => s.active);
  return (
    <>
      <section className="card stack tight">
        <h2>{t('sg.ck.new')}</h2>
        {active.length ? (
          <CheckForm userId={user.id} sites={active} />
        ) : (
          <p className="muted">
            {t('sg.noSites')} <Link href="/sungai-pantai/lokasi">{t('sg.site.add')}</Link>
          </p>
        )}
        <p className="muted small-print">{t('sg.ck.hint')}</p>
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/sungai-pantai/pantau?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/sungai-pantai/pantau?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        {rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {rows.map((c) => {
              const h = health(c);
              return (
                <li key={c.id}>
                  <span className="stack tight">
                    <span>
                      <span className="muted">{f.date(c.date)}</span> · <strong>{site.get(c.site_id)}</strong>
                      {last[c.site_id]?.id === c.id && <span className="muted small-print"> · {t('sg.ck.latest')}</span>}
                    </span>
                    <span className="muted small-print">
                      <span className={`sg-dot sg-c-${c.color}`} aria-hidden /> {t('sg.color.' + c.color)} · {t('sg.trash.' + c.trash)}
                      {c.smell && ` · ${t('sg.ck.smelly')}`}
                      {c.ph != null && ` · pH ${f.num(Number(c.ph), { maximumFractionDigits: 1 })}`}
                      {c.note && ` · ${c.note}`}
                    </span>
                    <DeleteSg table="sg_checks" id={c.id} />
                  </span>
                  <span className={`eco-badge sg-h-${h}`}>{t('sg.h.' + h)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
