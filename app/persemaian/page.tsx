import Link from 'next/link';
import { mdiCheckCircleOutline, mdiPlus, mdiPotMixOutline, mdiSeedOutline, mdiTreeOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { addDaysIso, batchStatus, stockByBatch, summarizePs } from '@/lib/persemaian';
import { getPsBook } from '@/lib/persemaian-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ringkasan: bibit siap salur, batch yang perlu dicek, angka tahun ini, stok per jenis, catatan keluar terakhir. */
export default async function PsHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getPsBook(supabase, user.id);
  } catch {
    return null;
  }
  const { species, batches, moves } = book;
  if (batches.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('ps.start.title')}</h2>
        <p>{t('rv.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/persemaian/jenis">{t('ps.start.species')}</Link>
          </li>
          <li>
            <Link href="/persemaian/batch">{t('ps.start.batch')}</Link>
          </li>
          <li>
            <Link href="/persemaian/keluar">{t('ps.start.out')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const today = todayIn();
  const y = yearRange(null, today);
  const s = summarizePs(y, species, batches, moves);
  const stock = stockByBatch(batches, moves);
  const sp = new Map(species.map((x) => [x.id, x]));
  const live = batches.filter((b) => stock[b.id] > 0).map((b) => ({ b, ...batchStatus(b, stock[b.id], sp.get(b.species_id)?.days_ready ?? 90, today) }));
  const ready = live.filter((x) => x.status === 'siap' || x.late);
  const weekAgo = addDaysIso(today, -14);
  const check = live.filter((x) => x.status === 'cek' && x.b.sown <= weekAgo);
  const readyN = live.filter((x) => x.status === 'siap').reduce((a, x) => a + stock[x.b.id], 0);
  const perSpecies = species
    .map((x) => ({ x, n: live.filter((l) => l.b.species_id === x.id).reduce((a, l) => a + stock[l.b.id], 0) }))
    .filter((p) => p.n > 0)
    .sort((a, b) => b.n - a.n);
  const batch = new Map(batches.map((b) => [b.id, b]));
  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/persemaian/keluar">
          <Icon path={mdiPlus} /> {t('ps.o.new')}
        </Link>
        <Link className="btn ghost" href="/persemaian/batch">
          <Icon path={mdiPlus} /> {t('ps.b.new')}
        </Link>
      </div>
      {(ready.length > 0 || check.length > 0) && (
        <section className="card stack tight">
          {ready.length > 0 && (
            <>
              <h2>
                <Icon path={mdiCheckCircleOutline} /> {t('ps.readyTitle')}
              </h2>
              <ul className="history bank-entries">
                {ready.map(({ b, status }) => (
                  <li key={b.id}>
                    <span>
                      <strong>{sp.get(b.species_id)?.name}</strong> <span className="muted">· {b.code}</span>
                      {status !== 'siap' && <span className="ps-late small-print"> · {t('ps.notMarked')}</span>}
                    </span>
                    <strong>{t('ps.seedlingsN', { n: f.num(stock[b.id]) })}</strong>
                  </li>
                ))}
              </ul>
            </>
          )}
          {check.length > 0 && (
            <>
              <h2>{t('ps.checkTitle')}</h2>
              <ul className="history bank-entries">
                {check.map(({ b }) => (
                  <li key={b.id}>
                    <span>
                      <strong>{sp.get(b.species_id)?.name}</strong> <span className="muted">· {b.code} · {t('ps.sownOn', { date: f.date(b.sown) })}</span>
                    </span>
                    <Link className="btn small ghost" href="/persemaian/batch">
                      {t('ps.b.check')}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('ps.stat.out')}</span>
          <span className="stat-value">
            <Icon path={mdiTreeOutline} /> {f.num(s.distributed)}
          </span>
          <span className="muted">{t('ps.stat.outSplit', { j: f.num(s.out.jual), d: f.num(s.out.donasi), t: f.num(s.out.tanam) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('ps.stat.sown')}</span>
          <span className="stat-value">
            <Icon path={mdiSeedOutline} /> {f.num(s.sown)}
          </span>
          <span className="muted">{t('ps.stat.batches', { n: s.batches })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('ps.stat.alive')}</span>
          <span className="stat-value">{s.alivePct == null ? '—' : `${s.alivePct}%`}</span>
          <span className="muted">{t('ps.stat.dead', { n: f.num(s.out.mati) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('ps.stat.stock')}</span>
          <span className="stat-value">
            <Icon path={mdiPotMixOutline} /> {f.num(s.stock)}
          </span>
          <span className="muted">{t('ps.stat.ready', { n: f.num(readyN) })}</span>
        </div>
      </div>
      {perSpecies.length > 0 && (
        <section className="card stack tight">
          <div className="list-header">
            <h2>{t('ps.stockTitle')}</h2>
            <Link href="/persemaian/batch">{t('ps.nav.batch')}</Link>
          </div>
          <div className="kb-map">
            {perSpecies.map(({ x, n }) => (
              <div key={x.id} className="kb-plot on">
                <span className="small-print muted">{x.name}</span>
                <strong className="lb-big">{f.num(n)}</strong>
                {x.price > 0 && <span className="small-print muted">{f.rp(x.price)}</span>}
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('fb.recent')}</h2>
          <Link href="/persemaian/laporan">{t('ps.nav.report')}</Link>
        </div>
        {moves.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {moves.slice(0, 8).map((x) => (
              <li key={x.id}>
                <span>
                  <span className="muted">{f.date(x.date)}</span> · <span className={`eco-badge ps-o-${x.kind}`}>{t('ps.o.k.' + x.kind)}</span> {sp.get(batch.get(x.batch_id)?.species_id ?? '')?.name}
                  {x.party && <span className="muted"> · {x.party}</span>}
                </span>
                <strong className={x.kind === 'mati' ? 'muted' : ''}>{f.num(x.qty)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
