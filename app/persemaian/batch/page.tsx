import Link from 'next/link';
import { BatchActions, BatchForm } from '@/components/persemaian/Forms';
import { todayIn } from '@/lib/bank-sampah';
import { batchStatus, stockByBatch, type PsBatch } from '@/lib/persemaian';
import { getPsBook } from '@/lib/persemaian-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Batch semai: form batch baru, batch yang masih ada bibitnya, dan batch yang sudah habis. */
export default async function BatchPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getPsBook(supabase, user.id);
  } catch {
    return null;
  }
  const today = todayIn();
  const stock = stockByBatch(book.batches, book.moves);
  const sp = new Map(book.species.map((s) => [s.id, s]));
  const outBy: Record<string, number> = {};
  for (const m of book.moves) outBy[m.batch_id] = (outBy[m.batch_id] ?? 0) + m.qty;
  const live = book.batches.filter((b) => stock[b.id] > 0);
  const done = book.batches.filter((b) => stock[b.id] <= 0);
  const row = (b: PsBatch) => {
    const s = sp.get(b.species_id);
    const st = batchStatus(b, stock[b.id], s?.days_ready ?? 90, today);
    const pct = b.alive == null ? null : Math.round((b.alive / b.sown_qty) * 100);
    return (
      <li key={b.id} className="ps-batch">
        <div className="list-header">
          <span>
            <strong>{b.code}</strong> · {s?.name}
            <span className="muted small-print">
              {' '}
              · {t('ps.m.' + b.method)} · {f.date(b.sown)}
              {b.place && ` · ${b.place}`}
            </span>
          </span>
          <span className={`eco-badge ps-st-${st.status}`}>{t('ps.st.' + st.status)}</span>
        </div>
        <div className="ps-nums">
          <span>
            <small className="muted">{t('ps.b.qty')}</small> {f.num(b.sown_qty)}
          </span>
          <span>
            <small className="muted">{t('ps.b.alive')}</small> {b.alive == null ? '—' : `${f.num(b.alive)} (${pct}%)`}
          </span>
          <span>
            <small className="muted">{t('ps.b.out')}</small> {f.num(outBy[b.id] ?? 0)}
          </span>
          <span>
            <small className="muted">{t('ps.stockNow')}</small> <strong>{f.num(Math.max(0, stock[b.id]))}</strong>
          </span>
        </div>
        {st.status !== 'habis' && (
          <p className={`small-print ${st.late ? 'ps-late' : 'muted'}`}>{b.ready_on ? t('ps.b.readyOn', { date: f.date(b.ready_on) }) : t(st.late ? 'ps.b.dueLate' : 'ps.b.due', { date: f.date(st.due) })}</p>
        )}
        {b.note && <p className="muted small-print">{b.note}</p>}
        <BatchActions b={b} />
      </li>
    );
  };
  return (
    <>
      <section className="card stack tight">
        <h2>{t('ps.b.new')}</h2>
        {book.species.some((s) => s.active) ? (
          <BatchForm userId={user.id} species={book.species.filter((s) => s.active)} batches={book.batches} />
        ) : (
          <p className="muted">
            {t('ps.b.noSpecies')} <Link href="/persemaian/jenis">{t('ps.sp.add')}</Link>
          </p>
        )}
      </section>
      <section className="card stack tight">
        <h2>{t('ps.b.live', { n: live.length })}</h2>
        {live.length === 0 ? <p className="muted">{t('ps.b.none')}</p> : <ul className="history ps-batches">{live.map(row)}</ul>}
      </section>
      {done.length > 0 && (
        <details className="card">
          <summary>{t('ps.b.done', { n: done.length })}</summary>
          <ul className="history ps-batches">{done.map(row)}</ul>
        </details>
      )}
    </>
  );
}
