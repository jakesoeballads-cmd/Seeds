'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlaylistPlus, mdiPlus } from '@mdi/js';
import { PACKAGE_TEMPLATE, type EcoPackage } from '@/lib/wisata-hijau';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

type V = { name: string; duration: string; price: string; capacity: string; green_activity: string; active: boolean };
const toRow = (v: V) => ({
  name: v.name.trim(),
  duration: v.duration.trim(),
  price: Math.max(0, Math.round(Number(v.price) || 0)),
  capacity: Math.max(0, Math.round(Number(v.capacity) || 0)),
  green_activity: v.green_activity.trim(),
  active: v.active,
});
const EMPTY: V = { name: '', duration: '', price: '', capacity: '', green_activity: '', active: true };

/** Kelola paket wisata: harga per orang, kuota per hari, dan kegiatan hijaunya. */
export function Packages({ userId, packages }: { userId: string; packages: EcoPackage[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState<V>(EMPTY);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await run((sb) => sb.from('eco_packages').insert({ ...toRow(v), owner_id: userId }), t('wh.pkg.added'))) setV(EMPTY);
  }

  return (
    <div className="stack tight">
      <details className="card" open={packages.length === 0}>
        <summary className="bank-summary">{t('wh.pkg.add')}</summary>
        <form className="grid-form" onSubmit={add}>
          <PackageFields v={v} setV={setV} />
          <div className="full row">
            <button className="btn" disabled={busy}>
              <Icon path={mdiPlus} /> {t('wh.pkg.add')}
            </button>
          </div>
          <div className="full">
            <Msg msg={msg} />
          </div>
        </form>
      </details>

      {packages.length === 0 ? (
        <div className="card empty stack tight">
          <p>{t('wh.pkg.empty')}</p>
          <div>
            <button
              type="button"
              className="btn aksen"
              disabled={busy}
              onClick={() => run((sb) => sb.from('eco_packages').insert(PACKAGE_TEMPLATE.map((x) => ({ ...x, owner_id: userId }))), t('wh.pkg.templateDone'))}
            >
              <Icon path={mdiPlaylistPlus} /> {t('wh.pkg.template')}
            </button>
          </div>
          <p className="muted">{t('wh.pkg.templateHint')}</p>
        </div>
      ) : (
        packages.map((p) => <PackageCard key={p.id} p={p} />)
      )}
    </div>
  );
}

function PackageFields({ v, setV, showActive }: { v: V; setV: (v: V) => void; showActive?: boolean }) {
  const { t } = useI18n();
  return (
    <>
      <label>
        {t('wh.pkg.name')}
        <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} required placeholder={t('wh.pkg.namePh')} />
      </label>
      <label>
        {t('wh.pkg.duration')}
        <input value={v.duration} onChange={(e) => setV({ ...v, duration: e.target.value })} maxLength={40} placeholder={t('wh.pkg.durationPh')} />
      </label>
      <label>
        {t('wh.pkg.price')}
        <input type="number" inputMode="numeric" min={0} max={100000000} value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} required />
      </label>
      <label>
        {t('wh.pkg.capacity')}
        <input type="number" inputMode="numeric" min={0} max={10000} value={v.capacity} onChange={(e) => setV({ ...v, capacity: e.target.value })} placeholder="0" />
        <span className="muted small-print">{t('wh.pkg.capacityHint')}</span>
      </label>
      <label className="full">
        {t('wh.pkg.green')}
        <input value={v.green_activity} onChange={(e) => setV({ ...v, green_activity: e.target.value })} maxLength={200} placeholder={t('wh.pkg.greenPh')} />
      </label>
      {showActive && (
        <label className="check full">
          <input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> {t('wh.pkg.active')}
        </label>
      )}
    </>
  );
}

function PackageCard({ p }: { p: EcoPackage }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init: V = { name: p.name, duration: p.duration, price: String(p.price), capacity: String(p.capacity), green_activity: p.green_activity, active: p.active };
  const [v, setV] = useState<V>(init);
  const dirty = JSON.stringify(toRow(v)) !== JSON.stringify(toRow(init));
  return (
    <form
      className={`card grid-form${p.active ? '' : ' inactive'}`}
      onSubmit={(e) => {
        e.preventDefault();
        run((sb) => sb.from('eco_packages').update(toRow(v)).eq('id', p.id), t('bs.saved'));
      }}
    >
      <PackageFields v={v} setV={setV} showActive />
      <div className="full row">
        <button className="btn small" disabled={busy || !dirty || !v.name.trim()}>
          <Icon path={mdiContentSave} /> {t('bs.save')}
        </button>
        <button type="button" className="btn small ghost" disabled={busy} onClick={() => run((sb) => sb.from('eco_packages').delete().eq('id', p.id))}>
          <Icon path={mdiDeleteOutline} /> {t('bs.delete')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}
