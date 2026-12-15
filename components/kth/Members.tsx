'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { KT_ROLES, KT_SCHEMES, type KtMember, type KtPlot } from '@/lib/kth';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Anggota kelompok: nama, HP, jabatan, aktif. */
export function KtMembers({ userId, members, stats }: { userId: string; members: KtMember[]; stats: Record<string, string> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', phone: '', role: 'anggota' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t('kt.mem.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run((sb) => sb.from('kt_members').insert({ owner_id: userId, name: v.name.trim(), phone: v.phone.trim(), role: v.role }), t('aw.team.added'))) setV(empty);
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
          {t('kt.mem.role')}
          <select value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>
            {KT_ROLES.map((r) => (
              <option key={r} value={r}>{t('kt.role.' + r)}</option>
            ))}
          </select>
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
                <th>{t('kt.mem.role')}</th>
                <th>{t('th.prod.active')}</th>
                <th>{t('kt.mem.summary')}</th>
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

function MemberRow({ m, summary }: { m: KtMember; summary: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init = { name: m.name, phone: m.phone, role: m.role as string, active: m.active };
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
          <select aria-label={t('kt.mem.role')} value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>
            {KT_ROLES.map((r) => (
              <option key={r} value={r}>{t('kt.role.' + r)}</option>
            ))}
          </select>
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="small-print muted">{summary || '—'}</td>
        <td className="row nowrap">
          <button type="button" className="btn small" disabled={busy || !dirty || !v.name.trim()} onClick={() => run((sb) => sb.from('kt_members').update({ name: v.name.trim(), phone: v.phone.trim(), role: v.role, active: v.active }).eq('id', m.id), t('bs.saved'))}>
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('kt_members').delete().eq('id', m.id))}>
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

/** Lahan garapan / blok: nama, penggarap, luas (ha), skema, lokasi, aktif. */
export function KtPlots({ userId, plots, members }: { userId: string; plots: KtPlot[]; members: KtMember[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', member: '', area: '', scheme: 'hkm', location: '' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t('kt.plot.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(
            (sb) => sb.from('kt_plots').insert({ owner_id: userId, name: v.name.trim(), member_id: v.member || null, area_ha: Number(v.area) || 0, scheme: v.scheme, location: v.location.trim() }),
            t('rv.item.added'),
          );
          if (ok) setV(empty);
        }}
      >
        <label>
          {t('kt.plot.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} placeholder={t('kt.plot.namePh')} required />
        </label>
        <label>
          {t('kt.plot.member')}
          <select value={v.member} onChange={(e) => setV({ ...v, member: e.target.value })}>
            <option value="">{t('kt.plot.shared')}</option>
            {members.filter((m) => m.active).map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
        <label>
          {t('kt.plot.area')}
          <input type="number" inputMode="decimal" min={0} step="any" value={v.area} onChange={(e) => setV({ ...v, area: e.target.value })} />
        </label>
        <label>
          {t('kt.plot.scheme')}
          <select value={v.scheme} onChange={(e) => setV({ ...v, scheme: e.target.value })}>
            {KT_SCHEMES.map((s) => (
              <option key={s} value={s}>{t('kt.sch.' + s)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('og.land.location')}
          <input value={v.location} onChange={(e) => setV({ ...v, location: e.target.value })} maxLength={160} placeholder={t('kt.plot.locationPh')} />
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t('kt.plot.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {plots.length === 0 ? (
        <p className="muted">{t('kt.plot.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table bank-table kt-table">
            <thead>
              <tr>
                <th>{t('kt.plot.name')}</th>
                <th>{t('kt.plot.member')}</th>
                <th>{t('kt.plot.area')}</th>
                <th>{t('kt.plot.scheme')}</th>
                <th>{t('th.prod.active')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {plots.map((p) => (
                <PlotRow key={p.id} p={p} members={members} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PlotRow({ p, members }: { p: KtPlot; members: KtMember[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init = { name: p.name, member: p.member_id ?? '', area: String(Number(p.area_ha) || ''), scheme: p.scheme as string, active: p.active };
  const [v, setV] = useState(init);
  const dirty = (Object.keys(init) as (keyof typeof init)[]).some((k) => v[k] !== init[k]);
  return (
    <>
      <tr className={p.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('kt.plot.name')} value={v.name} maxLength={80} onChange={(e) => setV({ ...v, name: e.target.value })} />
          {p.location && <span className="muted small-print kt-sub">{p.location}</span>}
        </td>
        <td>
          <select aria-label={t('kt.plot.member')} value={v.member} onChange={(e) => setV({ ...v, member: e.target.value })}>
            <option value="">{t('kt.plot.shared')}</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('kt.plot.area')} type="number" min={0} step="any" value={v.area} onChange={(e) => setV({ ...v, area: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('kt.plot.scheme')} value={v.scheme} onChange={(e) => setV({ ...v, scheme: e.target.value })}>
            {KT_SCHEMES.map((s) => (
              <option key={s} value={s}>{t('kt.sch.' + s)}</option>
            ))}
          </select>
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() => run((sb) => sb.from('kt_plots').update({ name: v.name.trim(), member_id: v.member || null, area_ha: Number(v.area) || 0, scheme: v.scheme, active: v.active }).eq('id', p.id), t('bs.saved'))}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('kt_plots').delete().eq('id', p.id))}>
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
