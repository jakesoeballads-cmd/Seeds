'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { SPECIES_KINDS, type PsSpecies } from '@/lib/persemaian';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const int = (s: string) => Math.max(0, Math.round(Number(s) || 0));

/** Daftar jenis bibit: nama, nama latin, golongan, harga per bibit, umur siap tanam. */
export function SpeciesList({ userId, species, stats }: { userId: string; species: PsSpecies[]; stats: Record<string, string> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', latin: '', kind: 'kayu', price: '', days: '90' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t('ps.sp.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          const row = { owner_id: userId, name: v.name.trim(), latin: v.latin.trim(), kind: v.kind, price: int(v.price), days_ready: Math.max(1, int(v.days)) };
          if (await run((sb) => sb.from('ps_species').insert(row), t('rv.item.added'))) setV(empty);
        }}
      >
        <label>
          {t('aw.team.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} placeholder={t('ps.sp.namePh')} required />
        </label>
        <label>
          {t('ps.sp.latin')}
          <input value={v.latin} onChange={(e) => setV({ ...v, latin: e.target.value })} maxLength={120} placeholder="Swietenia macrophylla" />
        </label>
        <label>
          {t('ps.sp.kind')}
          <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {SPECIES_KINDS.map((k) => (
              <option key={k} value={k}>{t('ps.k.' + k)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('ps.sp.price')}
          <input type="number" inputMode="numeric" min={0} value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} placeholder="0" />
        </label>
        <label>
          {t('ps.sp.days')}
          <input type="number" inputMode="numeric" min={1} value={v.days} onChange={(e) => setV({ ...v, days: e.target.value })} required />
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t('ps.sp.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {species.length === 0 ? (
        <p className="muted">{t('ps.sp.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table bank-table kt-table">
            <thead>
              <tr>
                <th>{t('aw.team.name')}</th>
                <th>{t('ps.sp.kind')}</th>
                <th>{t('ps.sp.price')}</th>
                <th>{t('ps.sp.days')}</th>
                <th>{t('th.prod.active')}</th>
                <th>{t('ps.stockNow')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {species.map((s) => (
                <SpeciesRow key={s.id} s={s} summary={stats[s.id] ?? ''} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function SpeciesRow({ s, summary }: { s: PsSpecies; summary: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init = { name: s.name, latin: s.latin, kind: s.kind as string, price: String(s.price), days: String(s.days_ready), active: s.active };
  const [v, setV] = useState(init);
  const dirty = (Object.keys(init) as (keyof typeof init)[]).some((k) => v[k] !== init[k]);
  return (
    <>
      <tr className={s.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('aw.team.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
          <input aria-label={t('ps.sp.latin')} className="kt-sub ps-latin" value={v.latin} maxLength={120} placeholder={t('ps.sp.latin')} onChange={(e) => setV({ ...v, latin: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('ps.sp.kind')} value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {SPECIES_KINDS.map((k) => (
              <option key={k} value={k}>{t('ps.k.' + k)}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('ps.sp.price')} type="number" min={0} value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('ps.sp.days')} type="number" min={1} value={v.days} onChange={(e) => setV({ ...v, days: e.target.value })} />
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
              run(
                (sb) => sb.from('ps_species').update({ name: v.name.trim(), latin: v.latin.trim(), kind: v.kind, price: int(v.price), days_ready: Math.max(1, int(v.days)), active: v.active }).eq('id', s.id),
                t('bs.saved'),
              )
            }
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('ps_species').delete().eq('id', s.id))}>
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
