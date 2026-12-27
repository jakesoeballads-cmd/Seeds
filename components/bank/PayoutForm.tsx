'use client';

import { useState } from 'react';
import { mdiCashMinus } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';
import { Msg, useBankAction } from './useBankAction';

/** Catat penarikan tabungan nasabah (uang tunai dari kas bank sampah). */
export function PayoutForm({ customerId, balance }: { customerId: string; balance: number }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => todayIn());
  const [note, setNote] = useState('');
  const n = Math.round(Number(amount) || 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) => sb.rpc('waste_record_payout', { p_customer: customerId, p_date: date, p_amount: n, p_note: note }),
      t('bs.pay.saved', { amount: f.rp(n) }),
    );
    if (ok) {
      setAmount('');
      setNote('');
    }
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('bs.pay.amount')}
        <input type="number" inputMode="numeric" min={1} max={balance} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <label className="full">
        {t('bs.note')}
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      </label>
      <div className="full row">
        <button className="btn" disabled={busy || n <= 0 || n > balance}>
          <Icon path={mdiCashMinus} /> {t('bs.pay.submit')}
        </button>
        <span className="muted">{t('bs.pay.max', { amount: f.rp(balance) })}</span>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}
