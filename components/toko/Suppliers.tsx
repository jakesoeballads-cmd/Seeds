'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import type { ShopSupplier } from '@/lib/toko-hijau';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Kelola pemasok, dengan tanda pemasok lokal. */
export function Suppliers({ userId, suppliers, counts }: { userId: string; suppliers: ShopSupplier[]; counts: Record<string, number> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: '', city: '', phone: '', local: true });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run((sb) => sb.from('shop_suppliers').insert({ owner_id: userId, name: v.name.trim(), city: v.city.trim(), phone: v.phone.trim(), local: v.local }), t('th.sup.added'));
    if (ok) setV({ name: '', city: '', phone: '', local: true });
  }

  return (
    <div className="stack tight">
      <form className="card grid-form" onSubmit={add}>
        <label>
          {t('th.sup.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} required placeholder={t('th.sup.namePh')} />
        </label>
        <label>
          {t('th.sup.city')}
          <input value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} maxLength={80} />
        </label>
        <label>
          {t('wh.phone')}
          <input type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} maxLength={30} />
        </label>
        <label className="check">
          <input type="checkbox" checked={v.local} onChange={(e) => setV({ ...v, local: e.target.checked })} /> {t('th.sup.local')}
        </label>
        <div className="full">
          <button className="btn" disabled={busy}>
            <Icon path={mdiPlus} /> {t('th.sup.add')}
          </button>
        </div>
        <div className="full">
          <Msg msg={msg} />
        </div>
      </form>
      {suppliers.length === 0 ? (
        <p className="card muted">{t('th.sup.empty')}</p>
      ) : (
        <div className="card table-wrap">
          <table className="table bank-table">
            <thead>
              <tr>
                <th>{t('th.sup.name')}</th>
                <th>{t('th.sup.city')}</th>
                <th>{t('wh.phone')}</th>
                <th>{t('th.sup.localShort')}</th>
                <th>{t('th.prod.active')}</th>
                <th className="num">{t('th.nav.products')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <Row key={s.id} s={s} n={counts[s.id] ?? 0} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Row({ s, n }: { s: ShopSupplier; n: number }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: s.name, city: s.city, phone: s.phone, local: s.local, active: s.active });
  const dirty = v.name !== s.name || v.city !== s.city || v.phone !== s.phone || v.local !== s.local || v.active !== s.active;
  return (
    <>
      <tr className={s.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('th.sup.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('th.sup.city')} value={v.city} maxLength={80} onChange={(e) => setV({ ...v, city: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('wh.phone')} type="tel" value={v.phone} maxLength={30} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.sup.local')} checked={v.local} onChange={(e) => setV({ ...v, local: e.target.checked })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="num">{n}</td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() => run((sb) => sb.from('shop_suppliers').update({ name: v.name.trim(), city: v.city.trim(), phone: v.phone.trim(), local: v.local, active: v.active }).eq('id', s.id), t('bs.saved'))}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('shop_suppliers').delete().eq('id', s.id))}>
            <Icon path={mdiDeleteOutline} />
          </button>
        </td>
      </tr>
      {msg && !msg.ok && (
        <tr>
          <td colSpan={7}>
            <Msg msg={msg} />
          </td>
        </tr>
      )}
    </>
  );
}
