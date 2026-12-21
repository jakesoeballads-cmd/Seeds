'use client';

import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { KOP_KINDS, type KopKind, type KopMember, type KopSettings } from '@/lib/koperasi';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Setor atau tarik simpanan pokok, wajib, atau sukarela. Jumlah terisi otomatis dari pengaturan untuk pokok dan wajib. */
export function SavingForm({ userId, members, settings, member }: { userId: string; members: KopMember[]; settings: KopSettings; member?: string }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const preset = (k: KopKind) => (k === 'pokok' ? settings.pokok : k === 'wajib' ? settings.wajib : 0) || '';
  const [v, setV] = useState({ member: member ?? '', kind: 'wajib' as KopKind, direction: 'setor' as 'setor' | 'tarik', amount: String(preset('wajib')), date: todayIn(), note: '' });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Math.round(Number(v.amount) || 0);
    const ok = await run(
      (sb) => sb.from('kop_savings').insert({ owner_id: userId, member_id: v.member, date: v.date, kind: v.kind, direction: v.direction, amount, note: v.note.trim() }),
      t(v.direction === 'setor' ? 'ko.sav.savedIn' : 'ko.sav.savedOut', { amount: f.rp(amount) }),
    );
    if (ok) setV({ ...v, member: member ?? '', note: '' });
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <div className="full row rv-direction" aria-label={t('rv.cash.direction')}>
        {(['setor', 'tarik'] as const).map((d) => (
          <button key={d} type="button" className={`chip${v.direction === d ? ' on' : ''}`} aria-pressed={v.direction === d} onClick={() => setV({ ...v, direction: d })}>
            {t('ko.dir.' + d)}
          </button>
        ))}
      </div>
      {!member && (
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
      )}
      <label>
        {t('ko.sav.kind')}
        <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value as KopKind, amount: String(preset(e.target.value as KopKind)) })}>
          {KOP_KINDS.map((k) => (
            <option key={k} value={k}>{t('ko.kind.' + k)}</option>
          ))}
        </select>
      </label>
      <label>
        {t('th.csv.amount')}
        <input type="number" inputMode="numeric" min={1} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} required />
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('bs.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.member || !(Number(v.amount) > 0)}>
          <Icon path={mdiCheck} /> {t('rv.cash.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Hapus satu catatan koperasi (simpanan, pinjaman, angsuran, buku usaha). */
export function DeleteKop({ table, id }: { table: 'kop_savings' | 'kop_loans' | 'kop_repayments' | 'kop_ledger'; id: string }) {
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
      {table === 'kop_loans' && <span className="small-print minus">{t('ko.loan.deleteWarn')}</span>}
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
