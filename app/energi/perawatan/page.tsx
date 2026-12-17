import Link from 'next/link';
import { DeleteEt, MaintForm, ResolveFault } from '@/components/energi/Forms';
import { getEtBook } from '@/lib/energi-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Perawatan dan gangguan: gangguan yang belum beres di atas, lalu riwayat. */
export default async function MaintPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getEtBook(supabase, user.id);
  } catch {
    return null;
  }
  const unit = new Map(book.units.map((u) => [u.id, u.name]));
  const open = book.maint.filter((m) => m.kind === 'gangguan' && !m.resolved);
  const history = book.maint.filter((m) => !(m.kind === 'gangguan' && !m.resolved)).slice(0, 60);
  const active = book.units.filter((u) => u.active);
  const line = (m: (typeof book.maint)[number]) => (
    <span>
      <span className="muted">{f.date(m.date)}</span> · <span className={`eco-badge et-mt-${m.kind}`}>{t('et.mt.k.' + m.kind)}</span> <strong>{unit.get(m.unit_id)}</strong>
      <span className="muted">
        {Number(m.downtime_h) > 0 && ` · ${t('et.mt.downN', { n: f.num(Number(m.downtime_h), { maximumFractionDigits: 1 }) })}`}
        {m.note && ` · ${m.note}`}
      </span>
    </span>
  );
  return (
    <>
      <section className="card stack tight">
        <h2>{t('et.mt.new')}</h2>
        {active.length ? (
          <MaintForm userId={user.id} units={active} />
        ) : (
          <p className="muted">
            {t('et.noUnits')} <Link href="/energi/unit">{t('et.unit.add')}</Link>
          </p>
        )}
      </section>
      {open.length > 0 && (
        <section className="card stack tight fb-urgent">
          <h2>{t('et.mt.open', { n: open.length })}</h2>
          <ul className="history bank-entries">
            {open.map((m) => (
              <li key={m.id}>
                <span className="stack tight">
                  {line(m)}
                  <ResolveFault id={m.id} />
                </span>
                {m.cost > 0 && <strong>{f.rp(m.cost)}</strong>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card stack tight">
        <h2>{t('et.mt.history')}</h2>
        {history.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {history.map((m) => (
              <li key={m.id}>
                <span className="stack tight">
                  {line(m)}
                  <DeleteEt table="et_maint" id={m.id} />
                </span>
                {m.cost > 0 ? <strong>{f.rp(m.cost)}</strong> : <span />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
