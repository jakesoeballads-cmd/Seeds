'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { PK_GROUP_KINDS, type PkGroup } from '@/lib/proklim';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Kelompok warga penggerak ProKlim. */
export function Groups({ userId, groups, counts }: { userId: string; groups: PkGroup[]; counts: Record<string, number> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', kind: 'kelompok_tani', leader: '', phone: '', members: '' };
  const [v, setV] = useState(empty);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) => sb.from('pk_groups').insert({ owner_id: userId, name: v.name.trim(), kind: v.kind, leader: v.leader.trim(), phone: v.phone.trim(), members: Math.max(0, Math.round(Number(v.members) || 0)) }),
      t('pk.grp.added'),
    );
    if (ok) setV(empty);
  }

  return (
    <div className="stack tight">
      <form className="card grid-form" onSubmit={add}>
        <label>
          {t('pk.grp.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} required placeholder={t('pk.grp.namePh')} />
        </label>
        <label>
          {t('pk.grp.kind')}
          <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {PK_GROUP_KINDS.map((k) => (
              <option key={k} value={k}>{t('pk.kind.' + k)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('pk.grp.leader')}
          <input value={v.leader} onChange={(e) => setV({ ...v, leader: e.target.value })} maxLength={120} />
        </label>
        <label>
          {t('wh.phone')}
          <input type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} maxLength={30} />
        </label>
        <label>
          {t('pk.grp.members')}
          <input type="number" inputMode="numeric" min={0} value={v.members} onChange={(e) => setV({ ...v, members: e.target.value })} placeholder="0" />
        </label>
        <div className="full">
          <button className="btn" disabled={busy}>
            <Icon path={mdiPlus} /> {t('pk.grp.add')}
          </button>
        </div>
        <div className="full">
          <Msg msg={msg} />
        </div>
      </form>
      {groups.length === 0 ? (
        <p className="card muted">{t('pk.grp.empty')}</p>
      ) : (
        <div className="card table-wrap">
          <table className="table bank-table">
            <thead>
              <tr>
                <th>{t('pk.grp.name')}</th>
                <th>{t('pk.grp.kind')}</th>
                <th>{t('pk.grp.leader')}</th>
                <th>{t('pk.grp.members')}</th>
                <th>{t('th.prod.active')}</th>
                <th className="num">{t('pk.grp.actionsYear')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <Row key={g.id} g={g} n={counts[g.id] ?? 0} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Row({ g, n }: { g: PkGroup; n: number }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: g.name, kind: g.kind as string, leader: g.leader, members: String(g.members), active: g.active });
  const dirty = v.name !== g.name || v.kind !== g.kind || v.leader !== g.leader || Number(v.members) !== g.members || v.active !== g.active;
  return (
    <>
      <tr className={g.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('pk.grp.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('pk.grp.kind')} value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {PK_GROUP_KINDS.map((k) => (
              <option key={k} value={k}>{t('pk.kind.' + k)}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('pk.grp.leader')} value={v.leader} maxLength={120} onChange={(e) => setV({ ...v, leader: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('pk.grp.members')} type="number" min={0} value={v.members} onChange={(e) => setV({ ...v, members: e.target.value })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="num">{n}</td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() =>
              run((sb) => sb.from('pk_groups').update({ name: v.name.trim(), kind: v.kind, leader: v.leader.trim(), members: Math.max(0, Math.round(Number(v.members) || 0)), active: v.active }).eq('id', g.id), t('bs.saved'))
            }
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('pk_groups').delete().eq('id', g.id))}>
            <Icon path={mdiDeleteOutline} />
          </button>
        </td>
      </tr>
      {msg && !msg.ok && (
        <tr>
          <td colSpan={7}>
            <Msg msg={msg} />
          </td>
        </tr>
      )}
    </>
  );
}
