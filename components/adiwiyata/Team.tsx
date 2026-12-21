'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { ADW_ROLES, type AdwMember, type AdwSchool } from '@/lib/adiwiyata';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Tim Adiwiyata dan kader lingkungan. */
export function Team({ userId, members }: { userId: string; members: AdwMember[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: '', role: 'siswa', class_name: '', kader: true });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run((sb) => sb.from('adw_members').insert({ owner_id: userId, name: v.name.trim(), role: v.role, class_name: v.class_name.trim(), kader: v.kader }), t('aw.team.added'));
    if (ok) setV({ ...v, name: '', class_name: v.class_name });
  }

  return (
    <div className="stack tight">
      <form className="card grid-form" onSubmit={add}>
        <label>
          {t('aw.team.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} required />
        </label>
        <label>
          {t('aw.team.role')}
          <select value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>
            {ADW_ROLES.map((r) => (
              <option key={r} value={r}>{t('aw.role.' + r)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('aw.team.class')}
          <input value={v.class_name} onChange={(e) => setV({ ...v, class_name: e.target.value })} maxLength={40} placeholder={t('aw.team.classPh')} />
        </label>
        <label className="check">
          <input type="checkbox" checked={v.kader} onChange={(e) => setV({ ...v, kader: e.target.checked })} /> {t('aw.team.kader')}
        </label>
        <div className="full">
          <button className="btn" disabled={busy}>
            <Icon path={mdiPlus} /> {t('aw.team.add')}
          </button>
        </div>
        <div className="full">
          <Msg msg={msg} />
        </div>
      </form>
      {members.length === 0 ? (
        <p className="card muted">{t('aw.team.empty')}</p>
      ) : (
        <div className="card table-wrap">
          <table className="table bank-table">
            <thead>
              <tr>
                <th>{t('aw.team.name')}</th>
                <th>{t('aw.team.role')}</th>
                <th>{t('aw.team.class')}</th>
                <th>{t('aw.team.kaderShort')}</th>
                <th>{t('th.prod.active')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <MemberRow key={m.id} m={m} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function MemberRow({ m }: { m: AdwMember }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: m.name, role: m.role as string, class_name: m.class_name, kader: m.kader, active: m.active });
  const dirty = v.name !== m.name || v.role !== m.role || v.class_name !== m.class_name || v.kader !== m.kader || v.active !== m.active;
  return (
    <>
      <tr className={m.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('aw.team.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('aw.team.role')} value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>
            {ADW_ROLES.map((r) => (
              <option key={r} value={r}>{t('aw.role.' + r)}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('aw.team.class')} value={v.class_name} maxLength={40} onChange={(e) => setV({ ...v, class_name: e.target.value })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('aw.team.kader')} checked={v.kader} onChange={(e) => setV({ ...v, kader: e.target.checked })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() => run((sb) => sb.from('adw_members').update({ ...v, name: v.name.trim(), class_name: v.class_name.trim() }).eq('id', m.id), t('bs.saved'))}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('adw_members').delete().eq('id', m.id))}>
            <Icon path={mdiDeleteOutline} />
          </button>
        </td>
      </tr>
      {msg && !msg.ok && (
        <tr>
          <td colSpan={6}>
            <Msg msg={msg} />
          </td>
        </tr>
      )}
    </>
  );
}

/** Sekolah imbas: sekolah lain yang dibina. */
export function Schools({ userId, schools }: { userId: string; schools: AdwSchool[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: '', npsn: '', city: '', since: '', note: '' });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) => sb.from('adw_schools').insert({ owner_id: userId, name: v.name.trim(), npsn: v.npsn.trim(), city: v.city.trim(), since: v.since || null, note: v.note.trim() }),
      t('aw.school.added'),
    );
    if (ok) setV({ name: '', npsn: '', city: '', since: '', note: '' });
  }

  return (
    <section className="card stack tight">
      <h2>{t('aw.school.title')}</h2>
      <p className="muted">{t('aw.school.intro')}</p>
      <form className="grid-form" onSubmit={add}>
        <label>
          {t('aw.school.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={160} required />
        </label>
        <label>
          NPSN
          <input value={v.npsn} onChange={(e) => setV({ ...v, npsn: e.target.value })} maxLength={20} inputMode="numeric" />
        </label>
        <label>
          {t('th.sup.city')}
          <input value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} maxLength={80} />
        </label>
        <label>
          {t('aw.school.since')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={v.since} onChange={(e) => setV({ ...v, since: e.target.value })} />
        </label>
        <div className="full">
          <button className="btn small" disabled={busy}>
            <Icon path={mdiPlus} /> {t('aw.school.add')}
          </button>
        </div>
        <div className="full">
          <Msg msg={msg} />
        </div>
      </form>
      {schools.length > 0 && (
        <ul className="history">
          {schools.map((s) => (
            <li key={s.id}>
              <span>
                <strong>{s.name}</strong>
                <span className="muted">
                  {s.npsn && ` · NPSN ${s.npsn}`}
                  {s.city && ` · ${s.city}`}
                  {s.since && ` · ${t('aw.school.sinceShort', { date: f.date(s.since) })}`}
                </span>
              </span>
              <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('adw_schools').delete().eq('id', s.id))}>
                <Icon path={mdiDeleteOutline} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
