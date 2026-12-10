'use client';

import { useState } from 'react';
import { mdiContentSave } from '@mdi/js';
import type { KopSettings } from '@/lib/koperasi';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Pengaturan sesuai AD/ART: simpanan pokok dan wajib, jasa pinjaman, dan porsi SHU untuk jasa modal dan jasa anggota. */
export function Settings({ userId, settings }: { userId: string; settings: KopSettings }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ pokok: String(settings.pokok), wajib: String(settings.wajib), loan_rate: String(settings.loan_rate), shu_modal: String(settings.shu_modal), shu_usaha: String(settings.shu_usaha) });
  const n = (k: keyof typeof v) => Number(v[k]) || 0;
  const valid = n('shu_modal') + n('shu_usaha') <= 100 && n('loan_rate') <= 10;
  const field = (k: keyof typeof v, label: string, step = 1, max?: number) => (
    <label>
      {t(label)}
      <input type="number" inputMode="decimal" min={0} max={max} step={step} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} required />
    </label>
  );
  return (
    <form
      className="grid-form"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          (sb) =>
            sb.from('kop_settings').upsert({ owner_id: userId, pokok: Math.round(n('pokok')), wajib: Math.round(n('wajib')), loan_rate: n('loan_rate'), shu_modal: n('shu_modal'), shu_usaha: n('shu_usaha'), updated_at: new Date().toISOString() }),
          t('bs.saved'),
        );
      }}
    >
      {field('pokok', 'ko.set.pokok')}
      {field('wajib', 'ko.set.wajib')}
      {field('loan_rate', 'ko.loan.rate', 0.05, 10)}
      {field('shu_modal', 'ko.set.modal', 0.5, 100)}
      {field('shu_usaha', 'ko.set.usaha', 0.5, 100)}
      <p className="full muted small-print">{t('ko.set.hint', { rest: Math.max(0, 100 - n('shu_modal') - n('shu_usaha')) })}</p>
      <div className="full">
        <button className="btn" disabled={busy || !valid}>
          <Icon path={mdiContentSave} /> {t('bs.save')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}
