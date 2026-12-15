import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { DeleteMove, MoveForm } from '@/components/persemaian/Forms';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { stockByBatch } from '@/lib/persemaian';
import { getPsBook } from '@/lib/persemaian-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Bibit keluar per bulan (jual, donasi, tanam sendiri, mati), dengan form catat keluar. */
export default async function MovesPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getPsBook(supabase, user.id);
  } catch {
    return null;
  }
  const stock = stockByBatch(book.batches, book.moves);
  const species = new Map(book.species.map((s) => [s.id, s]));
  const batch = new Map(book.batches.map((b) => [b.id, b]));
  const opts = book.batches
    .filter((b) => stock[b.id] > 0)
    .map((b) => ({ id: b.id, label: `${b.code} · ${species.get(b.species_id)?.name ?? ''}`, stock: stock[b.id], price: species.get(b.species_id)?.price ?? 0, ready: !!b.ready_on, sown: b.sown }))
    .sort((a, b) => Number(b.ready) - Number(a.ready));
  const rows = book.moves.filter((x) => x.date >= m.start && x.date < m.end);
  const given = rows.filter((x) => x.kind !== 'mati').reduce((a, x) => a + x.qty, 0);
  const dead = rows.filter((x) => x.kind === 'mati').reduce((a, x) => a + x.qty, 0);
  const rp = rows.filter((x) => x.kind === 'jual').reduce((a, x) => a + x.qty * x.price, 0);
  return (
    <>
      <section className="card stack tight">
        <h2>{t('ps.o.new')}</h2>
        {opts.length ? <MoveForm userId={user.id} batches={opts} /> : <p className="muted">{t('ps.o.noStock')}</p>}
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/persemaian/keluar?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/persemaian/keluar?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>{t('ps.o.totals', { n: f.num(given), d: f.num(dead), rp: f.rp(rp) })}</p>
        {rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {rows.map((x) => {
              const b = batch.get(x.batch_id);
              return (
                <li key={x.id}>
                  <span className="stack tight">
                    <span>
                      <span className="muted">{f.date(x.date)}</span> · <span className={`eco-badge ps-o-${x.kind}`}>{t('ps.o.k.' + x.kind)}</span> <strong>{species.get(b?.species_id ?? '')?.name}</strong>
                      <span className="muted"> · {b?.code}</span>
                      {x.party && <span> · {x.party}</span>}
                      {x.place && <span className="muted"> · {x.place}</span>}
                      {x.cause && <span className="muted"> · {t('ps.c.' + x.cause)}</span>}
                      {x.note && <span className="muted"> · {x.note}</span>}
                    </span>
                    <DeleteMove id={x.id} />
                  </span>
                  <span className="bank-amount">
                    <strong className={x.kind === 'mati' ? 'muted' : ''}>{t('ps.seedlingsN', { n: f.num(x.qty) })}</strong>
                    {x.kind === 'jual' && <span className="plus small-print">{f.rp(x.qty * x.price)}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
