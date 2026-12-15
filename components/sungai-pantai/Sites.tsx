'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { SITE_KINDS, type SgSite } from '@/lib/sungai-pantai';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const int = (s: string) => Math.max(0, Math.round(Number(s) || 0));

/** Daftar lokasi yang diampu: nama, jenis, wilayah, panjang ruas. */
export function SiteList({ userId, sites, stats }: { userId: string; sites: SgSite[]; stats: Record<string, string> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', kind: 'sungai', area: '', length: '' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t('sg.site.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          const row = { owner_id: userId, name: v.name.trim(), kind: v.kind, area: v.area.trim(), length_m: int(v.length) };
          if (await run((sb) => sb.from('sg_sites').insert(row), t('rv.item.added'))) setV(empty);
        }}
      >
        <label>
          {t('aw.team.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} placeholder={t('sg.site.namePh')} required />
        </label>
        <label>
          {t('sg.site.kind')}
          <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {SITE_KINDS.map((k) => (
              <option key={k} value={k}>{t('sg.k.' + k)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('sg.site.area')}
          <input value={v.area} onChange={(e) => setV({ ...v, area: e.target.value })} maxLength={160} placeholder={t('sg.site.areaPh')} />
        </label>
        <label>
          {t('sg.site.length')}
          <input type="number" inputMode="numeric" min={0} value={v.length} onChange={(e) => setV({ ...v, length: e.target.value })} />
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t('sg.site.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {sites.length === 0 ? (
        <p className="muted">{t('sg.site.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table bank-table kt-table">
            <thead>
              <tr>
                <th>{t('aw.team.name')}</th>
                <th>{t('sg.site.kind')}</th>
                <th>{t('sg.site.length')}</th>
                <th>{t('th.prod.active')}</th>
                <th>{t('fb.summary')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {sites.map((s) => (
                <SiteRow key={s.id} s={s} summary={stats[s.id] ?? ''} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function SiteRow({ s, summary }: { s: SgSite; summary: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init = { name: s.name, kind: s.kind as string, area: s.area, length: String(s.length_m), active: s.active };
  const [v, setV] = useState(init);
  const dirty = (Object.keys(init) as (keyof typeof init)[]).some((k) => v[k] !== init[k]);
  return (
    <>
      <tr className={s.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('aw.team.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
          <input aria-label={t('sg.site.area')} className="kt-sub sg-sub" value={v.area} maxLength={160} placeholder={t('sg.site.area')} onChange={(e) => setV({ ...v, area: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('sg.site.kind')} value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {SITE_KINDS.map((k) => (
              <option key={k} value={k}>{t('sg.k.' + k)}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('sg.site.length')} type="number" min={0} value={v.length} onChange={(e) => setV({ ...v, length: e.target.value })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="small-print muted">{summary || '—'}</td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() => run((sb) => sb.from('sg_sites').update({ name: v.name.trim(), kind: v.kind, area: v.area.trim(), length_m: int(v.length), active: v.active }).eq('id', s.id), t('bs.saved'))}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('sg_sites').delete().eq('id', s.id))}>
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
