'use client';

import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { PK_INDICATORS, PK_UNIT, type PkIndicator } from '@/lib/proklim';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Catat capaian angka: pohon, biopori, sumur resapan, sampah, kompos, pekarangan, energi, IPAL. */
export function OutputForm({ userId }: { userId: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ date: todayIn(), indicator: 'pohon' as PkIndicator, quantity: '', location: '', note: '' });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('pk_outputs').insert({ owner_id: userId, date: v.date, indicator: v.indicator, quantity: Math.max(0, Number(v.quantity) || 0), location: v.location.trim(), note: v.note.trim() }),
      t('aw.rec.saved'),
    );
    if (ok) setV({ ...v, quantity: '', note: '' });
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('pk.out.indicator')}
        <select value={v.indicator} onChange={(e) => setV({ ...v, indicator: e.target.value as PkIndicator })}>
          {PK_INDICATORS.map((k) => (
            <option key={k} value={k}>
              {t('pk.ind.' + k)} ({PK_UNIT[k]})
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('th.qty')} ({PK_UNIT[v.indicator]})
        <input type="number" inputMode="decimal" min={0} step={0.01} value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} required />
      </label>
      <label>
        {t('pk.act.location')}
        <input value={v.location} onChange={(e) => setV({ ...v, location: e.target.value })} maxLength={120} placeholder={t('pk.act.locationPh')} />
      </label>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('bs.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || v.quantity === ''}>
          <Icon path={mdiCheck} /> {t('aw.rec.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}
