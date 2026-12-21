'use client';

import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { ADW_KINDS, KIND_UNIT, type AdwKind } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Catat angka rutin: sampah terpilah, kompos, tanaman, biopori, pemakaian listrik dan air. */
export function RecordForm({ userId }: { userId: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ date: todayIn(), kind: 'sampah_organik' as AdwKind, quantity: '', note: '' });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) => sb.from('adw_records').insert({ owner_id: userId, date: v.date, kind: v.kind, quantity: Math.max(0, Number(v.quantity) || 0), note: v.note.trim() }),
      t('aw.rec.saved'),
    );
    if (ok) setV({ ...v, quantity: '', note: '' });
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('aw.rec.kind')}
        <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value as AdwKind })}>
          {ADW_KINDS.map((k) => (
            <option key={k} value={k}>
              {t('aw.kind.' + k)} ({KIND_UNIT[k]})
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('th.qty')} ({KIND_UNIT[v.kind]})
        <input type="number" inputMode="decimal" min={0} step={0.01} value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} required />
        {(v.kind === 'listrik' || v.kind === 'air') && <span className="muted small-print">{t('aw.rec.meterHint')}</span>}
      </label>
      <label>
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
