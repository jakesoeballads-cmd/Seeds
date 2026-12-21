'use client';

import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { FATES, FB_CATEGORIES, type FbDonor, type FbRecipient } from '@/lib/food-bank';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

function CategoryChips({ value, onChange, stock }: { value: string; onChange: (v: string) => void; stock?: Record<string, number> }) {
  const { t, f } = useI18n();
  return (
    <div className="full row rv-direction" aria-label={t('fb.category')}>
      {FB_CATEGORIES.map((c) => (
        <button key={c} type="button" className={`chip${value === c ? ' on' : ''}`} aria-pressed={value === c} onClick={() => onChange(c)} disabled={stock ? !((stock[c] ?? 0) > 0) : false}>
          {t('fb.cat.' + c)}
          {stock && (stock[c] ?? 0) > 0 && <span className="muted small-print"> {f.num(stock[c])} kg</span>}
        </button>
      ))}
    </div>
  );
}

/** Catat pangan masuk: dari donatur mana, kategori, berat, batas aman konsumsi. */
export function InForm({ userId, donors }: { userId: string; donors: FbDonor[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { donor: '', category: 'siap_saji', kg: '', date: todayIn(), best: '', note: '' };
  const [v, setV] = useState(empty);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const kg = Math.round((Number(v.kg) || 0) * 100) / 100;
    const ok = await run(
      (sb) => sb.from('fb_in').insert({ owner_id: userId, donor_id: v.donor || null, category: v.category, kg, date: v.date, best_before: v.best || null, note: v.note.trim() }),
      t('fb.in.saved', { kg: f.num(kg) }),
    );
    if (ok) setV({ ...empty, date: v.date, donor: v.donor });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('fb.in.donor')}
        <select value={v.donor} onChange={(e) => setV({ ...v, donor: e.target.value })}>
          <option value="">{t('fb.in.noDonor')}</option>
          {donors.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </label>
      <label>
        {t('kb.harv.kg')}
        <input type="number" inputMode="decimal" min={0.01} step="any" value={v.kg} onChange={(e) => setV({ ...v, kg: e.target.value })} required />
      </label>
      <CategoryChips value={v.category} onChange={(category) => setV({ ...v, category })} />
      <label>
        {t('fb.in.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('fb.in.best')}
        <input type="date" max="2100-12-31" value={v.best} min={v.date} onChange={(e) => setV({ ...v, best: e.target.value })} />
      </label>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('fb.in.notePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !(Number(v.kg) > 0)}>
          <Icon path={mdiCheck} /> {t('fb.in.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Catat pangan keluar: disalurkan ke penerima (kg, porsi, jiwa) atau tidak layak (kompos, pakan ternak, dibuang). */
export function OutForm({ userId, recipients, stock }: { userId: string; recipients: FbRecipient[]; stock: Record<string, number> }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const first = FB_CATEGORIES.find((c) => (stock[c] ?? 0) > 0) ?? 'siap_saji';
  const empty = { fate: 'salur' as (typeof FATES)[number], recipient: '', category: first as string, kg: '', portions: '', people: '', date: todayIn(), note: '' };
  const [v, setV] = useState(empty);
  const salur = v.fate === 'salur';
  const max = stock[v.category] ?? 0;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const kg = Math.round((Number(v.kg) || 0) * 100) / 100;
    const ok = await run(
      (sb) =>
        sb.from('fb_out').insert({
          owner_id: userId,
          fate: v.fate,
          recipient_id: salur && v.recipient ? v.recipient : null,
          category: v.category,
          kg,
          portions: salur ? Math.round(Number(v.portions) || 0) : 0,
          people: salur ? Math.round(Number(v.people) || 0) : 0,
          date: v.date,
          note: v.note.trim(),
        }),
      t('fb.out.saved', { kg: f.num(kg) }),
    );
    if (ok) setV({ ...empty, fate: v.fate, date: v.date, category: v.category });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <div className="full row rv-direction" aria-label={t('fb.out.fate')}>
        {FATES.map((x) => (
          <button key={x} type="button" className={`chip${v.fate === x ? ' on' : ''}`} aria-pressed={v.fate === x} onClick={() => setV({ ...v, fate: x })}>
            {t('fb.fate.' + x)}
          </button>
        ))}
      </div>
      <CategoryChips value={v.category} onChange={(category) => setV({ ...v, category })} stock={stock} />
      {salur && (
        <label>
          {t('fb.out.recipient')}
          <select
            value={v.recipient}
            onChange={(e) => {
              const r = recipients.find((x) => x.id === e.target.value);
              setV({ ...v, recipient: e.target.value, people: r && !v.people ? String(r.people || '') : v.people });
            }}
          >
            <option value="">{t('fb.out.noRecipient')}</option>
            {recipients.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        {t('kb.harv.kg')}
        <input type="number" inputMode="decimal" min={0.01} max={max || undefined} step="any" value={v.kg} onChange={(e) => setV({ ...v, kg: e.target.value })} required />
      </label>
      {salur && (
        <>
          <label>
            {t('fb.out.portions')}
            <input type="number" inputMode="numeric" min={0} value={v.portions} onChange={(e) => setV({ ...v, portions: e.target.value })} />
          </label>
          <label>
            {t('fb.out.people')}
            <input type="number" inputMode="numeric" min={0} value={v.people} onChange={(e) => setV({ ...v, people: e.target.value })} />
          </label>
        </>
      )}
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label className={salur ? '' : 'full'}>
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t(salur ? 'fb.out.notePh' : 'fb.out.wastePh')} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !(Number(v.kg) > 0) || Number(v.kg) > max}>
          <Icon path={mdiCheck} /> {t(salur ? 'fb.out.submit' : 'fb.out.submitWaste')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Hapus satu catatan (dengan konfirmasi). */
export function DeleteFb({ table, id }: { table: 'fb_in' | 'fb_out'; id: string }) {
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
