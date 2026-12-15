'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { DONOR_KINDS, RECIPIENT_KINDS, type FbDonor, type FbRecipient } from '@/lib/food-bank';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

type Row = { id: string; name: string; kind: string; phone: string; address: string; active: boolean; people?: number };

/** Daftar mitra (donatur atau penerima) dengan form tambah dan baris yang bisa diubah. */
function PartnerList({ table, userId, rows, kinds, stats }: { table: 'fb_donors' | 'fb_recipients'; userId: string; rows: Row[]; kinds: readonly string[]; stats: Record<string, string> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const isRec = table === 'fb_recipients';
  const p = isRec ? 'fb.rec' : 'fb.don';
  const empty = { name: '', kind: kinds[0], phone: '', address: '', people: '' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t(p + '.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          const row: Record<string, unknown> = { owner_id: userId, name: v.name.trim(), kind: v.kind, phone: v.phone.trim(), address: v.address.trim() };
          if (isRec) row.people = Math.round(Number(v.people) || 0);
          if (await run((sb) => sb.from(table).insert(row), t('rv.item.added'))) setV(empty);
        }}
      >
        <label>
          {t('aw.team.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} placeholder={t(p + '.namePh')} required />
        </label>
        <label>
          {t('fb.kind')}
          <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {kinds.map((k) => (
              <option key={k} value={k}>{t(p + '.k.' + k)}</option>
            ))}
          </select>
        </label>
        {isRec && (
          <label>
            {t('fb.rec.people')}
            <input type="number" inputMode="numeric" min={0} value={v.people} onChange={(e) => setV({ ...v, people: e.target.value })} />
          </label>
        )}
        <label>
          {t('wh.phone')}
          <input type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} maxLength={30} />
        </label>
        <label>
          {t('lb.mem.address')}
          <input value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} maxLength={160} />
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t(p + '.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {rows.length === 0 ? (
        <p className="muted">{t(p + '.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table bank-table kt-table">
            <thead>
              <tr>
                <th>{t('aw.team.name')}</th>
                <th>{t('fb.kind')}</th>
                {isRec && <th>{t('fb.rec.people')}</th>}
                <th>{t('wh.phone')}</th>
                <th>{t('th.prod.active')}</th>
                <th>{t('fb.summary')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <PartnerRow key={r.id} table={table} r={r} kinds={kinds} prefix={p} summary={stats[r.id] ?? ''} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PartnerRow({ table, r, kinds, prefix, summary }: { table: 'fb_donors' | 'fb_recipients'; r: Row; kinds: readonly string[]; prefix: string; summary: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const isRec = table === 'fb_recipients';
  const init = { name: r.name, kind: r.kind, phone: r.phone, people: String(r.people ?? ''), active: r.active };
  const [v, setV] = useState(init);
  const dirty = (Object.keys(init) as (keyof typeof init)[]).some((k) => v[k] !== init[k]);
  const cols = isRec ? 7 : 6;
  return (
    <>
      <tr className={r.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('aw.team.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
          {r.address && <span className="muted small-print kt-sub">{r.address}</span>}
        </td>
        <td>
          <select aria-label={t('fb.kind')} value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {kinds.map((k) => (
              <option key={k} value={k}>{t(prefix + '.k.' + k)}</option>
            ))}
          </select>
        </td>
        {isRec && (
          <td>
            <input aria-label={t('fb.rec.people')} type="number" min={0} value={v.people} onChange={(e) => setV({ ...v, people: e.target.value })} />
          </td>
        )}
        <td>
          <input aria-label={t('wh.phone')} type="tel" value={v.phone} maxLength={30} onChange={(e) => setV({ ...v, phone: e.target.value })} />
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
            onClick={() => {
              const row: Record<string, unknown> = { name: v.name.trim(), kind: v.kind, phone: v.phone.trim(), active: v.active };
              if (isRec) row.people = Math.round(Number(v.people) || 0);
              return run((sb) => sb.from(table).update(row).eq('id', r.id), t('bs.saved'));
            }}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from(table).delete().eq('id', r.id))}>
            <Icon path={mdiDeleteOutline} />
          </button>
        </td>
      </tr>
      {msg && !msg.ok && (
        <tr>
          <td colSpan={cols}>
            <Msg msg={msg} />
          </td>
        </tr>
      )}
    </>
  );
}

export const Donors = ({ userId, donors, stats }: { userId: string; donors: FbDonor[]; stats: Record<string, string> }) => (
  <PartnerList table="fb_donors" userId={userId} rows={donors} kinds={DONOR_KINDS} stats={stats} />
);

export const Recipients = ({ userId, recipients, stats }: { userId: string; recipients: FbRecipient[]; stats: Record<string, string> }) => (
  <PartnerList table="fb_recipients" userId={userId} rows={recipients} kinds={RECIPIENT_KINDS} stats={stats} />
);
