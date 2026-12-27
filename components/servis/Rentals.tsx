'use client';

import { useState } from 'react';
import { mdiCheck, mdiContentSave, mdiKeyboardReturn, mdiPlus } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { rentDays, rentPrice, type Rental, type RentItem } from '@/lib/servis-sewa';
import { addDays } from '@/lib/wisata-hijau';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

/** Catat sewa baru; harga terhitung dari tarif harian × hari × jumlah dan bisa diubah. */
export function RentalForm({ userId, items, available }: { userId: string; items: RentItem[]; available: Record<string, number> }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const today = todayIn();
  const empty = { item: '', quantity: '1', start: today, due: addDays(today, 1), customer: '', phone: '', total: '', deposit: '', paid: false, note: '' };
  const [v, setV] = useState(empty);
  const item = items.find((i) => i.id === v.item);
  const qty = Math.max(1, Math.round(Number(v.quantity) || 1));
  const auto = item && v.due >= v.start ? rentPrice(item, qty, v.start, v.due) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('srv_rentals').insert({
          owner_id: userId,
          item_id: v.item,
          customer: v.customer.trim(),
          phone: v.phone.trim(),
          quantity: qty,
          start_date: v.start,
          due_date: v.due,
          total: v.total === '' ? auto : Math.round(Number(v.total) || 0),
          deposit: v.deposit === '' ? (item?.deposit ?? 0) * qty : Math.round(Number(v.deposit) || 0),
          paid: v.paid,
          note: v.note.trim(),
        }),
      t('sr.rent.saved'),
    );
    if (ok) setV(empty);
  }

  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('sr.rent.item')}
        <select value={v.item} onChange={(e) => setV({ ...v, item: e.target.value })} required>
          <option value="">—</option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name} ({t('rv.loan.avail', { n: available[i.id] ?? 0 })})
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('th.qty')}
        <input type="number" inputMode="numeric" min={1} value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} required />
      </label>
      <label>
        {t('sr.rent.start')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.start} onChange={(e) => setV({ ...v, start: e.target.value, due: v.due < e.target.value ? e.target.value : v.due })} required />
      </label>
      <label>
        {t('sr.rent.due')}
        <input type="date" max="2100-12-31" value={v.due} min={v.start} onChange={(e) => setV({ ...v, due: e.target.value })} required />
      </label>
      <label>
        {t('sr.rep.customer')}
        <input value={v.customer} onChange={(e) => setV({ ...v, customer: e.target.value })} maxLength={120} required />
      </label>
      <label>
        {t('wh.phone')}
        <input type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} maxLength={30} />
      </label>
      <label>
        {t('sr.rent.total')}
        <input type="number" inputMode="numeric" min={0} value={v.total} placeholder={auto ? String(auto) : ''} onChange={(e) => setV({ ...v, total: e.target.value })} />
      </label>
      <label>
        {t('sr.rent.deposit')}
        <input type="number" inputMode="numeric" min={0} value={v.deposit} placeholder={item?.deposit ? String(item.deposit * qty) : ''} onChange={(e) => setV({ ...v, deposit: e.target.value })} />
      </label>
      {item && v.due >= v.start && (
        <p className="full muted small-print">
          {t('sr.rent.calc', { days: rentDays(v.start, v.due), rate: f.rp(item.daily_rate), qty, total: f.rp(auto) })}
        </p>
      )}
      <label className="check full">
        <input type="checkbox" checked={v.paid} onChange={(e) => setV({ ...v, paid: e.target.checked })} /> {t('sr.paid')}
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.item || !v.customer.trim()}>
          <Icon path={mdiCheck} /> {t('sr.rent.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Tandai sewa sudah kembali hari ini (dan jaminan dikembalikan), lunas, atau batalkan pengembalian. */
export function RentalActions({ r }: { r: Rental }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const today = todayIn();
  return (
    <span className="stack tight">
      <span className="row">
        {!r.returned_date ? (
          <button
            type="button"
            className="btn small"
            disabled={busy || r.start_date > today}
            onClick={() => run((sb) => sb.from('srv_rentals').update({ returned_date: today, deposit_back: r.deposit > 0 ? true : r.deposit_back }).eq('id', r.id), t('rv.loan.returnedOk'))}
          >
            <Icon path={mdiKeyboardReturn} /> {t('rv.loan.return')}
          </button>
        ) : (
          <button type="button" className="link-btn muted" disabled={busy} onClick={() => run((sb) => sb.from('srv_rentals').update({ returned_date: null, deposit_back: false }).eq('id', r.id), t('rv.loan.returnedOk'))}>
            {t('rv.loan.unreturn')}
          </button>
        )}
        {!r.paid && r.total > 0 && (
          <button type="button" className="btn small ghost" disabled={busy} onClick={() => run((sb) => sb.from('srv_rentals').update({ paid: true }).eq('id', r.id), t('sr.paidOk'))}>
            {t('sr.markPaid')}
          </button>
        )}
      </span>
      <Msg msg={msg} />
    </span>
  );
}

/** Daftar barang sewaan: tambah, ubah jumlah, tarif harian, jaminan, aktif. */
export function RentItems({ userId, items, available }: { userId: string; items: RentItem[]; available: Record<string, number> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { name: '', quantity: '1', daily_rate: '', deposit: '' };
  const [v, setV] = useState(empty);
  return (
    <section className="card stack tight">
      <h2>{t('sr.items.title')}</h2>
      <form
        className="bank-add"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(
            (sb) => sb.from('srv_rent_items').insert({ owner_id: userId, name: v.name.trim(), quantity: Math.round(Number(v.quantity) || 0), daily_rate: Math.round(Number(v.daily_rate) || 0), deposit: Math.round(Number(v.deposit) || 0) }),
            t('rv.item.added'),
          );
          if (ok) setV(empty);
        }}
      >
        <label>
          {t('rv.item.name')}
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} placeholder={t('sr.items.namePh')} required />
        </label>
        <label>
          {t('th.qty')}
          <input type="number" inputMode="numeric" min={0} value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} required />
        </label>
        <label>
          {t('sr.items.rate')}
          <input type="number" inputMode="numeric" min={0} value={v.daily_rate} onChange={(e) => setV({ ...v, daily_rate: e.target.value })} />
        </label>
        <label>
          {t('sr.rent.deposit')}
          <input type="number" inputMode="numeric" min={0} value={v.deposit} onChange={(e) => setV({ ...v, deposit: e.target.value })} />
        </label>
        <button className="btn" disabled={busy || !v.name.trim()}>
          <Icon path={mdiPlus} /> {t('rv.item.add')}
        </button>
      </form>
      <Msg msg={msg} />
      {items.length === 0 ? (
        <p className="muted">{t('rv.item.empty')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table bank-table srv-items">
            <thead>
              <tr>
                <th>{t('rv.item.name')}</th>
                <th>{t('th.qty')}</th>
                <th>{t('sr.items.rate')}</th>
                <th>{t('sr.rent.deposit')}</th>
                <th>{t('th.prod.active')}</th>
                <th className="num">{t('rv.item.available')}</th>
                <th aria-label={t('bs.actions')} />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <ItemRow key={i.id} i={i} avail={available[i.id] ?? 0} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ItemRow({ i, avail }: { i: RentItem; avail: number }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ name: i.name, quantity: String(i.quantity), daily_rate: String(i.daily_rate), deposit: String(i.deposit), active: i.active });
  const dirty = v.name !== i.name || v.quantity !== String(i.quantity) || v.daily_rate !== String(i.daily_rate) || v.deposit !== String(i.deposit) || v.active !== i.active;
  return (
    <>
      <tr className={i.active ? '' : 'inactive'}>
        <td>
          <input aria-label={t('rv.item.name')} value={v.name} maxLength={120} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('th.qty')} type="number" min={0} value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('sr.items.rate')} type="number" min={0} value={v.daily_rate} onChange={(e) => setV({ ...v, daily_rate: e.target.value })} />
        </td>
        <td>
          <input aria-label={t('sr.rent.deposit')} type="number" min={0} value={v.deposit} onChange={(e) => setV({ ...v, deposit: e.target.value })} />
        </td>
        <td>
          <input type="checkbox" aria-label={t('th.prod.active')} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        </td>
        <td className="num">
          <strong>{avail}</strong>
        </td>
        <td>
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() =>
              run(
                (sb) => sb.from('srv_rent_items').update({ name: v.name.trim(), quantity: Math.round(Number(v.quantity) || 0), daily_rate: Math.round(Number(v.daily_rate) || 0), deposit: Math.round(Number(v.deposit) || 0), active: v.active }).eq('id', i.id),
                t('bs.saved'),
              )
            }
          >
            <Icon path={mdiContentSave} /> {t('bs.save')}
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
