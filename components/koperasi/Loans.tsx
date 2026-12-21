'use client';

import { useState } from 'react';
import { mdiCashCheck, mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { loanInterest, monthlyInstallment, type KopMember, type KopSettings } from '@/lib/koperasi';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Pinjaman baru dengan jasa flat per bulan; menampilkan hitungan jasa dan angsuran sebelum disimpan. */
export function LoanForm({ userId, members, settings }: { userId: string; members: KopMember[]; settings: KopSettings }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { member: '', principal: '', rate: String(settings.loan_rate), months: '10', date: todayIn(), purpose: '' };
  const [v, setV] = useState(empty);
  const l = { principal: Math.round(Number(v.principal) || 0), rate: Number(v.rate) || 0, months: Math.max(1, Math.round(Number(v.months) || 1)) };
  const valid = !!v.member && l.principal > 0 && l.rate >= 0 && l.rate <= 10 && l.months <= 120;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) => sb.from('kop_loans').insert({ owner_id: userId, member_id: v.member, date: v.date, principal: l.principal, rate: l.rate, months: l.months, purpose: v.purpose.trim() }),
      t('ko.loan.saved'),
    );
    if (ok) setV(empty);
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('ko.member')}
        <select value={v.member} onChange={(e) => setV({ ...v, member: e.target.value })} required>
          <option value="">—</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.number ? `${m.number} · ` : ''}
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('ko.loan.principal')}
        <input type="number" inputMode="numeric" min={1} value={v.principal} onChange={(e) => setV({ ...v, principal: e.target.value })} required />
      </label>
      <label>
        {t('ko.loan.rate')}
        <input type="number" inputMode="decimal" min={0} max={10} step={0.05} value={v.rate} onChange={(e) => setV({ ...v, rate: e.target.value })} required />
      </label>
      <label>
        {t('ko.loan.months')}
        <input type="number" inputMode="numeric" min={1} max={120} value={v.months} onChange={(e) => setV({ ...v, months: e.target.value })} required />
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('ko.loan.purpose')}
        <input value={v.purpose} onChange={(e) => setV({ ...v, purpose: e.target.value })} maxLength={200} placeholder={t('ko.loan.purposePh')} />
      </label>
      {l.principal > 0 && (
        <p className="full alert info">
          {t('ko.loan.preview', { interest: f.rp(loanInterest(l)), total: f.rp(l.principal + loanInterest(l)), monthly: f.rp(monthlyInstallment(l)), months: l.months })}
        </p>
      )}
      <div className="full">
        <button className="btn aksen" disabled={busy || !valid}>
          <Icon path={mdiCheck} /> {t('ko.loan.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Catat satu angsuran; jumlah awal = angsuran bulanan atau sisa bila lebih kecil. */
export function RepayForm({ userId, loanId, suggested }: { userId: string; loanId: string; suggested: number }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ amount: String(suggested), date: todayIn() });
  return (
    <form
      className="row kop-repay"
      onSubmit={async (e) => {
        e.preventDefault();
        const amount = Math.round(Number(v.amount) || 0);
        await run((sb) => sb.from('kop_repayments').insert({ owner_id: userId, loan_id: loanId, date: v.date, amount }), t('ko.loan.paid', { amount: f.rp(amount) }));
      }}
    >
      <input aria-label={t('th.csv.amount')} type="number" inputMode="numeric" min={1} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} required />
      <input aria-label={t('bs.date')} type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      <button className="btn small" disabled={busy || !(Number(v.amount) > 0)}>
        <Icon path={mdiCashCheck} /> {t('ko.loan.pay')}
      </button>
      <Msg msg={msg} />
    </form>
  );
}
