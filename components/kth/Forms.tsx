'use client';

import { useState } from 'react';
import { mdiCheck, mdiClipboardCheckOutline } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { KT_ACTS, KT_SOURCES, KT_UNITS, normalizeName, PRODUCT_SUGGEST, SPECIES_SUGGEST, type KtMember, type KtPlanting, type KtPlot } from '@/lib/kth';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

function PlotSelect({ plots, value, onChange }: { plots: KtPlot[]; value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  return (
    <label>
      {t('kt.plot.one')}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t('kt.plot.none')}</option>
        {plots.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
    </label>
  );
}

/** Catat penanaman: jenis pohon, jumlah, lahan, asal bibit. */
export function PlantingForm({ userId, plots }: { userId: string; plots: KtPlot[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { species: '', count: '', plot: '', date: todayIn(), source: 'kelompok', note: '' };
  const [v, setV] = useState(empty);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const count = Math.round(Number(v.count) || 0);
    const ok = await run(
      (sb) => sb.from('kt_plantings').insert({ owner_id: userId, species: normalizeName(v.species), count, plot_id: v.plot || null, date: v.date, source: v.source, note: v.note.trim() }),
      t('kt.plant.saved', { n: f.num(count), species: normalizeName(v.species) }),
    );
    if (ok) setV({ ...empty, date: v.date, plot: v.plot, source: v.source });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('kt.species')}
        <input value={v.species} onChange={(e) => setV({ ...v, species: e.target.value })} list="kt-species" maxLength={80} required />
        <datalist id="kt-species">
          {SPECIES_SUGGEST.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label>
        {t('kt.plant.count')}
        <input type="number" inputMode="numeric" min={1} step={1} value={v.count} onChange={(e) => setV({ ...v, count: e.target.value })} required />
      </label>
      <PlotSelect plots={plots} value={v.plot} onChange={(plot) => setV({ ...v, plot })} />
      <label>
        {t('kb.plant.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <div className="full row rv-direction" aria-label={t('kt.plant.source')}>
        {KT_SOURCES.map((s) => (
          <button key={s} type="button" className={`chip${v.source === s ? ' on' : ''}`} aria-pressed={v.source === s} onClick={() => setV({ ...v, source: s })}>
            {t('kt.src.' + s)}
          </button>
        ))}
      </div>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('kt.plant.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.species.trim() || !(Number(v.count) >= 1)}>
          <Icon path={mdiCheck} /> {t('kt.plant.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Cek tumbuh satu penanaman: hitung yang hidup, dan berapa yang disulam. */
export function CheckForm({ userId, p }: { userId: string; p: KtPlanting }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ date: todayIn(), alive: '', replanted: '', note: '' });
  if (!open)
    return (
      <button type="button" className="btn small ghost" onClick={() => setOpen(true)}>
        <Icon path={mdiClipboardCheckOutline} /> {t('kt.check.open')}
      </button>
    );
  return (
    <form
      className="row kt-check"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await run(
          (sb) => sb.from('kt_checks').insert({ owner_id: userId, planting_id: p.id, date: v.date, alive: Math.round(Number(v.alive) || 0), replanted: Math.round(Number(v.replanted) || 0), note: v.note.trim() }),
          t('bs.saved'),
        );
        if (ok) setOpen(false);
      }}
    >
      <label>
        {t('bs.date')}
        <input type="date" max="2100-12-31" value={v.date} min={p.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('kt.check.alive')}
        <input type="number" inputMode="numeric" min={0} step={1} value={v.alive} onChange={(e) => setV({ ...v, alive: e.target.value })} required />
      </label>
      <label>
        {t('kt.check.replanted')}
        <input type="number" inputMode="numeric" min={0} step={1} value={v.replanted} onChange={(e) => setV({ ...v, replanted: e.target.value })} />
      </label>
      <label>
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('kt.check.notePh')} />
      </label>
      <button className="btn small" disabled={busy || v.alive === ''}>
        <Icon path={mdiCheck} /> {t('bs.save')}
      </button>
      <button type="button" className="btn small ghost" onClick={() => setOpen(false)}>
        {t('btn.cancel')}
      </button>
      <Msg msg={msg} />
    </form>
  );
}

/** Catat hasil hutan (HHBK atau kayu): produk, jumlah, anggota, nilai jual. */
export function YieldForm({ userId, plots, members }: { userId: string; plots: KtPlot[]; members: KtMember[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { product: '', quantity: '', unit: 'kg', member: '', plot: '', date: todayIn(), amount: '', buyer: '', note: '' };
  const [v, setV] = useState(empty);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('kt_yields').insert({
          owner_id: userId,
          product: normalizeName(v.product),
          quantity: Math.round((Number(v.quantity) || 0) * 100) / 100,
          unit: v.unit,
          member_id: v.member || null,
          plot_id: v.plot || null,
          date: v.date,
          amount: Math.round(Number(v.amount) || 0),
          buyer: v.buyer.trim(),
          note: v.note.trim(),
        }),
      t('bs.saved'),
    );
    if (ok) setV({ ...empty, date: v.date, product: v.product, unit: v.unit });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('kt.yield.product')}
        <input value={v.product} onChange={(e) => setV({ ...v, product: e.target.value })} list="kt-products" maxLength={80} required />
        <datalist id="kt-products">
          {PRODUCT_SUGGEST.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label>
        {t('th.qty')}
        <span className="row kb-qty">
          <input type="number" inputMode="decimal" min={0.01} step="any" value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} required />
          <select aria-label={t('kb.unit')} value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })}>
            {KT_UNITS.map((u) => (
              <option key={u} value={u}>{t('kt.u.' + u)}</option>
            ))}
          </select>
        </span>
      </label>
      <label>
        {t('kt.yield.member')}
        <select value={v.member} onChange={(e) => setV({ ...v, member: e.target.value })}>
          <option value="">{t('kt.plot.shared')}</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
      </label>
      <PlotSelect plots={plots} value={v.plot} onChange={(plot) => setV({ ...v, plot })} />
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('kt.yield.amount')}
        <input type="number" inputMode="numeric" min={0} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} placeholder={t('kt.yield.amountPh')} />
      </label>
      <label>
        {t('og.sale.buyer')}
        <input value={v.buyer} onChange={(e) => setV({ ...v, buyer: e.target.value })} maxLength={120} placeholder={t('kt.yield.buyerPh')} />
      </label>
      <label>
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('kt.yield.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.product.trim() || !(Number(v.quantity) > 0)}>
          <Icon path={mdiCheck} /> {t('kt.yield.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Catat kegiatan kelompok: pertemuan, patroli, pembibitan, penanaman bersama, pemeliharaan, penyuluhan, damkar. */
export function ActivityForm({ userId, plots }: { userId: string; plots: KtPlot[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { kind: 'pertemuan' as (typeof KT_ACTS)[number], plot: '', date: todayIn(), participants: '', hours: '', seedlings: '', note: '' };
  const [v, setV] = useState(empty);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('kt_activities').insert({
          owner_id: userId,
          kind: v.kind,
          plot_id: v.plot || null,
          date: v.date,
          participants: Math.round(Number(v.participants) || 0),
          hours: Number(v.hours) || 0,
          seedlings: v.kind === 'pembibitan' ? Math.round(Number(v.seedlings) || 0) : 0,
          note: v.note.trim(),
        }),
      t('bs.saved'),
    );
    if (ok) setV({ ...empty, date: v.date, kind: v.kind });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('kb.act.kind')}
        <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value as typeof v.kind })}>
          {KT_ACTS.map((k) => (
            <option key={k} value={k}>{t('kt.act.' + k)}</option>
          ))}
        </select>
      </label>
      <PlotSelect plots={plots} value={v.plot} onChange={(plot) => setV({ ...v, plot })} />
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('kb.act.people')}
        <input type="number" inputMode="numeric" min={0} value={v.participants} onChange={(e) => setV({ ...v, participants: e.target.value })} />
      </label>
      <label>
        {t('kb.act.hours')}
        <input type="number" inputMode="decimal" min={0} max={240} step={0.5} value={v.hours} onChange={(e) => setV({ ...v, hours: e.target.value })} />
      </label>
      {v.kind === 'pembibitan' && (
        <label>
          {t('kt.act.seedlings')}
          <input type="number" inputMode="numeric" min={0} value={v.seedlings} onChange={(e) => setV({ ...v, seedlings: e.target.value })} />
        </label>
      )}
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('kt.act.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy}>
          <Icon path={mdiCheck} /> {t('rv.cash.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Hapus satu catatan (dengan konfirmasi). */
export function DeleteKt({ table, id }: { table: 'kt_plantings' | 'kt_checks' | 'kt_yields' | 'kt_activities'; id: string }) {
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
      <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.from(table).delete().eq('id', id))}>
        {t('wh.bk.deleteYes')}
      </button>
      <button type="button" className="btn small ghost" onClick={() => setAsk(false)}>
        {t('bs.cancelNo')}
      </button>
      <Msg msg={msg} />
    </span>
  );
}
