'use client';

import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { ACT_KINDS, ACT_UNIT, CROP_SUGGEST, HARVEST_USES, normalizeCrop, PLANT_STATUSES, PLANT_UNITS, type KbPlanting, type KbPlot } from '@/lib/kebun';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

function CropList() {
  return (
    <datalist id="kb-crops">
      {CROP_SUGGEST.map((c) => (
        <option key={c} value={c} />
      ))}
    </datalist>
  );
}

function PlotSelect({ plots, value, onChange, label }: { plots: KbPlot[]; value: string; onChange: (v: string) => void; label: string }) {
  const { t } = useI18n();
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t('kb.plot.none')}</option>
        {plots.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
    </label>
  );
}

/** Catat tanam: komoditas, bedeng, jumlah bibit/benih, perkiraan panen. */
export function PlantingForm({ userId, plots }: { userId: string; plots: KbPlot[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { crop: '', plot: '', date: todayIn(), quantity: '', unit: 'bibit', expected: '', note: '' };
  const [v, setV] = useState(empty);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('kb_plantings').insert({
          owner_id: userId,
          crop: normalizeCrop(v.crop),
          plot_id: v.plot || null,
          date: v.date,
          quantity: Number(v.quantity) || 0,
          unit: v.unit,
          expected_harvest: v.expected || null,
          note: v.note.trim(),
        }),
      t('kb.plant.saved'),
    );
    if (ok) setV({ ...empty, date: v.date, plot: v.plot });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('kb.crop')}
        <input value={v.crop} onChange={(e) => setV({ ...v, crop: e.target.value })} list="kb-crops" maxLength={80} required />
        <CropList />
      </label>
      <PlotSelect plots={plots} value={v.plot} onChange={(plot) => setV({ ...v, plot })} label={t('kb.plot.one')} />
      <label>
        {t('th.qty')}
        <span className="row kb-qty">
          <input type="number" inputMode="decimal" min={0} step="any" value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} />
          <select aria-label={t('kb.unit')} value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })}>
            {PLANT_UNITS.map((u) => (
              <option key={u} value={u}>{t('kb.u.' + u)}</option>
            ))}
          </select>
        </span>
      </label>
      <label>
        {t('kb.plant.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('kb.plant.expected')}
        <input type="date" max="2100-12-31" value={v.expected} min={v.date} onChange={(e) => setV({ ...v, expected: e.target.value })} />
      </label>
      <label>
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('kb.plant.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.crop.trim()}>
          <Icon path={mdiCheck} /> {t('kb.plant.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Ubah status tanaman (tumbuh, panen, selesai, gagal). */
export function PlantingStatus({ p }: { p: KbPlanting }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  return (
    <span className="row">
      <select aria-label={t('kb.plant.status')} value={p.status} disabled={busy} className="small" onChange={(e) => run((sb) => sb.from('kb_plantings').update({ status: e.target.value }).eq('id', p.id), t('bs.saved'))}>
        {PLANT_STATUSES.map((s) => (
          <option key={s} value={s}>{t('kb.st.' + s)}</option>
        ))}
      </select>
      <Msg msg={msg} />
    </span>
  );
}

/** Catat panen: komoditas, berat, untuk apa (dibagi, dijual, donasi, konsumsi bersama). */
export function HarvestForm({ userId, plots, plantings, from }: { userId: string; plots: KbPlot[]; plantings: KbPlanting[]; from?: KbPlanting }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init = { planting: from?.id ?? '', crop: from?.crop ?? '', plot: from?.plot_id ?? '', date: todayIn(), kg: '', use: 'dibagi', amount: '', recipient: '', note: '', done: false };
  const [v, setV] = useState(init);
  const plotName = new Map(plots.map((p) => [p.id, p.name]));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const kg = Math.round((Number(v.kg) || 0) * 100) / 100;
    const ok = await run(async (sb) => {
      const r = await sb.from('kb_harvests').insert({
        owner_id: userId,
        planting_id: v.planting || null,
        crop: normalizeCrop(v.crop),
        plot_id: v.plot || null,
        date: v.date,
        kg,
        use: v.use,
        amount: v.use === 'dijual' ? Math.round(Number(v.amount) || 0) : 0,
        recipient: v.use === 'dijual' || v.use === 'donasi' ? v.recipient.trim() : '',
        note: v.note.trim(),
      });
      if (r.error || !v.planting) return r;
      return sb.from('kb_plantings').update({ status: v.done ? 'selesai' : 'panen' }).eq('id', v.planting);
    }, t('kb.harv.saved', { kg: f.num(kg) }));
    if (ok) setV({ ...init, planting: '', crop: '', plot: '', date: v.date, use: v.use });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label className="full">
        {t('kb.harv.from')}
        <select
          value={v.planting}
          onChange={(e) => {
            const p = plantings.find((x) => x.id === e.target.value);
            setV({ ...v, planting: e.target.value, crop: p?.crop ?? v.crop, plot: p?.plot_id ?? v.plot });
          }}
        >
          <option value="">{t('kb.harv.noPlanting')}</option>
          {plantings.map((p) => (
            <option key={p.id} value={p.id}>
              {p.crop}
              {p.plot_id ? ` · ${plotName.get(p.plot_id) ?? ''}` : ''} · {f.date(p.date)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('kb.crop')}
        <input value={v.crop} onChange={(e) => setV({ ...v, crop: e.target.value })} list="kb-crops" maxLength={80} required />
        <CropList />
      </label>
      <PlotSelect plots={plots} value={v.plot} onChange={(plot) => setV({ ...v, plot })} label={t('kb.plot.one')} />
      <label>
        {t('kb.harv.kg')}
        <input type="number" inputMode="decimal" min={0.01} step="any" value={v.kg} onChange={(e) => setV({ ...v, kg: e.target.value })} required />
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <div className="full row rv-direction" aria-label={t('kb.harv.use')}>
        {HARVEST_USES.map((u) => (
          <button key={u} type="button" className={`chip${v.use === u ? ' on' : ''}`} aria-pressed={v.use === u} onClick={() => setV({ ...v, use: u })}>
            {t('kb.use.' + u)}
          </button>
        ))}
      </div>
      {v.use === 'dijual' && (
        <label>
          {t('kb.harv.amount')}
          <input type="number" inputMode="numeric" min={0} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} />
        </label>
      )}
      {(v.use === 'dijual' || v.use === 'donasi') && (
        <label>
          {t(v.use === 'dijual' ? 'kb.harv.buyer' : 'kb.harv.recipient')}
          <input value={v.recipient} onChange={(e) => setV({ ...v, recipient: e.target.value })} maxLength={120} placeholder={t(v.use === 'dijual' ? 'kb.harv.buyerPh' : 'kb.harv.recipientPh')} />
        </label>
      )}
      <label className={v.use === 'dibagi' || v.use === 'konsumsi' ? 'full' : ''}>
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('bs.notePh')} />
      </label>
      {v.planting && (
        <label className="check full">
          <input type="checkbox" checked={v.done} onChange={(e) => setV({ ...v, done: e.target.checked })} /> {t('kb.harv.last')}
        </label>
      )}
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.crop.trim() || !(Number(v.kg) > 0)}>
          <Icon path={mdiCheck} /> {t('kb.harv.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Catat perawatan atau kegiatan kebun. */
export function ActivityForm({ userId, plots }: { userId: string; plots: KbPlot[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { kind: 'siram' as (typeof ACT_KINDS)[number], plot: '', date: todayIn(), quantity: '', participants: '', hours: '', note: '' };
  const [v, setV] = useState(empty);
  const unit = ACT_UNIT[v.kind];
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('kb_activities').insert({
          owner_id: userId,
          kind: v.kind,
          plot_id: v.plot || null,
          date: v.date,
          quantity: unit ? Number(v.quantity) || 0 : 0,
          participants: Math.round(Number(v.participants) || 0),
          hours: Number(v.hours) || 0,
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
          {ACT_KINDS.map((k) => (
            <option key={k} value={k}>{t('kb.act.' + k)}</option>
          ))}
        </select>
      </label>
      <PlotSelect plots={plots} value={v.plot} onChange={(plot) => setV({ ...v, plot })} label={t('kb.plot.one')} />
      {unit && (
        <label>
          {t('kb.act.qty', { unit })}
          <input type="number" inputMode="decimal" min={0} step="any" value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} />
        </label>
      )}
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
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('kb.act.notePh')} />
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

/** Hapus satu catatan tanam, panen, atau perawatan. */
export function DeleteKb({ table, id }: { table: 'kb_plantings' | 'kb_harvests' | 'kb_activities'; id: string }) {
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
