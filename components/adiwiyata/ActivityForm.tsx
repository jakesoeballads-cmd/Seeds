'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { ADW_COMPONENTS, ADW_TOPICS, type AdwActivity } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Catat kegiatan Gerakan PBLHS baru, atau ubah kegiatan (`activity`). */
export function ActivityForm({ userId, activity }: { userId: string; activity?: AdwActivity }) {
  const { t } = useI18n();
  const router = useRouter();
  const { busy, msg, run } = useBankAction();
  const a = activity;
  const empty = { date: todayIn(), title: '', component: 'perawatan', topic: 'sampah', participants: '', in_lesson: false, partner: '', description: '', evidence_url: '' };
  const [v, setV] = useState(a ? { ...a, participants: String(a.participants) } : empty);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const url = v.evidence_url.trim();
  const urlOk = !url || /^https?:\/\//i.test(url);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const row = {
      date: v.date,
      title: v.title.trim(),
      component: v.component,
      topic: v.topic,
      participants: Math.max(0, Math.round(Number(v.participants) || 0)),
      in_lesson: v.in_lesson,
      partner: v.partner.trim(),
      description: v.description.trim(),
      evidence_url: url,
    };
    if (a) {
      if (await run((sb) => sb.from('adw_activities').update(row).eq('id', a.id), t('bs.saved'))) router.push('/adiwiyata/kegiatan?bulan=' + v.date.slice(0, 7));
      return;
    }
    if (await run((sb) => sb.from('adw_activities').insert({ ...row, owner_id: userId }), t('aw.act.saved'))) setV({ ...empty, date: v.date, component: v.component, topic: v.topic });
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label className="full">
        {t('aw.act.title')}
        <input value={v.title} onChange={(e) => set({ title: e.target.value })} maxLength={160} required placeholder={t('aw.act.titlePh')} />
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => set({ date: e.target.value })} required />
      </label>
      <label>
        {t('aw.act.participants')}
        <input type="number" inputMode="numeric" min={0} value={v.participants} onChange={(e) => set({ participants: e.target.value })} placeholder="0" />
      </label>
      <label>
        {t('aw.act.component')}
        <select value={v.component} onChange={(e) => set({ component: e.target.value as typeof v.component })}>
          {ADW_COMPONENTS.map((c) => (
            <option key={c} value={c}>{t('aw.comp.' + c)}</option>
          ))}
        </select>
      </label>
      <label>
        {t('aw.act.topic')}
        <select value={v.topic} onChange={(e) => set({ topic: e.target.value as typeof v.topic })}>
          {ADW_TOPICS.map((c) => (
            <option key={c} value={c}>{t('aw.topic.' + c)}</option>
          ))}
        </select>
      </label>
      <label className="full">
        {t('aw.act.description')}
        <textarea rows={3} value={v.description} onChange={(e) => set({ description: e.target.value })} maxLength={1000} placeholder={t('aw.act.descriptionPh')} />
      </label>
      <label>
        {t('aw.act.partner')}
        <input value={v.partner} onChange={(e) => set({ partner: e.target.value })} maxLength={160} placeholder={t('bs.notePh')} />
      </label>
      <label>
        {t('aw.act.evidence')}
        <input type="url" value={v.evidence_url} onChange={(e) => set({ evidence_url: e.target.value })} maxLength={500} placeholder="https://drive.google.com/…" />
        <span className="muted small-print">{t('aw.act.evidenceHint')}</span>
      </label>
      <label className="check full">
        <input type="checkbox" checked={v.in_lesson} onChange={(e) => set({ in_lesson: e.target.checked })} /> {t('aw.act.inLesson')}
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.title.trim() || !urlOk}>
          <Icon path={mdiCheck} /> {a ? t('bs.save') : t('aw.act.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}
