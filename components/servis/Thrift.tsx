'use client';

import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { THRIFT_CATEGORIES, THRIFT_SOURCES, type Thrift } from '@/lib/servis-sewa';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Tambah barang thrift (donasi, beli, atau titipan). */
export function ThriftForm({ userId }: { userId: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { date_in: todayIn(), name: '', category: 'pakaian', source: 'donasi' as Thrift['source'], consignor: '', cost: '', price: '', weight_kg: '', note: '' };
  const [v, setV] = useState(empty);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('srv_thrift').insert({
          owner_id: userId,
          date_in: v.date_in,
          name: v.name.trim(),
          category: v.category,
          source: v.source,
          consignor: v.source === 'titip' ? v.consignor.trim() : '',
          cost: v.source === 'donasi' ? 0 : Math.round(Number(v.cost) || 0),
          price: Math.round(Number(v.price) || 0),
          weight_kg: Math.round((Number(v.weight_kg) || 0) * 100) / 100,
          note: v.note.trim(),
        }),
      t('sr.th.saved'),
    );
    if (ok) setV({ ...empty, date_in: v.date_in, category: v.category, source: v.source, consignor: v.consignor });
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <div className="full row rv-direction" aria-label={t('sr.th.source')}>
        {THRIFT_SOURCES.map((s) => (
          <button key={s} type="button" className={`chip${v.source === s ? ' on' : ''}`} aria-pressed={v.source === s} onClick={() => setV({ ...v, source: s })}>
            {t('sr.src.' + s)}
          </button>
        ))}
      </div>
      <label>
        {t('sr.th.name')}
        <input value={v.name} onChange={set('name')} maxLength={160} placeholder={t('sr.th.namePh')} required />
      </label>
      <label>
        {t('rv.cash.category')}
        <select value={v.category} onChange={set('category')}>
          {THRIFT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{t('sr.cat.' + c)}</option>
          ))}
        </select>
      </label>
      {v.source === 'titip' && (
        <label>
          {t('sr.th.consignor')}
          <input value={v.consignor} onChange={set('consignor')} maxLength={120} required />
        </label>
      )}
      {v.source !== 'donasi' && (
        <label>
          {t(v.source === 'titip' ? 'sr.th.consignorShare' : 'sr.th.cost')}
          <input type="number" inputMode="numeric" min={0} value={v.cost} onChange={set('cost')} />
        </label>
      )}
      <label>
        {t('sr.th.price')}
        <input type="number" inputMode="numeric" min={0} value={v.price} onChange={set('price')} required />
      </label>
      <label>
        {t('sr.weight')}
        <input type="number" inputMode="decimal" min={0} step={0.1} value={v.weight_kg} onChange={set('weight_kg')} />
      </label>
      <label>
        {t('sr.th.dateIn')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date_in} onChange={set('date_in')} required />
      </label>
      <label>
        {t('bs.note')}
        <input value={v.note} onChange={set('note')} maxLength={300} placeholder={t('sr.th.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.name.trim()}>
          <Icon path={mdiCheck} /> {t('sr.th.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Jual (dengan harga akhir), salurkan (donasi ke pihak lain), kembalikan ke stok, atau hapus satu barang thrift. */
export function ThriftActions({ x }: { x: Thrift }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [price, setPrice] = useState(String(x.price || ''));
  const [ask, setAsk] = useState(false);
  const today = todayIn();
  const day = today < x.date_in ? x.date_in : today;
  return (
    <span className="stack tight">
      {x.status === 'tersedia' ? (
        <span className="row srv-sell">
          <input aria-label={t('sr.th.soldPrice')} type="number" inputMode="numeric" min={0} value={price} onChange={(e) => setPrice(e.target.value)} />
          <button
            type="button"
            className="btn small"
            disabled={busy || price === ''}
            onClick={() => run((sb) => sb.from('srv_thrift').update({ status: 'terjual', sold_date: day, sold_price: Math.round(Number(price) || 0) }).eq('id', x.id), t('sr.th.soldOk', { amount: f.rp(Math.round(Number(price) || 0)) }))}
          >
            {t('sr.th.sell')}
          </button>
          <button type="button" className="link-btn muted" disabled={busy} onClick={() => run((sb) => sb.from('srv_thrift').update({ status: 'disalurkan', sold_date: day, sold_price: null }).eq('id', x.id), t('sr.th.givenOk'))}>
            {t('sr.th.give')}
          </button>
          {!ask ? (
            <button type="button" className="link-btn muted" onClick={() => setAsk(true)}>
              {t('bs.delete')}
            </button>
          ) : (
            <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.from('srv_thrift').delete().eq('id', x.id))}>
              {t('wh.bk.deleteYes')}
            </button>
          )}
        </span>
      ) : (
        <button type="button" className="link-btn muted" disabled={busy} onClick={() => run((sb) => sb.from('srv_thrift').update({ status: 'tersedia', sold_date: null, sold_price: null }).eq('id', x.id), t('sr.th.backOk'))}>
          {t('sr.th.back')}
        </button>
      )}
      <Msg msg={msg} />
    </span>
  );
}

/** Hapus satu catatan sewa. */
export function DeleteRental({ id }: { id: string }) {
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
      <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.from('srv_rentals').delete().eq('id', id))}>
        {t('wh.bk.deleteYes')}
      </button>
      <button type="button" className="btn small ghost" onClick={() => setAsk(false)}>
        {t('bs.cancelNo')}
      </button>
      <Msg msg={msg} />
    </span>
  );
}
