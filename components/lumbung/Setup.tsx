'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlaylistPlus, mdiPlus } from '@mdi/js';
import { ITEM_TEMPLATE, LB_UNITS, type LbItem, type LbMember } from '@/lib/lumbung';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Jenis pangan: nama, satuan, cadangan minimal, aktif. Stok ditampilkan dari buku. */
export function LbItems({ userId, items, stock }: { userId: string; items: LbItem[]; stock: Record<string, number> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', unit: 'kg', min: '' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t('lb.item.title')}</h2>
      {items.length === 0 && (
        <div className="stack tight">
          <div>
            <button type="button" className="btn aksen" disabled={busy} onClick={() => run((sb) => sb.from('lb_items').insert(ITEM_TEMPLATE.map((x) => ({ ...x, owner_id: userId }))), t('th.prod.templateDone'))}>
              <Icon path={mdiPlaylistPlus} /> {t('lb.item.template')}
            </button>
          </div>
          <p className="muted">{t('lb.item.templateHint')}</p>
        </div>
      )}
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run((sb) => sb.from('lb_items').insert({ owner_id: userId, name: v.name.trim(), unit: v.unit, min_stock: Number(v.min) || 0 }), t('rv.item.added'))) setV(empty);
        }}
      >
        <label>
          {t('lb.item.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} placeholder={t('lb.item.namePh')} required />
        </label>
        <label>
          {t('kb.unit')}
          <select value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })}>
            {LB_UNITS.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </label>
        <label>
          {t('lb.item.min')}
          <input type="number" inputMode="decimal" min={0} step="any" value={v.min} onChange={(e) => setV({ ...v, min: e.target.value })} />
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t('lb.item.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {items.length > 0 && (
        <div className="table-wrap">
          <table className="table bank-table kt-table">
            <thead>
              <tr>
                <th>{t('lb.item.name')}</th>
                <th>{t('kb.unit')}</th>
                <th>{t('lb.item.min')}</th>
                <th>{t('th.prod.active')}</th>
                <th className="num">{t('lb.stock')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <ItemRow key={i.id} i={i} stock={stock[i.id] ?? 0} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ItemRow({ i, stock }: { i: LbItem; stock: number }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init = { name: i.name, unit: i.unit as string, min: String(Number(i.min_stock) || ''), active: i.active };
  const [v, setV] = useState(init);
  const dirty = (Object.keys(init) as (keyof typeof init)[]).some((k) => v[k] !== init[k]);
  const low = i.active && Number(i.min_stock) > 0 && stock < Number(i.min_stock);
  return (
    <>
      <tr className={i.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('lb.item.name')} value={v.name} maxLength={80} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('kb.unit')} value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })}>
            {LB_UNITS.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('lb.item.min')} type="number" min={0} step="any" value={v.min} onChange={(e) => setV({ ...v, min: e.target.value })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className={`num nowrap${low ? ' minus' : ''}`}>
          <strong>
            {f.num(stock)} {i.unit}
          </strong>
        </td>
        <td className="row nowrap">
          <button type="button" className="btn small" disabled={busy || !dirty || !v.name.trim()} onClick={() => run((sb) => sb.from('lb_items').update({ name: v.name.trim(), unit: v.unit, min_stock: Number(v.min) || 0, active: v.active }).eq('id', i.id), t('bs.saved'))}>
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('lb_items').delete().eq('id', i.id))}>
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

/** Anggota lumbung: nama, HP, alamat (RT/dusun), aktif. */
export function LbMembers({ userId, members, stats }: { userId: string; members: LbMember[]; stats: Record<string, string> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', phone: '', address: '' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t('lb.mem.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run((sb) => sb.from('lb_members').insert({ owner_id: userId, name: v.name.trim(), phone: v.phone.trim(), address: v.address.trim() }), t('aw.team.added'))) setV(empty);
        }}
      >
        <label>
          {t('aw.team.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} required />
        </label>
        <label>
          {t('wh.phone')}
          <input type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} maxLength={30} />
        </label>
        <label>
          {t('lb.mem.address')}
          <input value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} maxLength={120} placeholder={t('lb.mem.addressPh')} />
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t('aw.team.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {members.length === 0 ? (
        <p className="muted">{t('aw.team.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table bank-table kt-table">
            <thead>
              <tr>
                <th>{t('aw.team.name')}</th>
                <th>{t('wh.phone')}</th>
                <th>{t('lb.mem.address')}</th>
                <th>{t('th.prod.active')}</th>
                <th>{t('lb.mem.summary')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <MemberRow key={m.id} m={m} summary={stats[m.id] ?? ''} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function MemberRow({ m, summary }: { m: LbMember; summary: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init = { name: m.name, phone: m.phone, address: m.address, active: m.active };
  const [v, setV] = useState(init);
  const dirty = (Object.keys(init) as (keyof typeof init)[]).some((k) => v[k] !== init[k]);
  return (
    <>
      <tr className={m.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('aw.team.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('wh.phone')} type="tel" value={v.phone} maxLength={30} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('lb.mem.address')} value={v.address} maxLength={120} onChange={(e) => setV({ ...v, address: e.target.value })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="small-print muted">{summary || '—'}</td>
        <td className="row nowrap">
          <button type="button" className="btn small" disabled={busy || !dirty || !v.name.trim()} onClick={() => run((sb) => sb.from('lb_members').update({ name: v.name.trim(), phone: v.phone.trim(), address: v.address.trim(), active: v.active }).eq('id', m.id), t('bs.saved'))}>
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('lb_members').delete().eq('id', m.id))}>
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
