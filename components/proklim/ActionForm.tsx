'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { PK_ADAPTATION, PK_MITIGATION, type PkAction, type PkGroup } from '@/lib/proklim';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Catat aksi adaptasi atau mitigasi baru, atau ubah aksi (`action`). */
export function ActionForm({ userId, groups, action }: { userId: string; groups: PkGroup[]; action?: PkAction }) {
  const { t } = useI18n();
  const router = useRouter();
  const { busy, msg, run } = useBankAction();
  const a = action;
  const empty = { date: todayIn(), title: '', component: 'tutupan_vegetasi', location: '', group_id: '', participants: '', funding: '', description: '', evidence_url: '' };
  const [v, setV] = useState(a ? { ...a, group_id: a.group_id ?? '', participants: String(a.participants) } : empty);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const url = v.evidence_url.trim();
  const urlOk = !url || /^https?:\/\//i.test(url);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const row = {
      date: v.date,
      title: v.title.trim(),
      component: v.component,
      location: v.location.trim(),
      group_id: v.group_id || null,
      participants: Math.max(0, Math.round(Number(v.participants) || 0)),
      funding: v.funding.trim(),
      description: v.description.trim(),
      evidence_url: url,
    };
    if (a) {
      if (await run((sb) => sb.from('pk_actions').update(row).eq('id', a.id), t('bs.saved'))) router.push('/proklim/aksi?bulan=' + v.date.slice(0, 7));
      return;
    }
    if (await run((sb) => sb.from('pk_actions').insert({ ...row, owner_id: userId }), t('pk.act.saved'))) setV({ ...empty, date: v.date, component: v.component, location: v.location, group_id: v.group_id });
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label className="full">
        {t('pk.act.title')}
        <input value={v.title} onChange={(e) => set({ title: e.target.value })} maxLength={160} required placeholder={t('pk.act.titlePh')} />
      </label>
      <label className="full">
        {t('pk.act.component')}
        <select value={v.component} onChange={(e) => set({ component: e.target.value as typeof v.component })}>
          <optgroup label={t('pk.grp.adaptasi')}>
            {PK_ADAPTATION.map((c) => (
              <option key={c} value={c}>{t('pk.comp.' + c)}</option>
            ))}
          </optgroup>
          <optgroup label={t('pk.grp.mitigasi')}>
            {PK_MITIGATION.map((c) => (
              <option key={c} value={c}>{t('pk.comp.' + c)}</option>
            ))}
          </optgroup>
          <optgroup label={t('pk.grp.kelembagaan')}>
            <option value="kelembagaan">{t('pk.comp.kelembagaan')}</option>
          </optgroup>
        </select>
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => set({ date: e.target.value })} required />
      </label>
      <label>
        {t('pk.act.location')}
        <input value={v.location} onChange={(e) => set({ location: e.target.value })} maxLength={120} placeholder={t('pk.act.locationPh')} />
      </label>
      <label>
        {t('pk.act.group')}
        <select value={v.group_id} onChange={(e) => set({ group_id: e.target.value })}>
          <option value="">—</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
      </label>
      <label>
        {t('aw.act.participants')}
        <input type="number" inputMode="numeric" min={0} value={v.participants} onChange={(e) => set({ participants: e.target.value })} placeholder="0" />
      </label>
      <label>
        {t('pk.act.funding')}
        <input value={v.funding} onChange={(e) => set({ funding: e.target.value })} maxLength={120} placeholder={t('pk.act.fundingPh')} list="pk-funding" />
        <datalist id="pk-funding">
          {['Swadaya', 'Dana desa', 'APBD', 'CSR', 'Hibah'].map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
      </label>
      <label>
        {t('aw.act.evidence')}
        <input type="url" value={v.evidence_url} onChange={(e) => set({ evidence_url: e.target.value })} maxLength={500} placeholder="https://drive.google.com/…" />
      </label>
      <label className="full">
        {t('aw.act.description')}
        <textarea rows={3} value={v.description} onChange={(e) => set({ description: e.target.value })} maxLength={1000} placeholder={t('aw.act.descriptionPh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.title.trim() || !urlOk}>
          <Icon path={mdiCheck} /> {a ? t('bs.save') : t('pk.act.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}
