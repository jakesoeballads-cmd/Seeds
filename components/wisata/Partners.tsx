'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { PARTNER_ROLES, type EcoPartner } from '@/lib/wisata-hijau';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Kelola mitra warga lokal: pemandu, homestay, kuliner, kerajinan, transportasi. */
export function Partners({ userId, partners, totals }: { userId: string; partners: EcoPartner[]; totals: Record<string, number> }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [name, setName] = useState('');
  const [role, setRole] = useState<string>('pemandu');
  const [phone, setPhone] = useState('');

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run((sb) => sb.from('eco_partners').insert({ owner_id: userId, name: name.trim(), role, phone: phone.trim() }), t('wh.ptn.added'));
    if (ok) {
      setName('');
      setPhone('');
    }
  }

  return (
    <div className="stack tight">
      <form className="card bank-add" onSubmit={add}>
        <label>
          {t('wh.ptn.name')}
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required placeholder={t('wh.ptn.namePh')} />
        </label>
        <label>
          {t('wh.ptn.role')}
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {PARTNER_ROLES.map((r) => (
              <option key={r} value={r}>{t('wh.role.' + r)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('wh.phone')}
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
        </label>
        <button className="btn" disabled={busy}>
          <Icon path={mdiPlus} /> {t('wh.ptn.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {partners.length === 0 ? (
        <p className="card muted">{t('wh.ptn.empty')}</p>
      ) : (
        <div className="card table-wrap">
          <table className="table bank-table">
            <thead>
              <tr>
                <th>{t('wh.ptn.name')}</th>
                <th>{t('wh.ptn.role')}</th>
                <th>{t('wh.phone')}</th>
                <th>{t('wh.pkg.active')}</th>
                <th className="num">{t('wh.ptn.year')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {partners.map((p) => (
                <PartnerRow key={p.id} p={p} total={totals[p.id] ?? 0} rp={f.rp} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function PartnerRow({ p, total, rp }: { p: EcoPartner; total: number; rp: (n: number) => string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: p.name, role: p.role as string, phone: p.phone, active: p.active });
  const dirty = v.name !== p.name || v.role !== p.role || v.phone !== p.phone || v.active !== p.active;
  return (
    <>
      <tr className={p.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('wh.ptn.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('wh.ptn.role')} value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>
            {PARTNER_ROLES.map((r) => (
              <option key={r} value={r}>{t('wh.role.' + r)}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('wh.phone')} type="tel" value={v.phone} maxLength={30} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('wh.pkg.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="num">{rp(total)}</td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() => run((sb) => sb.from('eco_partners').update({ name: v.name.trim(), role: v.role, phone: v.phone.trim(), active: v.active }).eq('id', p.id), t('bs.saved'))}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('eco_partners').delete().eq('id', p.id))}>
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
