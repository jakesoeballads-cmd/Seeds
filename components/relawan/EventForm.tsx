'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import type { RvEvent, RvMember } from '@/lib/relawan';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Catat kegiatan dan daftar hadir sekaligus; jam per anggota bawaan = lama kegiatan. */
export function EventForm({ members, event }: { members: RvMember[]; event?: RvEvent }) {
  const { t } = useI18n();
  const router = useRouter();
  const { busy, msg, run } = useBankAction();
  const e0 = event;
  const empty = { date: todayIn(), title: '', location: '', hours: '', note: '' };
  const [v, setV] = useState(e0 ? { date: e0.date, title: e0.title, location: e0.location, hours: String(Number(e0.hours)), note: e0.note } : empty);
  const [att, setAtt] = useState<Record<string, string>>(() => Object.fromEntries((e0?.attendance ?? []).map((a) => [a.member_id, Number(a.hours) === Number(e0?.hours) ? '' : String(Number(a.hours))])));
  const shown = members.filter((m) => m.active || m.id in att);
  const toggle = (id: string, on: boolean) =>
    setAtt((a) => {
      const n = { ...a };
      if (on) n[id] = '';
      else delete n[id];
      return n;
    });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const attendees = Object.entries(att).map(([member, h]) => (h.trim() === '' ? { member } : { member, hours: Number(h) }));
    const ok = await run(
      (sb) => sb.rpc('rv_save_event', { p_id: e0?.id ?? null, p_date: v.date, p_title: v.title, p_location: v.location, p_hours: Number(v.hours) || 0, p_note: v.note, p_attendees: attendees }),
      t('rv.ev.saved', { n: attendees.length }),
    );
    if (!ok) return;
    if (e0) router.push('/relawan/kegiatan');
    else {
      setV({ ...empty, date: v.date });
      setAtt({});
    }
  }

  return (
    <form className="stack tight" onSubmit={submit}>
      <div className="grid-form">
        <label className="full">
          {t('rv.ev.title')}
          <input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} maxLength={160} required placeholder={t('rv.ev.titlePh')} />
        </label>
        <label>
          {t('bs.date')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
        </label>
        <label>
          {t('rv.ev.hours')}
          <input type="number" inputMode="decimal" min={0} max={240} step={0.5} value={v.hours} onChange={(e) => setV({ ...v, hours: e.target.value })} required />
        </label>
        <label>
          {t('pk.act.location')}
          <input value={v.location} onChange={(e) => setV({ ...v, location: e.target.value })} maxLength={120} />
        </label>
        <label>
          {t('bs.note')}
          <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={1000} placeholder={t('bs.notePh')} />
        </label>
      </div>
      <fieldset className="eco-fieldset stack tight">
        <legend>
          {t('rv.ev.attendance')} ({Object.keys(att).length})
        </legend>
        {shown.length === 0 ? (
          <p className="muted">{t('rv.ev.noMembers')}</p>
        ) : (
          <>
            <div className="row">
              <button type="button" className="btn small ghost" onClick={() => setAtt(Object.fromEntries(shown.map((m) => [m.id, att[m.id] ?? ''])))}>
                {t('rv.ev.all')}
              </button>
              <button type="button" className="btn small ghost" onClick={() => setAtt({})}>
                {t('rv.ev.none')}
              </button>
            </div>
            <div className="rv-attendance">
              {shown.map((m) => (
                <div key={m.id} className={m.id in att ? 'on' : ''}>
                  <label className="check">
                    <input type="checkbox" checked={m.id in att} onChange={(e) => toggle(m.id, e.target.checked)} /> {m.name}
                  </label>
                  {m.id in att && (
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={240}
                      step={0.5}
                      aria-label={t('rv.ev.memberHours', { name: m.name })}
                      placeholder={v.hours || '0'}
                      value={att[m.id]}
                      onChange={(e) => setAtt({ ...att, [m.id]: e.target.value })}
                    />
                  )}
                </div>
              ))}
            </div>
            <p className="muted small-print">{t('rv.ev.hoursHint')}</p>
          </>
        )}
      </fieldset>
      <div>
        <button className="btn aksen" disabled={busy || !v.title.trim() || v.hours === ''}>
          <Icon path={mdiCheck} /> {e0 ? t('bs.save') : t('rv.ev.submit')}
        </button>
      </div>
      <Msg msg={msg} />
    </form>
  );
}

/** Hapus kegiatan (beserta daftar hadirnya). */
export function DeleteEvent({ id }: { id: string }) {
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
        <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.rpc('rv_delete_event', { p_id: id }))}>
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
