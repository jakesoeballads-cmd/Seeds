'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { CERT_SCHEMES, certStatus, conversionMonths, LAND_STATUSES, type OgCert, type OgLand } from '@/lib/tani-organik';
import { todayIn } from '@/lib/bank-sampah';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Lahan: nama, luas, status (konversi/organik/non-organik), mulai konversi, aktif. */
export function Lands({ userId, lands }: { userId: string; lands: OgLand[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', area_m2: '', status: 'konversi', start: '', location: '' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t('og.land.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(
            (sb) => sb.from('og_lands').insert({ owner_id: userId, name: v.name.trim(), area_m2: Number(v.area_m2) || 0, status: v.status, conversion_start: v.start || null, location: v.location.trim() }),
            t('rv.item.added'),
          );
          if (ok) setV(empty);
        }}
      >
        <label>
          {t('og.land.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} placeholder={t('og.land.namePh')} required />
        </label>
        <label>
          {t('kb.plot.area')}
          <input type="number" inputMode="decimal" min={0} step="any" value={v.area_m2} onChange={(e) => setV({ ...v, area_m2: e.target.value })} />
        </label>
        <label>
          {t('og.land.status')}
          <select value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}>
            {LAND_STATUSES.map((k) => (
              <option key={k} value={k}>{t('og.ls.' + k)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('og.land.start')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} />
        </label>
        <label>
          {t('og.land.location')}
          <input value={v.location} onChange={(e) => setV({ ...v, location: e.target.value })} maxLength={160} placeholder={t('og.land.locationPh')} />
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t('og.land.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {lands.length === 0 ? (
        <p className="muted">{t('og.land.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table bank-table og-lands">
            <thead>
              <tr>
                <th>{t('og.land.name')}</th>
                <th>{t('kb.plot.area')}</th>
                <th>{t('og.land.status')}</th>
                <th>{t('og.land.start')}</th>
                <th>{t('th.prod.active')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {lands.map((l) => (
                <LandRow key={l.id} l={l} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small-print">{t('og.land.hint')}</p>
    </section>
  );
}

function LandRow({ l }: { l: OgLand }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init = { name: l.name, area_m2: String(Number(l.area_m2) || ''), status: l.status as string, start: l.conversion_start ?? '', active: l.active };
  const [v, setV] = useState(init);
  const dirty = (Object.keys(init) as (keyof typeof init)[]).some((k) => v[k] !== init[k]);
  const months = v.status === 'konversi' ? conversionMonths(v.start || null, todayIn()) : 0;
  return (
    <>
      <tr className={l.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('og.land.name')} value={v.name} maxLength={80} onChange={(e) => setV({ ...v, name: e.target.value })} />
          {l.location && <span className="muted small-print">{l.location}</span>}
        </td>
        <td>
          <input aria-label={t('kb.plot.area')} type="number" min={0} step="any" value={v.area_m2} onChange={(e) => setV({ ...v, area_m2: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('og.land.status')} value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}>
            {LAND_STATUSES.map((k) => (
              <option key={k} value={k}>{t('og.ls.' + k)}</option>
            ))}
          </select>
        </td>
        <td>
          <input aria-label={t('og.land.start')} type="date" min="2000-01-01" max="2100-12-31" value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} />
          {months > 0 && <span className="muted small-print">{t('og.land.months', { n: months })}</span>}
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() => run((sb) => sb.from('og_lands').update({ name: v.name.trim(), area_m2: Number(v.area_m2) || 0, status: v.status, conversion_start: v.start || null, active: v.active }).eq('id', l.id), t('bs.saved'))}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('og_lands').delete().eq('id', l.id))}>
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

/** Sertifikat organik (PAMOR/PGS, LSO, internasional) dengan tanggal berlaku. */
export function Certs({ userId, certs }: { userId: string; certs: OgCert[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { scheme: 'pamor', body: '', number: '', issued: '', expires: '', scope: '' };
  const [v, setV] = useState(empty);
  const today = todayIn();
  return (
    <section className="card stack tight">
      <h2>{t('og.cert.title')}</h2>
      <form
        className="grid-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(
            (sb) => sb.from('og_certs').insert({ owner_id: userId, scheme: v.scheme, body: v.body.trim(), number: v.number.trim(), issued: v.issued || null, expires: v.expires || null, scope: v.scope.trim() }),
            t('rv.item.added'),
          );
          if (ok) setV(empty);
        }}
      >
        <label>
          {t('og.cert.scheme')}
          <select value={v.scheme} onChange={(e) => setV({ ...v, scheme: e.target.value })}>
            {CERT_SCHEMES.map((k) => (
              <option key={k} value={k}>{t('og.cs.' + k)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('og.cert.body')}
          <input value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} maxLength={120} placeholder={t('og.cert.bodyPh')} />
        </label>
        <label>
          {t('og.cert.number')}
          <input value={v.number} onChange={(e) => setV({ ...v, number: e.target.value })} maxLength={80} />
        </label>
        <label>
          {t('og.cert.scope')}
          <input value={v.scope} onChange={(e) => setV({ ...v, scope: e.target.value })} maxLength={300} placeholder={t('og.cert.scopePh')} />
        </label>
        <label>
          {t('og.cert.issued')}
          <input type="date" min="2000-01-01" max="2100-12-31" value={v.issued} onChange={(e) => setV({ ...v, issued: e.target.value })} />
        </label>
        <label>
          {t('og.cert.expires')}
          <input type="date" max="2100-12-31" value={v.expires} min={v.issued || undefined} onChange={(e) => setV({ ...v, expires: e.target.value })} />
        </label>
        <div className="full">
          <button className="btn" disabled={busy}>
            <Icon path={mdiPlus} /> {t('og.cert.add')}
          </button>
        </div>
        <div className="full">
          <Msg msg={msg} />
        </div>
      </form>
      {certs.length === 0 ? (
        <p className="muted">{t('og.cert.empty')}</p>
      ) : (
        <ul className="history bank-entries">
          {certs.map((c) => {
            const st = certStatus(c, today);
            return (
              <li key={c.id}>
                <span className="stack tight">
                  <span>
                    <strong>{t('og.cs.' + c.scheme)}</strong>
                    {c.body && <span className="muted"> · {c.body}</span>}
                    {c.number && <span className="muted"> · {c.number}</span>}
                  </span>
                  {c.scope && <span className="muted small-print">{c.scope}</span>}
                  <DeleteOg table="og_certs" id={c.id} />
                </span>
                <span className="bank-amount">
                  <span className={`eco-badge og-cert-${st.state}`}>{t('og.cst.' + st.state, { n: Math.abs(st.days) })}</span>
                  {c.expires && <span className="muted small-print">{t('og.cert.until', { date: f.date(c.expires) })}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Hapus satu catatan (dengan konfirmasi). */
export function DeleteOg({ table, id }: { table: 'og_certs' | 'og_inputs' | 'og_lots' | 'og_sales'; id: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [ask, setAsk] = useState(false);
  if (!ask)
    return (
      <button type="button" className="link-btn muted" onClick={() => setAsk(true)}>
        {t('bs.delete')}
      </button>
    );
  return (
    <span className="row">
      <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.from(table).delete().eq('id', id))}>
        {t('wh.bk.deleteYes')}
      </button>
      <button type="button" className="btn small ghost" onClick={() => setAsk(false)}>
        {t('bs.cancelNo')}
      </button>
      <Msg msg={msg} />
    </span>
  );
}
