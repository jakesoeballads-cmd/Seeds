'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { mdiCheck } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { REPAIR_CATEGORIES, REPAIR_STATUSES, type Repair, type RepairStatus } from '@/lib/servis-sewa';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Form terima servis baru atau ubah servis yang ada. */
export function RepairForm({ userId, repair }: { userId: string; repair?: Repair }) {
  const { t } = useI18n();
  const router = useRouter();
  const { busy, msg, run } = useBankAction();
  const init = {
    received: repair?.received ?? todayIn(),
    customer: repair?.customer ?? '',
    phone: repair?.phone ?? '',
    item: repair?.item ?? '',
    category: repair?.category ?? 'elektronik',
    problem: repair?.problem ?? '',
    estimate: repair ? String(repair.estimate || '') : '',
    price: repair ? String(repair.price || '') : '',
    warranty_days: repair ? String(repair.warranty_days || '') : '',
    weight_kg: repair ? String(Number(repair.weight_kg) || '') : '',
    note: repair?.note ?? '',
  };
  const [v, setV] = useState(init);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const row = {
      received: v.received,
      customer: v.customer.trim(),
      phone: v.phone.trim(),
      item: v.item.trim(),
      category: v.category,
      problem: v.problem.trim(),
      estimate: Math.round(Number(v.estimate) || 0),
      price: Math.round(Number(v.price) || 0),
      warranty_days: Math.round(Number(v.warranty_days) || 0),
      weight_kg: Math.round((Number(v.weight_kg) || 0) * 100) / 100,
      note: v.note.trim(),
    };
    const ok = await run((sb) => (repair ? sb.from('srv_repairs').update(row).eq('id', repair.id) : sb.from('srv_repairs').insert({ ...row, owner_id: userId })), t('sr.rep.saved'));
    if (ok) {
      if (repair) router.push('/servis-sewa/servis');
      else setV({ ...init, received: v.received });
    }
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('sr.rep.customer')}
        <input value={v.customer} onChange={set('customer')} maxLength={120} required />
      </label>
      <label>
        {t('wh.phone')}
        <input type="tel" value={v.phone} onChange={set('phone')} maxLength={30} />
      </label>
      <label>
        {t('sr.rep.item')}
        <input value={v.item} onChange={set('item')} maxLength={160} placeholder={t('sr.rep.itemPh')} required />
      </label>
      <label>
        {t('rv.cash.category')}
        <select value={v.category} onChange={set('category')}>
          {REPAIR_CATEGORIES.map((c) => (
            <option key={c} value={c}>{t('sr.cat.' + c)}</option>
          ))}
        </select>
      </label>
      <label className="full">
        {t('sr.rep.problem')}
        <textarea rows={2} value={v.problem} onChange={set('problem')} maxLength={500} placeholder={t('sr.rep.problemPh')} />
      </label>
      <label>
        {t('sr.rep.received')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.received} onChange={set('received')} required />
      </label>
      <label>
        {t('sr.rep.estimate')}
        <input type="number" inputMode="numeric" min={0} value={v.estimate} onChange={set('estimate')} />
      </label>
      <label>
        {t('sr.rep.price')}
        <input type="number" inputMode="numeric" min={0} value={v.price} onChange={set('price')} placeholder={t('sr.rep.pricePh')} />
      </label>
      <label>
        {t('sr.rep.warranty')}
        <input type="number" inputMode="numeric" min={0} max={3650} value={v.warranty_days} onChange={set('warranty_days')} />
      </label>
      <label>
        {t('sr.weight')}
        <input type="number" inputMode="decimal" min={0} step={0.1} value={v.weight_kg} onChange={set('weight_kg')} />
      </label>
      <label>
        {t('bs.note')}
        <input value={v.note} onChange={set('note')} maxLength={500} placeholder={t('bs.notePh')} />
      </label>
      <div className="full row">
        <button className="btn aksen" disabled={busy || !v.customer.trim() || !v.item.trim()}>
          <Icon path={mdiCheck} /> {repair ? t('bs.save') : t('sr.rep.submit')}
        </button>
        {repair && (
          <Link className="btn ghost" href="/servis-sewa/servis">
            {t('bs.cancelNo')}
          </Link>
        )}
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

const NEXT: Partial<Record<RepairStatus, RepairStatus>> = { diterima: 'dikerjakan', dikerjakan: 'selesai', selesai: 'diambil' };

/** Tombol langkah berikutnya (dikerjakan → selesai → diambil), lunas, batal, ubah, hapus. */
export function RepairActions({ r }: { r: Repair }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [ask, setAsk] = useState(false);
  const next = NEXT[r.status];
  const today = todayIn();
  const move = (status: RepairStatus) => {
    const patch: Partial<Repair> = { status };
    if (status === 'selesai' && !r.done_date) patch.done_date = today < r.received ? r.received : today;
    if (status === 'diambil') {
      if (!r.done_date) patch.done_date = today < r.received ? r.received : today;
      patch.picked_date = today < r.received ? r.received : today;
    }
    if (status === 'diterima' || status === 'dikerjakan') {
      patch.done_date = null;
      patch.picked_date = null;
    }
    return run((sb) => sb.from('srv_repairs').update(patch).eq('id', r.id), t('sr.status.' + status));
  };
  return (
    <span className="stack tight">
      <span className="row">
        {next && (
          <button type="button" className="btn small" disabled={busy} onClick={() => move(next)}>
            {t('sr.to.' + next)}
          </button>
        )}
        {!r.paid && r.status !== 'batal' && r.price > 0 && (
          <button type="button" className="btn small ghost" disabled={busy} onClick={() => run((sb) => sb.from('srv_repairs').update({ paid: true }).eq('id', r.id), t('sr.paidOk'))}>
            {t('sr.markPaid')}
          </button>
        )}
        <Link className="link-btn" href={`/servis-sewa/servis?ubah=${r.id}`}>
          {t('aw.edit')}
        </Link>
        {r.status !== 'batal' && r.status !== 'diambil' && (
          <button type="button" className="link-btn muted" disabled={busy} onClick={() => move('batal')}>
            {t('sr.to.batal')}
          </button>
        )}
        {(r.status === 'batal' || r.status === 'diambil') && (
          <select aria-label={t('sr.rep.status')} value={r.status} disabled={busy} onChange={(e) => move(e.target.value as RepairStatus)} className="small">
            {REPAIR_STATUSES.map((s) => (
              <option key={s} value={s}>{t('sr.status.' + s)}</option>
            ))}
          </select>
        )}
        {!ask ? (
          <button type="button" className="link-btn muted" onClick={() => setAsk(true)}>
            {t('bs.delete')}
          </button>
        ) : (
          <button type="button" className="btn small secondary" disabled={busy} onClick={() => run((sb) => sb.from('srv_repairs').delete().eq('id', r.id))}>
            {t('wh.bk.deleteYes')}
          </button>
        )}
      </span>
      <Msg msg={msg} />
    </span>
  );
}
