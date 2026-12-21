'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { UNIT_KINDS, isGas, type EtUnit } from '@/lib/energi';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const int = (s: string) => Math.max(0, Math.round(Number(s) || 0));
const dec = (s: string) => Math.max(0, Math.round((Number(s) || 0) * 100) / 100);

/** Daftar unit pembangkit: nama, jenis, kapasitas, tanggal pasang, lokasi, rumah terlayani. */
export function UnitList({ userId, units, stats }: { userId: string; units: EtUnit[]; stats: Record<string, string> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', kind: 'surya', capacity: '', installed: '', place: '', households: '' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t('et.unit.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          const row = { owner_id: userId, name: v.name.trim(), kind: v.kind, capacity: dec(v.capacity), installed: v.installed || null, place: v.place.trim(), households: int(v.households) };
          if (await run((sb) => sb.from('et_units').insert(row), t('rv.item.added'))) setV(empty);
        }}
      >
        <label>
          {t('aw.team.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} placeholder={t('et.unit.namePh')} required />
        </label>
        <label>
          {t('et.unit.kind')}
          <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {UNIT_KINDS.map((k) => (
              <option key={k} value={k}>{t('et.k.' + k)}</option>
            ))}
          </select>
        </label>
        <label>
          {t(isGas(v.kind) ? 'et.unit.capGas' : 'et.unit.capKw')}
          <input type="number" inputMode="decimal" min={0} step="any" value={v.capacity} onChange={(e) => setV({ ...v, capacity: e.target.value })} />
        </label>
        <label>
          {t('et.unit.households')}
          <input type="number" inputMode="numeric" min={0} value={v.households} onChange={(e) => setV({ ...v, households: e.target.value })} />
        </label>
        <label>
          {t('et.unit.installed')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={v.installed} onChange={(e) => setV({ ...v, installed: e.target.value })} />
        </label>
        <label>
          {t('et.unit.place')}
          <input value={v.place} onChange={(e) => setV({ ...v, place: e.target.value })} maxLength={160} placeholder={t('et.unit.placePh')} />
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t('et.unit.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {units.length === 0 ? (
        <p className="muted">{t('et.unit.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table bank-table kt-table">
            <thead>
              <tr>
                <th>{t('aw.team.name')}</th>
                <th>{t('et.unit.kind')}</th>
                <th>{t('et.unit.cap')}</th>
                <th>{t('et.unit.households')}</th>
                <th>{t('th.prod.active')}</th>
                <th>{t('fb.summary')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {units.map((u) => (
                <UnitRow key={u.id} u={u} summary={stats[u.id] ?? ''} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function UnitRow({ u, summary }: { u: EtUnit; summary: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init = { name: u.name, kind: u.kind as string, capacity: String(u.capacity), households: String(u.households), place: u.place, active: u.active };
  const [v, setV] = useState(init);
  const dirty = (Object.keys(init) as (keyof typeof init)[]).some((k) => v[k] !== init[k]);
  return (
    <>
      <tr className={u.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('aw.team.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
          <input aria-label={t('et.unit.place')} className="kt-sub sg-sub" value={v.place} maxLength={160} placeholder={t('et.unit.place')} onChange={(e) => setV({ ...v, place: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('et.unit.kind')} value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {UNIT_KINDS.map((k) => (
              <option key={k} value={k}>{t('et.k.' + k)}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('et.unit.cap')} type="number" min={0} step="any" value={v.capacity} onChange={(e) => setV({ ...v, capacity: e.target.value })} />
          <span className="kt-sub muted small-print">{isGas(v.kind) ? 'm³' : 'kW'}</span>
        </td>
        <td>
          <input aria-label={t('et.unit.households')} type="number" min={0} value={v.households} onChange={(e) => setV({ ...v, households: e.target.value })} />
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
            onClick={() =>
              run((sb) => sb.from('et_units').update({ name: v.name.trim(), kind: v.kind, capacity: dec(v.capacity), households: int(v.households), place: v.place.trim(), active: v.active }).eq('id', u.id), t('bs.saved'))
            }
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('et_units').delete().eq('id', u.id))}>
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
