'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { mdiCheck, mdiClose, mdiPlus } from '@mdi/js';
import { todayIn, type WasteCustomer, type WasteType } from '@/lib/bank-sampah';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';
import { Msg, useBankAction } from './useBankAction';

type Line = { key: number; type: string; qty: string };

/** Catat setoran: pilih nasabah, isi berat atau jumlah tiap jenis sampah, total dihitung otomatis. */
export function DepositForm({ customers, types, initialCustomer }: { customers: WasteCustomer[]; types: WasteType[]; initialCustomer?: string }) {
  const { t, f } = useI18n();
  const router = useRouter();
  const { busy, msg, run } = useBankAction();
  const [customer, setCustomer] = useState(initialCustomer ?? '');
  const [date, setDate] = useState(() => todayIn());
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<Line[]>([{ key: 1, type: '', qty: '' }]);
  const byId = useMemo(() => new Map(types.map((x) => [x.id, x])), [types]);

  const amountOf = (l: Line) => {
    const w = byId.get(l.type);
    const q = Math.round((Number(l.qty) || 0) * 100) / 100;
    return w && q > 0 ? Math.round(q * w.price) : 0;
  };
  const total = lines.reduce((s, l) => s + amountOf(l), 0);
  const valid = customer && lines.some((l) => l.type && Number(l.qty) > 0);
  const set = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const items = lines.filter((l) => l.type && Number(l.qty) > 0).map((l) => ({ type: l.type, qty: Number(l.qty) }));
    const ok = await run(
      (sb) => sb.rpc('waste_record_deposit', { p_customer: customer, p_date: date, p_note: note, p_items: items }),
      t('bs.dep.saved', { amount: f.rp(total) }),
    );
    if (ok) {
      setLines([{ key: Date.now(), type: '', qty: '' }]);
      setNote('');
      if (initialCustomer) router.push(`/bank-sampah/nasabah/${customer}`);
    }
  }

  return (
    <form className="card stack tight" onSubmit={submit}>
      <div className="grid-form">
        <label>
          {t('bs.dep.customer')}
          <select value={customer} onChange={(e) => setCustomer(e.target.value)} required>
            <option value="">{t('bs.dep.pickCustomer')}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('bs.date')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
      </div>

      <div className="deposit-lines">
        {lines.map((l, i) => {
          const w = byId.get(l.type);
          return (
            <div key={l.key} className="deposit-line">
              <label>
                <span className={i ? 'visually-hidden' : ''}>{t('bs.dep.type')}</span>
                <select value={l.type} onChange={(e) => set(l.key, { type: e.target.value })}>
                  <option value="">{t('bs.dep.pickType')}</option>
                  {types.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} ({f.rp(x.price)}/{t('bs.unit.' + x.unit)})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className={i ? 'visually-hidden' : ''}>{t('bs.dep.qty')}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={w?.unit === 'pcs' ? 1 : 0.01}
                  max={100000}
                  step={w?.unit === 'pcs' ? 1 : 0.01}
                  placeholder={w ? t('bs.unit.' + w.unit) : undefined}
                  value={l.qty}
                  onChange={(e) => set(l.key, { qty: e.target.value })}
                />
              </label>
              <span className="deposit-amount">{f.rp(amountOf(l))}</span>
              <button
                type="button"
                className="btn small ghost"
                aria-label={t('bs.dep.removeLine')}
                title={t('bs.dep.removeLine')}
                disabled={lines.length === 1}
                onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
              >
                <Icon path={mdiClose} />
              </button>
            </div>
          );
        })}
      </div>
      <div>
        <button
          type="button"
          className="btn small ghost"
          disabled={lines.length >= 30}
          onClick={() => setLines((ls) => [...ls, { key: Date.now(), type: '', qty: '' }])}
        >
          <Icon path={mdiPlus} /> {t('bs.dep.addLine')}
        </button>
      </div>
      <label>
        {t('bs.note')}
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t('bs.notePh')} />
      </label>
      <div className="deposit-total">
        <span>{t('bs.dep.total')}</span>
        <strong>{f.rp(total)}</strong>
      </div>
      <div>
        <button className="btn aksen" disabled={busy || !valid}>
          <Icon path={mdiCheck} /> {t('bs.dep.submit')}
        </button>
      </div>
      <Msg msg={msg} />
    </form>
  );
}
