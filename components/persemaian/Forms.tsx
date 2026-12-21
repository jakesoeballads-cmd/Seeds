'use client';

import { useState } from 'react';
import { mdiCheck, mdiCheckCircleOutline, mdiContentSave } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { CAUSES, METHODS, MOVE_KINDS, type PsBatch, type PsSpecies } from '@/lib/persemaian';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const int = (s: string) => Math.max(0, Math.round(Number(s) || 0));

/** Kode batch berikutnya, mis. MH-2612-03: 2 huruf jenis + tahun-bulan semai + urutan. */
function nextCode(species: PsSpecies | undefined, sown: string, batches: PsBatch[]) {
  const head = (species?.name ?? 'BT').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase().padEnd(2, 'X');
  const stem = `${head}-${sown.slice(2, 4)}${sown.slice(5, 7)}-`;
  const n = batches.filter((b) => b.code.startsWith(stem)).length + 1;
  return stem + String(n).padStart(2, '0');
}

/** Catat batch semai baru. */
export function BatchForm({ userId, species, batches }: { userId: string; species: PsSpecies[]; batches: PsBatch[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { species: species[0]?.id ?? '', method: 'biji', qty: '', sown: todayIn(), place: '', note: '', code: '' };
  const [v, setV] = useState(empty);
  const sp = species.find((s) => s.id === v.species);
  const code = v.code.trim() || nextCode(sp, v.sown, batches);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) => sb.from('ps_batches').insert({ owner_id: userId, species_id: v.species, code, sown: v.sown, method: v.method, sown_qty: int(v.qty), place: v.place.trim(), note: v.note.trim() }),
      t('ps.b.saved', { code }),
    );
    if (ok) setV({ ...empty, species: v.species, method: v.method, sown: v.sown, place: v.place });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('ps.species')}
        <select value={v.species} onChange={(e) => setV({ ...v, species: e.target.value })} required>
          {species.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
      <label>
        {t('ps.b.qty')}
        <input type="number" inputMode="numeric" min={1} value={v.qty} onChange={(e) => setV({ ...v, qty: e.target.value })} required />
      </label>
      <div className="full row rv-direction" aria-label={t('ps.b.method')}>
        {METHODS.map((m) => (
          <button key={m} type="button" className={`chip${v.method === m ? ' on' : ''}`} aria-pressed={v.method === m} onClick={() => setV({ ...v, method: m })}>
            {t('ps.m.' + m)}
          </button>
        ))}
      </div>
      <label>
        {t('ps.b.sown')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.sown} onChange={(e) => setV({ ...v, sown: e.target.value })} required />
      </label>
      <label>
        {t('ps.b.code')}
        <input value={v.code} onChange={(e) => setV({ ...v, code: e.target.value })} maxLength={40} placeholder={code} />
      </label>
      <label>
        {t('ps.b.place')}
        <input value={v.place} onChange={(e) => setV({ ...v, place: e.target.value })} maxLength={80} placeholder={t('ps.b.placePh')} />
      </label>
      <label>
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('ps.b.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.species || !(int(v.qty) > 0)}>
          <Icon path={mdiCheck} /> {t('ps.b.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Aksi per batch: catat jumlah hidup/berkecambah, tandai siap salur, hapus. */
export function BatchActions({ b }: { b: PsBatch }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [open, setOpen] = useState(false);
  const [alive, setAlive] = useState(b.alive == null ? '' : String(b.alive));
  const [date, setDate] = useState(b.checked_on ?? todayIn());
  const [ask, setAsk] = useState(false);
  return (
    <div className="stack tight">
      <div className="row">
        <button type="button" className="btn small ghost" onClick={() => setOpen(!open)} aria-expanded={open}>
          {t(b.alive == null ? 'ps.b.check' : 'ps.b.recheck')}
        </button>
        {!b.ready_on ? (
          <button type="button" className="btn small" disabled={busy || b.alive == null} title={b.alive == null ? t('ps.b.checkFirst') : undefined} onClick={() => run((sb) => sb.from('ps_batches').update({ ready_on: todayIn() }).eq('id', b.id), t('ps.b.readySaved'))}>
            <Icon path={mdiCheckCircleOutline} /> {t('ps.b.markReady')}
          </button>
        ) : (
          <button type="button" className="link-btn muted" disabled={busy} onClick={() => run((sb) => sb.from('ps_batches').update({ ready_on: null }).eq('id', b.id))}>
            {t('ps.b.unready')}
          </button>
        )}
        {!ask ? (
          <button type="button" className="link-btn muted" onClick={() => setAsk(true)}>
            {t('bs.delete')}
          </button>
        ) : (
          <span className="row">
            <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.from('ps_batches').delete().eq('id', b.id))}>
              {t('wh.bk.deleteYes')}
            </button>
            <button type="button" className="btn small ghost" onClick={() => setAsk(false)}>
              {t('bs.cancelNo')}
            </button>
          </span>
        )}
      </div>
      {open && (
        <form
          className="row ps-check"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run((sb) => sb.from('ps_batches').update({ alive: Math.min(b.sown_qty, int(alive)), checked_on: date }).eq('id', b.id), t('bs.saved'))) setOpen(false);
          }}
        >
          <label>
            {t('ps.b.alive')}
            <input type="number" inputMode="numeric" min={0} max={b.sown_qty} value={alive} onChange={(e) => setAlive(e.target.value)} required />
          </label>
          <label>
            {t('ps.b.checkedOn')}
            <input type="date" max="2100-12-31" value={date} min={b.sown} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <button className="btn small" disabled={busy || alive === ''}>
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
        </form>
      )}
      <Msg msg={msg} />
    </div>
  );
}

type BatchOpt = { id: string; label: string; stock: number; price: number; ready: boolean; sown: string };

/** Catat bibit keluar dari satu batch: dijual, didonasikan, ditanam sendiri, atau mati. */
export function MoveForm({ userId, batches }: { userId: string; batches: BatchOpt[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const first = batches.find((b) => b.ready) ?? batches[0];
  const empty = { batch: first?.id ?? '', kind: 'donasi' as (typeof MOVE_KINDS)[number], qty: '', price: '', party: '', place: '', cause: 'kering', date: todayIn(), note: '' };
  const [v, setV] = useState(empty);
  const b = batches.find((x) => x.id === v.batch);
  const max = b?.stock ?? 0;
  const jual = v.kind === 'jual';
  const mati = v.kind === 'mati';
  const price = v.price === '' ? (b?.price ?? 0) : int(v.price);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const qty = int(v.qty);
    const ok = await run(
      (sb) =>
        sb.from('ps_moves').insert({
          owner_id: userId,
          batch_id: v.batch,
          kind: v.kind,
          qty,
          price: jual ? price : 0,
          party: mati ? '' : v.party.trim(),
          place: mati ? '' : v.place.trim(),
          cause: mati ? v.cause : '',
          date: v.date,
          note: v.note.trim(),
        }),
      t('ps.o.saved', { n: f.num(qty) }),
    );
    if (ok) setV({ ...empty, batch: v.batch, kind: v.kind, date: v.date });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <div className="full row rv-direction" aria-label={t('ps.o.kind')}>
        {MOVE_KINDS.map((k) => (
          <button key={k} type="button" className={`chip${v.kind === k ? ' on' : ''}`} aria-pressed={v.kind === k} onClick={() => setV({ ...v, kind: k })}>
            {t('ps.o.k.' + k)}
          </button>
        ))}
      </div>
      <label className="full">
        {t('ps.o.batch')}
        <select value={v.batch} onChange={(e) => setV({ ...v, batch: e.target.value, price: '' })} required>
          {batches.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label} · {t('ps.o.left', { n: f.num(x.stock) })}
              {x.ready ? ` · ${t('ps.st.siap')}` : ''}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('ps.o.qty')}
        <input type="number" inputMode="numeric" min={1} max={max || undefined} value={v.qty} onChange={(e) => setV({ ...v, qty: e.target.value })} required />
      </label>
      {jual && (
        <label>
          {t('ps.sp.price')}
          <input type="number" inputMode="numeric" min={0} value={v.price} placeholder={String(b?.price ?? 0)} onChange={(e) => setV({ ...v, price: e.target.value })} />
        </label>
      )}
      {mati ? (
        <div className="full row rv-direction" aria-label={t('ps.o.cause')}>
          {CAUSES.map((c) => (
            <button key={c} type="button" className={`chip${v.cause === c ? ' on' : ''}`} aria-pressed={v.cause === c} onClick={() => setV({ ...v, cause: c })}>
              {t('ps.c.' + c)}
            </button>
          ))}
        </div>
      ) : (
        <>
          <label>
            {t(jual ? 'ps.o.buyer' : 'ps.o.party')}
            <input value={v.party} onChange={(e) => setV({ ...v, party: e.target.value })} maxLength={120} placeholder={t('ps.o.partyPh')} />
          </label>
          <label>
            {t('ps.o.place')}
            <input value={v.place} onChange={(e) => setV({ ...v, place: e.target.value })} maxLength={160} placeholder={t('ps.o.placePh')} />
          </label>
        </>
      )}
      <label>
        {t('bs.date')}
        <input type="date" max="2100-12-31" value={v.date} min={b?.sown} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} />
      </label>
      {jual && int(v.qty) > 0 && <p className="full muted">{t('ps.o.total', { rp: f.rp(int(v.qty) * price) })}</p>}
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.batch || !(int(v.qty) > 0) || int(v.qty) > max}>
          <Icon path={mdiCheck} /> {t(mati ? 'ps.o.submitDead' : 'ps.o.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Hapus satu catatan keluar (dengan konfirmasi). */
export function DeleteMove({ id }: { id: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [ask, setAsk] = useState(false);
  if (!ask)
    return (
      <button type="button" className="link-btn muted" onClick={() => setAsk(true)}>
        {t('bs.delete')}
      </button>
    );
  return (
    <span className="row">
      <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.from('ps_moves').delete().eq('id', id))}>
        {t('wh.bk.deleteYes')}
      </button>
      <button type="button" className="btn small ghost" onClick={() => setAsk(false)}>
        {t('bs.cancelNo')}
      </button>
      <Msg msg={msg} />
    </span>
  );
}
