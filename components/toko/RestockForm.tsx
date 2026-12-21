'use client';

import { useState } from 'react';
import { mdiPackageVariantPlus } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import type { ShopProduct } from '@/lib/toko-hijau';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Catat stok masuk: produk, jumlah, dan total harga beli. */
export function RestockForm({ products, initial }: { products: ShopProduct[]; initial?: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ product: initial ?? '', date: todayIn(), qty: '', cost: '', note: '' });
  const p = products.find((x) => x.id === v.product);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) => sb.rpc('shop_record_restock', { p_product: v.product, p_date: v.date, p_qty: Number(v.qty), p_cost: Math.max(0, Math.round(Number(v.cost) || 0)), p_note: v.note }),
      t('th.stock.saved'),
    );
    if (ok) setV({ ...v, qty: '', cost: '', note: '' });
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('th.prod.name')}
        <select value={v.product} onChange={(e) => setV({ ...v, product: e.target.value })} required>
          <option value="">{t('th.sale.pick')}</option>
          {products.map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </select>
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('th.qty')} {p && `(${t('th.unit.' + p.unit)})`}
        <input type="number" inputMode="decimal" min={0.01} step={0.01} value={v.qty} onChange={(e) => setV({ ...v, qty: e.target.value })} required />
      </label>
      <label>
        {t('th.stock.cost')}
        <input type="number" inputMode="numeric" min={0} value={v.cost} onChange={(e) => setV({ ...v, cost: e.target.value })} placeholder="0" />
      </label>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('bs.notePh')} />
      </label>
      <div className="full">
        <button className="btn" disabled={busy || !v.product || !(Number(v.qty) > 0)}>
          <Icon path={mdiPackageVariantPlus} /> {t('th.stock.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}
