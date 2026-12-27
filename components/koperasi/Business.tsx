'use client';

import { useState } from 'react';
import { mdiCheck, mdiContentSave, mdiPlus } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import type { KopUnit } from '@/lib/koperasi';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Catat pendapatan atau biaya unit usaha. */
export function LedgerForm({ userId, units }: { userId: string; units: KopUnit[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ direction: 'pendapatan' as 'pendapatan' | 'biaya', unit: units[0]?.id ?? '', amount: '', date: todayIn(), note: '' });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Math.round(Number(v.amount) || 0);
    const ok = await run(
      (sb) => sb.from('kop_ledger').insert({ owner_id: userId, unit_id: v.unit || null, date: v.date, direction: v.direction, amount, note: v.note.trim() }),
      t('rv.cash.saved', { amount: f.rp(amount) }),
    );
    if (ok) setV({ ...v, amount: '', note: '' });
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <div className="full row rv-direction" aria-label={t('rv.cash.direction')}>
        {(['pendapatan', 'biaya'] as const).map((d) => (
          <button key={d} type="button" className={`chip${v.direction === d ? ' on' : ''}`} aria-pressed={v.direction === d} onClick={() => setV({ ...v, direction: d })}>
            {t('ko.dir.' + d)}
          </button>
        ))}
      </div>
      <label>
        {t('ko.unit.one')}
        <select value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })}>
          <option value="">{t('ko.unit.general')}</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
      </label>
      <label>
        {t('th.csv.amount')}
        <input type="number" inputMode="numeric" min={1} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} required />
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t(v.direction === 'pendapatan' ? 'ko.led.incomePh' : 'ko.led.costPh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !(Number(v.amount) > 0)}>
          <Icon path={mdiCheck} /> {t('rv.cash.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Daftar unit usaha (toko desa, air bersih, wisata, dll.): tambah, ganti nama, aktif/nonaktif. */
export function Units({ userId, units }: { userId: string; units: KopUnit[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [name, setName] = useState('');
  return (
    <section className="card stack tight">
      <h2>{t('ko.unit.title')}</h2>
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run((sb) => sb.from('kop_units').insert({ owner_id: userId, name: name.trim() }), t('rv.item.added'))) setName('');
        }}
      >
        <input aria-label={t('ko.unit.name')} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder={t('ko.unit.namePh')} required />
        <button className="btn small" disabled={busy || !name.trim()}>
          <Icon path={mdiPlus} /> {t('ko.unit.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {units.length === 0 ? (
        <p className="muted">{t('ko.unit.empty')}</p>
      ) : (
        <ul className="history bank-entries">
          {units.map((u) => (
            <UnitRow key={u.id} u={u} />
          ))}
        </ul>
      )}
    </section>
  );
}

function UnitRow({ u }: { u: KopUnit }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: u.name, active: u.active });
  const dirty = v.name !== u.name || v.active !== u.active;
  return (
    <li>
      <span className="row">
        <input aria-label={t('ko.unit.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        <label className="check">
          <input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> {t('th.prod.active')}
        </label>
      </span>
      <span className="row nowrap">
        <button type="button" className="btn small" disabled={busy || !dirty || !v.name.trim()} onClick={() => run((sb) => sb.from('kop_units').update({ name: v.name.trim(), active: v.active }).eq('id', u.id), t('bs.saved'))}>
          <Icon path={mdiContentSave} /> {t('bs.save')}
        </button>
        <Msg msg={msg} />
      </span>
    </li>
  );
}
