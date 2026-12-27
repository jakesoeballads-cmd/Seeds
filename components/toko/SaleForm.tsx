'use client';

import { useMemo, useState } from 'react';
import { mdiCheck, mdiClose, mdiPlus } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { PAY_METHODS, type ShopProduct } from '@/lib/toko-hijau';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

type Line = { key: number; product: string; qty: string; own: boolean };
const blank = (): Line => ({ key: Date.now() + Math.random(), product: '', qty: '1', own: false });

/** Kasir: pilih produk dan jumlah, tandai bila pembeli membawa wadah sendiri, total dihitung otomatis. */
export function SaleForm({ products }: { products: ShopProduct[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [date, setDate] = useState(() => todayIn());
  const [method, setMethod] = useState<string>('tunai');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<Line[]>([blank()]);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const amountOf = (l: Line) => {
    const p = byId.get(l.product);
    const q = Math.round((Number(l.qty) || 0) * 100) / 100;
    return p && q > 0 ? Math.round(q * p.price) : 0;
  };
  const total = lines.reduce((s, l) => s + amountOf(l), 0);
  const valid = lines.some((l) => l.product && Number(l.qty) > 0);
  const set = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const items = lines.filter((l) => l.product && Number(l.qty) > 0).map((l) => ({ product: l.product, qty: Number(l.qty), own: l.own }));
    const ok = await run((sb) => sb.rpc('shop_record_sale', { p_date: date, p_method: method, p_note: note, p_items: items }), t('th.sale.saved', { amount: f.rp(total) }));
    if (ok) {
      setLines([blank()]);
      setNote('');
    }
  }

  return (
    <form className="card stack tight" onSubmit={submit}>
      <div className="deposit-lines">
        {lines.map((l, i) => {
          const p = byId.get(l.product);
          const low = p && Number(p.stock) - (Number(l.qty) || 0) < 0;
          return (
            <div key={l.key} className="deposit-line shop-line">
              <label>
                <span className={i ? 'visually-hidden' : ''}>{t('th.prod.name')}</span>
                <select value={l.product} onChange={(e) => set(l.key, { product: e.target.value, own: false })}>
                  <option value="">{t('th.sale.pick')}</option>
                  {products.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} ({f.rp(x.price)}/{t('th.unit.' + x.unit)})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className={i ? 'visually-hidden' : ''}>{t('th.qty')}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={p?.unit === 'pcs' ? 1 : 0.01}
                  step={p?.unit === 'pcs' ? 1 : 0.01}
                  placeholder={p ? t('th.unit.' + p.unit) : undefined}
                  value={l.qty}
                  onChange={(e) => set(l.key, { qty: e.target.value })}
                />
              </label>
              <span className="deposit-amount">{f.rp(amountOf(l))}</span>
              <button type="button" className="btn small ghost" aria-label={t('bs.dep.removeLine')} title={t('bs.dep.removeLine')} disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                <Icon path={mdiClose} />
              </button>
              {p && (p.refill || low) && (
                <span className="shop-line-extra">
                  {p.refill && (
                    <label className="check">
                      <input type="checkbox" checked={l.own} onChange={(e) => set(l.key, { own: e.target.checked })} /> {t('th.sale.own')}
                    </label>
                  )}
                  {low && <span className="minus small-print">{t('th.sale.lowStock', { n: f.num(Number(p.stock)) })}</span>}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div>
        <button type="button" className="btn small ghost" disabled={lines.length >= 50} onClick={() => setLines((ls) => [...ls, blank()])}>
          <Icon path={mdiPlus} /> {t('th.sale.addLine')}
        </button>
      </div>
      <div className="grid-form">
        <label>
          {t('th.sale.method')}
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            {PAY_METHODS.map((m) => (
              <option key={m} value={m}>{t('th.pay.' + m)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('bs.date')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="full">
          {t('bs.note')}
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t('bs.notePh')} />
        </label>
      </div>
      <div className="deposit-total">
        <span>{t('th.total')}</span>
        <strong>{f.rp(total)}</strong>
      </div>
      <div>
        <button className="btn aksen" disabled={busy || !valid}>
          <Icon path={mdiCheck} /> {t('th.sale.submit')}
        </button>
      </div>
      <Msg msg={msg} />
    </form>
  );
}
