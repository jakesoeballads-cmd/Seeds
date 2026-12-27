'use client';

import Link from 'next/link';
import { useState } from 'react';
import { mdiBookAccountOutline, mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import type { KopMember } from '@/lib/koperasi';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

type Stat = { saving: number; loan: number; wajibDue: number };

/** Daftar anggota koperasi: nomor, nama, HP, alamat, saldo simpanan, sisa pinjaman, tunggakan wajib, tautan buku anggota. */
export function Members({ userId, members, stats }: { userId: string; members: KopMember[]; stats: Record<string, Stat> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { number: '', name: '', phone: '', address: '', joined: '' };
  const [v, setV] = useState(empty);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) => sb.from('kop_members').insert({ owner_id: userId, number: v.number.trim(), name: v.name.trim(), phone: v.phone.trim(), address: v.address.trim(), joined: v.joined || null }),
      t('aw.team.added'),
    );
    if (ok) setV(empty);
  }

  return (
    <div className="stack tight">
      <form className="card grid-form" onSubmit={add}>
        <label>
          {t('ko.mem.number')}
          <input value={v.number} onChange={(e) => setV({ ...v, number: e.target.value })} maxLength={30} placeholder="001" />
        </label>
        <label>
          {t('aw.team.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} required />
        </label>
        <label>
          {t('wh.phone')}
          <input type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} maxLength={30} />
        </label>
        <label>
          {t('ko.mem.joined')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={v.joined} onChange={(e) => setV({ ...v, joined: e.target.value })} />
        </label>
        <label className="full">
          {t('ko.mem.address')}
          <input value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} maxLength={200} />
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
          <table className="table bank-table kop-members">
            <thead>
              <tr>
                <th>{t('ko.mem.numberShort')}</th>
                <th>{t('aw.team.name')}</th>
                <th>{t('wh.phone')}</th>
                <th>{t('th.prod.active')}</th>
                <th className="num">{t('ko.mem.saving')}</th>
                <th className="num">{t('ko.mem.loan')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <Row key={m.id} m={m} s={stats[m.id] ?? { saving: 0, loan: 0, wajibDue: 0 }} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Row({ m, s }: { m: KopMember; s: Stat }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ number: m.number, name: m.name, phone: m.phone, active: m.active });
  const dirty = v.number !== m.number || v.name !== m.name || v.phone !== m.phone || v.active !== m.active;
  return (
    <>
      <tr className={m.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('ko.mem.number')} value={v.number} maxLength={30} onChange={(e) => setV({ ...v, number: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('aw.team.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('wh.phone')} type="tel" value={v.phone} maxLength={30} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="num">
          {f.rp(s.saving)}
          {s.wajibDue > 0 && (
            <>
              <br />
              <span className="minus small-print">{t('ko.mem.wajibDue', { amount: f.rp(s.wajibDue) })}</span>
            </>
          )}
        </td>
        <td className="num">{s.loan ? f.rp(s.loan) : '—'}</td>
        <td className="row nowrap">
          <Link className="btn small ghost" href={`/koperasi/anggota/${m.id}`}>
            <Icon path={mdiBookAccountOutline} /> {t('ko.mem.book')}
          </Link>
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() => run((sb) => sb.from('kop_members').update({ ...v, number: v.number.trim(), name: v.name.trim(), phone: v.phone.trim() }).eq('id', m.id), t('bs.saved'))}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('kop_members').delete().eq('id', m.id))}>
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
