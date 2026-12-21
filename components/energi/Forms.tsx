'use client';

import { useState } from 'react';
import { mdiCheck, mdiCheckCircleOutline } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { MAINT_KINDS, isGas, type EtUnit } from '@/lib/energi';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const int = (s: string) => Math.max(0, Math.round(Number(s) || 0));
const dec = (s: string) => Math.max(0, Math.round((Number(s) || 0) * 100) / 100);

/** Catat produksi satu unit: kWh (atau m³ gas untuk biogas) untuk sekian hari. */
export function ReadingForm({ userId, units }: { userId: string; units: EtUnit[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { unit: units[0]?.id ?? '', date: todayIn(), amount: '', days: '1', note: '' };
  const [v, setV] = useState(empty);
  const u = units.find((x) => x.id === v.unit);
  const gas = isGas(u?.kind ?? '');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = dec(v.amount);
    const ok = await run(
      (sb) => sb.from('et_readings').insert({ owner_id: userId, unit_id: v.unit, date: v.date, amount, days: Math.min(366, Math.max(1, int(v.days))), note: v.note.trim() }),
      t('et.rd.saved', { n: f.num(amount), u: gas ? 'm³' : 'kWh' }),
    );
    if (ok) setV({ ...empty, unit: v.unit, days: v.days });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('et.unit')}
        <select value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })} required>
          {units.map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </select>
      </label>
      <label>
        {t(gas ? 'et.rd.gas' : 'et.rd.kwh')}
        <input type="number" inputMode="decimal" min={0} step="any" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} required />
      </label>
      <label>
        {t('et.rd.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('et.rd.days')}
        <input type="number" inputMode="numeric" min={1} max={366} value={v.days} onChange={(e) => setV({ ...v, days: e.target.value })} required />
      </label>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t(gas ? 'et.rd.notePhGas' : 'et.rd.notePh')} />
      </label>
      <p className="full muted small-print">{t(gas ? 'et.rd.hintGas' : 'et.rd.hint')}</p>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.unit || v.amount === ''}>
          <Icon path={mdiCheck} /> {t('et.rd.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Catat perawatan rutin, perbaikan, atau gangguan (jam mati, biaya, sudah beres atau belum). */
export function MaintForm({ userId, units }: { userId: string; units: EtUnit[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { unit: units[0]?.id ?? '', date: todayIn(), kind: 'rutin' as (typeof MAINT_KINDS)[number], downtime: '', cost: '', resolved: true, note: '' };
  const [v, setV] = useState(empty);
  const fault = v.kind === 'gangguan';
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('et_maint').insert({ owner_id: userId, unit_id: v.unit, date: v.date, kind: v.kind, downtime_h: Math.min(100000, Math.round((Number(v.downtime) || 0) * 10) / 10), cost: int(v.cost), resolved: fault ? v.resolved : true, note: v.note.trim() }),
      t('et.mt.saved'),
    );
    if (ok) setV({ ...empty, unit: v.unit, kind: v.kind, date: v.date });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <div className="full row rv-direction" aria-label={t('et.mt.kind')}>
        {MAINT_KINDS.map((k) => (
          <button key={k} type="button" className={`chip${v.kind === k ? ' on' : ''}`} aria-pressed={v.kind === k} onClick={() => setV({ ...v, kind: k, resolved: k !== 'gangguan' })}>
            {t('et.mt.k.' + k)}
          </button>
        ))}
      </div>
      <label>
        {t('et.unit')}
        <select value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })} required>
          {units.map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </select>
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('et.mt.downtime')}
        <input type="number" inputMode="decimal" min={0} step="0.5" value={v.downtime} onChange={(e) => setV({ ...v, downtime: e.target.value })} />
      </label>
      <label>
        {t('et.mt.cost')}
        <input type="number" inputMode="numeric" min={0} value={v.cost} onChange={(e) => setV({ ...v, cost: e.target.value })} />
      </label>
      {fault && (
        <label className="kt-check full">
          <input type="checkbox" checked={v.resolved} onChange={(e) => setV({ ...v, resolved: e.target.checked })} /> {t('et.mt.resolved')}
        </label>
      )}
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t(fault ? 'et.mt.faultPh' : 'et.mt.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.unit}>
          <Icon path={mdiCheck} /> {t('et.mt.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Tandai gangguan sudah beres. */
export function ResolveFault({ id }: { id: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  return (
    <span className="row">
      <button type="button" className="btn small" disabled={busy} onClick={() => run((sb) => sb.from('et_maint').update({ resolved: true }).eq('id', id), t('bs.saved'))}>
        <Icon path={mdiCheckCircleOutline} /> {t('et.mt.markResolved')}
      </button>
      <Msg msg={msg} />
    </span>
  );
}

/** Hapus satu catatan produksi atau perawatan (dengan konfirmasi). */
export function DeleteEt({ table, id }: { table: 'et_readings' | 'et_maint'; id: string }) {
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
