'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus, mdiPlaylistPlus } from '@mdi/js';
import { WASTE_TEMPLATE, WASTE_UNITS, type WasteType } from '@/lib/bank-sampah';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';
import { Msg, useBankAction } from './useBankAction';

/** Kelola jenis sampah dan harga beli per satuan. */
export function WasteTypes({ userId, types }: { userId: string; types: WasteType[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<string>('kg');
  const [price, setPrice] = useState('');

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) => sb.from('waste_types').insert({ owner_id: userId, name: name.trim(), unit, price: Math.max(0, Math.round(Number(price) || 0)) }),
      t('bs.type.added'),
    );
    if (ok) {
      setName('');
      setPrice('');
    }
  }

  return (
    <div className="stack tight">
      <form className="card bank-add" onSubmit={add}>
        <label>
          {t('bs.type.name')}
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required placeholder={t('bs.type.namePh')} />
        </label>
        <label>
          {t('bs.type.unit')}
          <select value={unit} onChange={(e) => setUnit(e.target.value)}>
            {WASTE_UNITS.map((u) => (
              <option key={u} value={u}>{t('bs.unit.' + u)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('bs.type.price')}
          <input type="number" inputMode="numeric" min={0} max={10000000} step={1} value={price} onChange={(e) => setPrice(e.target.value)} required />
        </label>
        <button className="btn" disabled={busy}>
          <Icon path={mdiPlus} /> {t('bs.type.add')}
        </button>
      </form>
      <Msg msg={msg} />

      {types.length === 0 ? (
        <div className="card empty stack tight">
          <p>{t('bs.type.empty')}</p>
          <div>
            <button
              type="button"
              className="btn aksen"
              disabled={busy}
              onClick={() => run((sb) => sb.from('waste_types').insert(WASTE_TEMPLATE.map((x) => ({ ...x, owner_id: userId }))), t('bs.type.templateDone'))}
            >
              <Icon path={mdiPlaylistPlus} /> {t('bs.type.template')}
            </button>
          </div>
          <p className="muted">{t('bs.type.templateHint')}</p>
        </div>
      ) : (
        <div className="card table-wrap">
          <table className="table bank-table">
            <thead>
              <tr>
                <th>{t('bs.type.name')}</th>
                <th>{t('bs.type.unit')}</th>
                <th>{t('bs.type.price')}</th>
                <th>{t('bs.type.active')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {types.map((x) => (
                <TypeRow key={x.id} x={x} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TypeRow({ x }: { x: WasteType }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: x.name, unit: x.unit as string, price: String(x.price), active: x.active });
  const [askDelete, setAskDelete] = useState(false);
  // Harga kosong jangan diam-diam jadi Rp0.
  const priceOk = v.price.trim() !== '' && Number(v.price) >= 0 && Number(v.price) <= 10000000;
  const dirty = v.name !== x.name || v.unit !== x.unit || Number(v.price) !== x.price || v.active !== x.active;

  return (
    <>
      <tr className={x.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('bs.type.name')} value={v.name} maxLength={60} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('bs.type.unit')} value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })}>
            {WASTE_UNITS.map((u) => (
              <option key={u} value={u}>{t('bs.unit.' + u)}</option>
            ))}
          </select>
        </td>
        <td>
          <input
            aria-label={t('bs.type.price')}
            type="number"
            inputMode="numeric"
            min={0}
            max={10000000}
            value={v.price}
            onChange={(e) => setV({ ...v, price: e.target.value })}
          />
        </td>
        <td>
          <input type="checkbox" aria-label={t('bs.type.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim() || !priceOk}
            onClick={() =>
              run(
                (sb) =>
                  sb
                    .from('waste_types')
                    .update({ name: v.name.trim(), unit: v.unit, price: Math.max(0, Math.round(Number(v.price) || 0)), active: v.active })
                    .eq('id', x.id),
                t('bs.saved'),
              )
            }
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          {askDelete ? (
            <>
              <button
                type="button"
                className="btn small secondary"
                disabled={busy}
                onClick={() => run((sb) => sb.from('waste_types').delete().eq('id', x.id)).then(() => setAskDelete(false))}
              >
                {t('bs.type.deleteYes')}
              </button>
              <button type="button" className="btn small ghost" onClick={() => setAskDelete(false)}>
                {t('bs.cancelNo')}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn small ghost"
              title={t('bs.delete')}
              aria-label={t('bs.delete')}
              disabled={busy}
              onClick={() => setAskDelete(true)}
            >
              <Icon path={mdiDeleteOutline} />
            </button>
          )}
        </td>
      </tr>
      {msg && (
        <tr>
          <td colSpan={5}>
            <Msg msg={msg} />
          </td>
        </tr>
      )}
    </>
  );
}
