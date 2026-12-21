'use client';

import { useState } from 'react';
import { mdiContentSave, mdiDeleteOutline, mdiPlus, mdiSwapHorizontal, mdiUndoVariant } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { RV_CONDITIONS, type RvItem, type RvLoan } from '@/lib/relawan';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Inventaris alat: jumlah, kondisi, tersedia. */
export function Items({ userId, items, available }: { userId: string; items: RvItem[]; available: Record<string, number> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: '', quantity: '1', condition: 'baik' });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run((sb) => sb.from('rv_items').insert({ owner_id: userId, name: v.name.trim(), quantity: Math.max(0, Math.round(Number(v.quantity) || 0)), condition: v.condition }), t('rv.item.added'));
    if (ok) setV({ name: '', quantity: '1', condition: 'baik' });
  }

  return (
    <section className="card stack tight">
      <h2>{t('rv.item.title')}</h2>
      <form className="bank-add" onSubmit={add}>
        <label>
          {t('rv.item.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} required placeholder={t('rv.item.namePh')} />
        </label>
        <label>
          {t('th.qty')}
          <input type="number" inputMode="numeric" min={0} value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} required />
        </label>
        <label>
          {t('rv.item.condition')}
          <select value={v.condition} onChange={(e) => setV({ ...v, condition: e.target.value })}>
            {RV_CONDITIONS.map((c) => (
              <option key={c} value={c}>{t('rv.cond.' + c)}</option>
            ))}
          </select>
        </label>
        <button className="btn" disabled={busy}>
          <Icon path={mdiPlus} /> {t('rv.item.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {items.length === 0 ? (
        <p className="muted">{t('rv.item.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table bank-table">
            <thead>
              <tr>
                <th>{t('rv.item.name')}</th>
                <th>{t('th.qty')}</th>
                <th>{t('rv.item.condition')}</th>
                <th className="num">{t('rv.item.available')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <ItemRow key={i.id} i={i} avail={available[i.id] ?? i.quantity} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ItemRow({ i, avail }: { i: RvItem; avail: number }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: i.name, quantity: String(i.quantity), condition: i.condition as string });
  const dirty = v.name !== i.name || Number(v.quantity) !== i.quantity || v.condition !== i.condition;
  return (
    <>
      <tr>
        <td>
          <input aria-label={t('rv.item.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('th.qty')} type="number" min={0} value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} />
        </td>
        <td>
          <select aria-label={t('rv.item.condition')} value={v.condition} onChange={(e) => setV({ ...v, condition: e.target.value })}>
            {RV_CONDITIONS.map((c) => (
              <option key={c} value={c}>{t('rv.cond.' + c)}</option>
            ))}
          </select>
        </td>
        <td className={`num ${avail === 0 ? 'minus' : ''}`}>
          <strong>{avail}</strong>
        </td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() => run((sb) => sb.from('rv_items').update({ name: v.name.trim(), quantity: Math.max(0, Math.round(Number(v.quantity) || 0)), condition: v.condition }).eq('id', i.id), t('bs.saved'))}
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
          </button>
          <button type="button" className="btn small ghost" title={t('bs.delete')} aria-label={t('bs.delete')} disabled={busy} onClick={() => run((sb) => sb.from('rv_items').delete().eq('id', i.id))}>
            <Icon path={mdiDeleteOutline} />
          </button>
        </td>
      </tr>
      {msg && !msg.ok && (
        <tr>
          <td colSpan={5}>
            <Msg msg={msg} />
          </td>
        </tr>
      )}
    </>
  );
}

/** Catat peminjaman alat. Peminjam bisa anggota (daftar saran) atau orang lain. */
export function LoanForm({ userId, items, available, names }: { userId: string; items: RvItem[]; available: Record<string, number>; names: string[] }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ item: '', borrower: '', quantity: '1', out_date: todayIn(), due_date: '', note: '' });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('rv_loans').insert({
          owner_id: userId,
          item_id: v.item,
          borrower: v.borrower.trim(),
          quantity: Math.max(1, Math.round(Number(v.quantity) || 1)),
          out_date: v.out_date,
          due_date: v.due_date || null,
          note: v.note.trim(),
        }),
      t('rv.loan.saved'),
    );
    if (ok) setV({ ...v, item: '', borrower: '', quantity: '1', due_date: '', note: '' });
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('rv.item.name')}
        <select value={v.item} onChange={(e) => setV({ ...v, item: e.target.value })} required>
          <option value="">{t('rv.loan.pick')}</option>
          {items.map((i) => (
            <option key={i.id} value={i.id} disabled={(available[i.id] ?? 0) === 0}>
              {i.name} ({t('rv.loan.avail', { n: available[i.id] ?? 0 })})
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('rv.loan.borrower')}
        <input value={v.borrower} onChange={(e) => setV({ ...v, borrower: e.target.value })} maxLength={120} required list="rv-names" />
        <datalist id="rv-names">
          {names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </label>
      <label>
        {t('th.qty')}
        <input type="number" inputMode="numeric" min={1} max={available[v.item] || undefined} value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} required />
      </label>
      <label>
        {t('rv.loan.out')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.out_date} onChange={(e) => setV({ ...v, out_date: e.target.value })} required />
      </label>
      <label>
        {t('rv.loan.due')}
        <input type="date" max="2100-12-31" value={v.due_date} min={v.out_date} onChange={(e) => setV({ ...v, due_date: e.target.value })} />
      </label>
      <label>
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('bs.notePh')} />
      </label>
      <div className="full">
        <button className="btn" disabled={busy || !v.item}>
          <Icon path={mdiSwapHorizontal} /> {t('rv.loan.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Tandai alat sudah kembali, atau batalkan tanda kembali. */
export function ReturnButton({ loan }: { loan: RvLoan }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  return (
    <span className="stack tight">
      {loan.returned_date ? (
        <button type="button" className="link-btn muted" disabled={busy} onClick={() => run((sb) => sb.from('rv_loans').update({ returned_date: null }).eq('id', loan.id))}>
          <Icon path={mdiUndoVariant} /> {t('rv.loan.unreturn')}
        </button>
      ) : (
        <button type="button" className="btn small" disabled={busy} onClick={() => run((sb) => sb.from('rv_loans').update({ returned_date: todayIn() }).eq('id', loan.id), t('rv.loan.returnedOk'))}>
          {t('rv.loan.return')}
        </button>
      )}
      <Msg msg={msg && !msg.ok ? msg : null} />
    </span>
  );
}
