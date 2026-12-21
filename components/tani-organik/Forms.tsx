'use client';

import { useState } from 'react';
import { mdiAlertOutline, mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import {
  CROP_SUGGEST_OG,
  INPUT_KINDS,
  INPUT_SOURCES,
  INPUT_SUGGEST,
  INPUT_UNITS,
  normalizeCropOg,
  SALE_CHANNELS,
  suggestLotCode,
  type OgLand,
  type OgLot,
} from '@/lib/tani-organik';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

function LandSelect({ lands, value, onChange }: { lands: OgLand[]; value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  return (
    <label>
      {t('og.land.one')}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t('og.land.none')}</option>
        {lands.map((l) => (
          <option key={l.id} value={l.id}>{l.name}</option>
        ))}
      </select>
    </label>
  );
}

/** Catat input: pupuk, pestisida nabati, benih, pembenah tanah. Asal (buat sendiri/beli) dan kesesuaian standar organik. */
export function InputForm({ userId, lands }: { userId: string; lands: OgLand[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { kind: 'pupuk', product: '', land: '', date: todayIn(), source: 'buat_sendiri', supplier: '', quantity: '', unit: 'kg', allowed: true, note: '' };
  const [v, setV] = useState(empty);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('og_inputs').insert({
          owner_id: userId,
          kind: v.kind,
          product: v.product.trim(),
          land_id: v.land || null,
          date: v.date,
          source: v.source,
          supplier: v.source === 'beli' ? v.supplier.trim() : '',
          quantity: Number(v.quantity) || 0,
          unit: v.unit,
          allowed: v.allowed,
          note: v.note.trim(),
        }),
      t('bs.saved'),
    );
    if (ok) setV({ ...empty, date: v.date, land: v.land, kind: v.kind });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('og.in.kind')}
        <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
          {INPUT_KINDS.map((k) => (
            <option key={k} value={k}>{t('og.ik.' + k)}</option>
          ))}
        </select>
      </label>
      <label>
        {t('og.in.product')}
        <input value={v.product} onChange={(e) => setV({ ...v, product: e.target.value })} list="og-inputs" maxLength={120} required />
        <datalist id="og-inputs">
          {INPUT_SUGGEST.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <LandSelect lands={lands} value={v.land} onChange={(land) => setV({ ...v, land })} />
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('th.qty')}
        <span className="row kb-qty">
          <input type="number" inputMode="decimal" min={0} step="any" value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} />
          <select aria-label={t('kb.unit')} value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })}>
            {INPUT_UNITS.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </span>
      </label>
      <div className="row rv-direction" aria-label={t('og.in.source')}>
        {INPUT_SOURCES.map((s) => (
          <button key={s} type="button" className={`chip${v.source === s ? ' on' : ''}`} aria-pressed={v.source === s} onClick={() => setV({ ...v, source: s })}>
            {t('og.src.' + s)}
          </button>
        ))}
      </div>
      {v.source === 'beli' && (
        <label>
          {t('og.in.supplier')}
          <input value={v.supplier} onChange={(e) => setV({ ...v, supplier: e.target.value })} maxLength={120} placeholder={t('og.in.supplierPh')} />
        </label>
      )}
      <label className={v.source === 'beli' ? '' : 'full'}>
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('og.in.notePh')} />
      </label>
      <label className="check full">
        <input type="checkbox" checked={v.allowed} onChange={(e) => setV({ ...v, allowed: e.target.checked })} /> {t('og.in.allowed')}
      </label>
      {!v.allowed && (
        <p className="alert info full">
          <Icon path={mdiAlertOutline} /> {t('og.in.notAllowedHint')}
        </p>
      )}
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.product.trim()}>
          <Icon path={mdiCheck} /> {t('og.in.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Catat panen sebagai satu lot dengan kode yang bisa ditempel di karung/kemasan. */
export function LotForm({ userId, lands, codes }: { userId: string; lands: OgLand[]; codes: string[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { crop: '', land: '', date: todayIn(), kg: '', grade: '', code: '', note: '' };
  const [v, setV] = useState(empty);
  const [taken, setTaken] = useState(codes);
  const auto = v.crop.trim() ? suggestLotCode(v.crop, v.date, taken) : '';
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const kg = Math.round((Number(v.kg) || 0) * 100) / 100;
    const code = (v.code.trim() || auto).toUpperCase();
    const ok = await run(
      (sb) =>
        sb.from('og_lots').insert({ owner_id: userId, code, crop: normalizeCropOg(v.crop), land_id: v.land || null, date: v.date, kg, grade: v.grade.trim(), note: v.note.trim() }),
      t('og.lot.saved', { code, kg: f.num(kg) }),
    );
    if (ok) {
      setTaken([...taken, code]);
      setV({ ...empty, date: v.date, land: v.land });
    }
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('kb.crop')}
        <input value={v.crop} onChange={(e) => setV({ ...v, crop: e.target.value })} list="og-crops" maxLength={80} required />
        <datalist id="og-crops">
          {CROP_SUGGEST_OG.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <LandSelect lands={lands} value={v.land} onChange={(land) => setV({ ...v, land })} />
      <label>
        {t('kb.harv.kg')}
        <input type="number" inputMode="decimal" min={0.01} step="any" value={v.kg} onChange={(e) => setV({ ...v, kg: e.target.value })} required />
      </label>
      <label>
        {t('og.lot.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('og.lot.code')}
        <input value={v.code} onChange={(e) => setV({ ...v, code: e.target.value })} maxLength={40} placeholder={auto || t('og.lot.codePh')} />
      </label>
      <label>
        {t('og.lot.grade')}
        <input value={v.grade} onChange={(e) => setV({ ...v, grade: e.target.value })} maxLength={40} placeholder={t('og.lot.gradePh')} />
      </label>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('og.lot.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.crop.trim() || !(Number(v.kg) > 0)}>
          <Icon path={mdiCheck} /> {t('og.lot.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Catat penjualan/penyaluran dari satu lot. Sisa lot ditampilkan; database menolak bila melebihi sisa. */
export function SaleForm({ userId, lots, left, from }: { userId: string; lots: OgLot[]; left: Record<string, number>; from?: string }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { lot: from ?? '', date: todayIn(), buyer: '', channel: 'toko', kg: '', amount: '', note: '' };
  const [v, setV] = useState(empty);
  const open = lots.filter((l) => (left[l.id] ?? 0) > 0);
  const max = v.lot ? (left[v.lot] ?? 0) : 0;
  const lot = lots.find((l) => l.id === v.lot);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const kg = Math.round((Number(v.kg) || 0) * 100) / 100;
    const ok = await run(
      (sb) =>
        sb.from('og_sales').insert({ owner_id: userId, lot_id: v.lot, date: v.date, buyer: v.buyer.trim(), channel: v.channel, kg, amount: Math.round(Number(v.amount) || 0), note: v.note.trim() }),
      t('og.sale.saved', { kg: f.num(kg), code: lot?.code ?? '' }),
    );
    if (ok) setV({ ...empty, date: v.date, channel: v.channel });
  }
  if (open.length === 0) return <p className="muted">{t('og.sale.noLots')}</p>;
  return (
    <form className="grid-form" onSubmit={submit}>
      <label className="full">
        {t('og.sale.lot')}
        <select value={v.lot} onChange={(e) => setV({ ...v, lot: e.target.value })} required>
          <option value="">{t('og.sale.pickLot')}</option>
          {open.map((l) => (
            <option key={l.id} value={l.id}>
              {l.code} · {l.crop} · {t('og.lot.left', { kg: f.num(left[l.id]) })}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('og.sale.buyer')}
        <input value={v.buyer} onChange={(e) => setV({ ...v, buyer: e.target.value })} maxLength={120} placeholder={t('og.sale.buyerPh')} />
      </label>
      <label>
        {t('bs.date')}
        <input type="date" max="2100-12-31" value={v.date} min={lot?.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        kg
        <input type="number" inputMode="decimal" min={0.01} max={max || undefined} step="any" value={v.kg} onChange={(e) => setV({ ...v, kg: e.target.value })} required />
      </label>
      <label>
        {t('og.sale.amount')}
        <input type="number" inputMode="numeric" min={0} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} />
      </label>
      <div className="full row rv-direction" aria-label={t('og.sale.channel')}>
        {SALE_CHANNELS.map((c) => (
          <button key={c} type="button" className={`chip${v.channel === c ? ' on' : ''}`} aria-pressed={v.channel === c} onClick={() => setV({ ...v, channel: c })}>
            {t('og.ch.' + c)}
          </button>
        ))}
      </div>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('og.sale.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.lot || !(Number(v.kg) > 0) || Number(v.kg) > max}>
          <Icon path={mdiCheck} /> {t('og.sale.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}
