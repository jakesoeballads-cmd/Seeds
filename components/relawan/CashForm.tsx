'use client';

import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { RV_CASH_IN, RV_CASH_OUT, type RvMember } from '@/lib/relawan';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Catat uang masuk (iuran, donasi) atau keluar (alat, konsumsi, transport) dari kas komunitas. */
export function CashForm({ userId, members }: { userId: string; members: RvMember[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ direction: 'masuk' as 'masuk' | 'keluar', category: 'iuran', amount: '', member: '', date: todayIn(), note: '' });
  const cats = v.direction === 'masuk' ? RV_CASH_IN : RV_CASH_OUT;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Math.round(Number(v.amount) || 0);
    const ok = await run(
      (sb) =>
        sb.from('rv_cash').insert({
          owner_id: userId,
          date: v.date,
          direction: v.direction,
          category: v.category,
          amount,
          member_id: v.category === 'iuran' && v.member ? v.member : null,
          note: v.note.trim(),
        }),
      t('rv.cash.saved', { amount: f.rp(amount) }),
    );
    if (ok) setV({ ...v, amount: '', member: '', note: '' });
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <div className="full row rv-direction" aria-label={t('rv.cash.direction')}>
        {(['masuk', 'keluar'] as const).map((d) => (
          <button
            key={d}
            type="button"
            className={`chip${v.direction === d ? ' on' : ''}`}
            aria-pressed={v.direction === d}
            onClick={() => setV({ ...v, direction: d, category: d === 'masuk' ? 'iuran' : 'konsumsi', member: '' })}
          >
            {t('rv.dir.' + d)}
          </button>
        ))}
      </div>
      <label>
        {t('rv.cash.category')}
        <select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>
          {cats.map((c) => (
            <option key={c} value={c}>{t('rv.cat.' + c)}</option>
          ))}
        </select>
      </label>
      <label>
        {t('th.csv.amount')}
        <input type="number" inputMode="numeric" min={1} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} required />
      </label>
      {v.category === 'iuran' && (
        <label>
          {t('rv.cash.member')}
          <select value={v.member} onChange={(e) => setV({ ...v, member: e.target.value })}>
            <option value="">—</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('bs.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !(Number(v.amount) > 0)}>
          <Icon path={mdiCheck} /> {t('rv.cash.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Hapus satu catatan kas atau pinjaman. */
export function DeleteRv({ table, id }: { table: 'rv_cash' | 'rv_loans'; id: string }) {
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
    <span className="stack tight">
      <span className="row">
        <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.from(table).delete().eq('id', id))}>
          {t('wh.bk.deleteYes')}
        </button>
        <button type="button" className="btn small ghost" onClick={() => setAsk(false)}>
          {t('bs.cancelNo')}
        </button>
      </span>
      <Msg msg={msg} />
    </span>
  );
}
