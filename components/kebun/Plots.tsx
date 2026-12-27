'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { PLOT_KINDS, type KbMember, type KbPlot } from '@/lib/kebun';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Bedeng/kavling: nama, jenis, luas, penggarap, aktif. */
export function Plots({ userId, plots, members, crops }: { userId: string; plots: KbPlot[]; members: KbMember[]; crops: Record<string, string> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', kind: 'bersama', area_m2: '', member: '' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t('kb.plot.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(
            (sb) => sb.from('kb_plots').insert({ owner_id: userId, name: v.name.trim(), kind: v.kind, area_m2: Number(v.area_m2) || 0, member_id: v.member || null }),
            t('rv.item.added'),
          );
          if (ok) setV(empty);
        }}
      >
        <label>
          {t('kb.plot.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} placeholder={t('kb.plot.namePh')} required />
        </label>
        <label>
          {t('kb.plot.kind')}
          <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {PLOT_KINDS.map((k) => (
              <option key={k} value={k}>{t('kb.kind.' + k)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('kb.plot.area')}
          <input type="number" inputMode="decimal" min={0} step={0.1} value={v.area_m2} onChange={(e) => setV({ ...v, area_m2: e.target.value })} />
        </label>
        <label>
          {t('kb.plot.gardener')}
          <select value={v.member} onChange={(e) => setV({ ...v, member: e.target.value })}>
            <option value="">—</option>
            {members.filter((m) => m.active).map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t('kb.plot.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {plots.length === 0 ? (
        <p className="muted">{t('kb.plot.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table bank-table kb-plots">
            <thead>
              <tr>
                <th>{t('kb.plot.name')}</th>
                <th>{t('kb.plot.kind')}</th>
                <th>{t('kb.plot.area')}</th>
                <th>{t('kb.plot.gardener')}</th>
                <th>{t('th.prod.active')}</th>
                <th>{t('kb.plot.now')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {plots.map((p) => (
                <PlotRow key={p.id} p={p} members={members} crop={crops[p.id] ?? ''} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PlotRow({ p, members, crop }: { p: KbPlot; members: KbMember[]; crop: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: p.name, kind: p.kind as string, area_m2: String(Number(p.area_m2) || ''), member: p.member_id ?? '', active: p.active });
  const dirty = v.name !== p.name || v.kind !== p.kind || v.area_m2 !== String(Number(p.area_m2) || '') || v.member !== (p.member_id ?? '') || v.active !== p.active;
  return (
    <>
      <tr className={p.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('kb.plot.name')} value={v.name} maxLength={80} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('kb.plot.kind')} value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {PLOT_KINDS.map((k) => (
              <option key={k} value={k}>{t('kb.kind.' + k)}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('kb.plot.area')} type="number" min={0} step={0.1} value={v.area_m2} onChange={(e) => setV({ ...v, area_m2: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('kb.plot.gardener')} value={v.member} onChange={(e) => setV({ ...v, member: e.target.value })}>
            <option value="">—</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="small-print">{crop || <span className="muted">—</span>}</td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() => run((sb) => sb.from('kb_plots').update({ name: v.name.trim(), kind: v.kind, area_m2: Number(v.area_m2) || 0, member_id: v.member || null, active: v.active }).eq('id', p.id), t('bs.saved'))}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('kb_plots').delete().eq('id', p.id))}>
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

/** Anggota/penggarap kebun. */
export function KbMembers({ userId, members, plotCount }: { userId: string; members: KbMember[]; plotCount: Record<string, number> }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: '', phone: '', joined: '' });
  return (
    <section className="card stack tight">
      <h2>{t('kb.mem.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run((sb) => sb.from('kb_members').insert({ owner_id: userId, name: v.name.trim(), phone: v.phone.trim(), joined: v.joined || null }), t('aw.team.added'))) setV({ name: '', phone: '', joined: '' });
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
          {t('rv.mem.joined')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={v.joined} onChange={(e) => setV({ ...v, joined: e.target.value })} />
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t('aw.team.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {members.length === 0 ? (
        <p className="muted">{t('aw.team.empty')}</p>
      ) : (
        <ul className="history bank-entries">
          {members.map((m) => (
            <MemberRow key={m.id} m={m} plotsLabel={plotCount[m.id] ? t('kb.mem.plots', { n: f.num(plotCount[m.id]) }) : ''} />
          ))}
        </ul>
      )}
    </section>
  );
}

function MemberRow({ m, plotsLabel }: { m: KbMember; plotsLabel: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: m.name, phone: m.phone, active: m.active });
  const dirty = v.name !== m.name || v.phone !== m.phone || v.active !== m.active;
  return (
    <li className={m.active ? '' : 'inactive'}>
      <span className="row">
        <input aria-label={t('aw.team.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        <input aria-label={t('wh.phone')} type="tel" value={v.phone} maxLength={30} onChange={(e) => setV({ ...v, phone: e.target.value })} placeholder={t('wh.phone')} />
        <label className="check">
          <input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> {t('th.prod.active')}
        </label>
        {plotsLabel && <span className="muted small-print">{plotsLabel}</span>}
      </span>
      <span className="row nowrap">
        <button type="button" className="btn small" disabled={busy || !dirty || !v.name.trim()} onClick={() => run((sb) => sb.from('kb_members').update({ name: v.name.trim(), phone: v.phone.trim(), active: v.active }).eq('id', m.id), t('bs.saved'))}>
          <Icon path={mdiContentSave} /> {t('bs.save')}
        </button>
        <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('kb_members').delete().eq('id', m.id))}>
          <Icon path={mdiDeleteOutline} />
        </button>
        <Msg msg={msg} />
      </span>
    </li>
  );
}
