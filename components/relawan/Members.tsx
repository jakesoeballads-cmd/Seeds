'use client';

import Link from 'next/link';
import { useState } from 'react';
import { mdiCertificateOutline, mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { RV_ROLES, type RvMember } from '@/lib/relawan';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Anggota komunitas: peran, HP, keahlian, tanggal gabung, jam relawan tahun ini, sertifikat. */
export function Members({ userId, members, hours, year }: { userId: string; members: RvMember[]; hours: Record<string, number>; year: number }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', role: 'anggota', phone: '', skills: '', joined: '' };
  const [v, setV] = useState(empty);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) => sb.from('rv_members').insert({ owner_id: userId, name: v.name.trim(), role: v.role, phone: v.phone.trim(), skills: v.skills.trim(), joined: v.joined || null }),
      t('aw.team.added'),
    );
    if (ok) setV(empty);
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
            {RV_ROLES.map((r) => (
              <option key={r} value={r}>{t('rv.role.' + r)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('wh.phone')}
          <input type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} maxLength={30} />
        </label>
        <label>
          {t('rv.mem.joined')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={v.joined} onChange={(e) => setV({ ...v, joined: e.target.value })} />
        </label>
        <label className="full">
          {t('rv.mem.skills')}
          <input value={v.skills} onChange={(e) => setV({ ...v, skills: e.target.value })} maxLength={200} placeholder={t('rv.mem.skillsPh')} />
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
                <th>{t('wh.phone')}</th>
                <th>{t('rv.mem.skills')}</th>
                <th>{t('th.prod.active')}</th>
                <th className="num">{t('rv.mem.hoursYear', { year })}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <Row key={m.id} m={m} h={hours[m.id] ?? 0} year={year} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Row({ m, h, year }: { m: RvMember; h: number; year: number }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: m.name, role: m.role as string, phone: m.phone, skills: m.skills, active: m.active });
  const dirty = v.name !== m.name || v.role !== m.role || v.phone !== m.phone || v.skills !== m.skills || v.active !== m.active;
  return (
    <>
      <tr className={m.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('aw.team.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('aw.team.role')} value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>
            {RV_ROLES.map((r) => (
              <option key={r} value={r}>{t('rv.role.' + r)}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('wh.phone')} type="tel" value={v.phone} maxLength={30} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('rv.mem.skills')} value={v.skills} maxLength={200} onChange={(e) => setV({ ...v, skills: e.target.value })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="num">
          <strong>{f.num(h, { maximumFractionDigits: 1 })}</strong>
          {h > 0 && (
            <>
              <br />
              <Link className="small-print" href={`/relawan/sertifikat/${m.id}?tahun=${year}`}>
                <Icon path={mdiCertificateOutline} /> {t('rv.cert.link')}
              </Link>
            </>
          )}
        </td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() => run((sb) => sb.from('rv_members').update({ ...v, name: v.name.trim(), phone: v.phone.trim(), skills: v.skills.trim() }).eq('id', m.id), t('bs.saved'))}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('rv_members').delete().eq('id', m.id))}>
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
