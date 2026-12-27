'use client';

import { useState } from 'react';
import { mdiCheck, mdiHandCoinOutline } from '@mdi/js';
import { todayIn } from '@/lib/bank-sampah';
import { isIn, MOVE_IN, MOVE_OUT, type LbItem, type LbLoan, type LbMember, type MoveKind } from '@/lib/lumbung';
import { Msg, useBankAction } from '../bank/useBankAction';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

function ItemSelect({ items, value, onChange, stock }: { items: LbItem[]; value: string; onChange: (v: string) => void; stock: Record<string, number> }) {
  const { t, f } = useI18n();
  return (
    <label>
      {t('lb.item.one')}
      <select value={value} onChange={(e) => onChange(e.target.value)} required>
        <option value="">{t('lb.item.pick')}</option>
        {items.map((i) => (
          <option key={i.id} value={i.id}>
            {i.name} · {t('lb.stockN', { n: f.num(stock[i.id] ?? 0), unit: i.unit })}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Catat mutasi masuk (setor, panen, bantuan, beli) atau keluar (distribusi, jual, susut). */
export function MoveForm({ userId, items, members, stock }: { userId: string; items: LbItem[]; members: LbMember[]; stock: Record<string, number> }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { kind: 'setor' as MoveKind, item: items.length === 1 ? items[0].id : '', date: todayIn(), qty: '', member: '', party: '', households: '', amount: '', note: '' };
  const [v, setV] = useState(empty);
  const unit = items.find((i) => i.id === v.item)?.unit ?? '';
  const out = !isIn(v.kind);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('lb_moves').insert({
          owner_id: userId,
          item_id: v.item,
          kind: v.kind,
          date: v.date,
          qty: Math.round((Number(v.qty) || 0) * 100) / 100,
          member_id: v.kind === 'setor' && v.member ? v.member : null,
          party: v.kind === 'setor' || v.kind === 'susut' ? '' : v.party.trim(),
          households: v.kind === 'distribusi' ? Math.round(Number(v.households) || 0) : 0,
          amount: v.kind === 'beli' || v.kind === 'jual' ? Math.round(Number(v.amount) || 0) : 0,
          note: v.note.trim(),
        }),
      t('bs.saved'),
    );
    if (ok) setV({ ...empty, kind: v.kind, item: v.item, date: v.date });
  }
  const chip = (k: MoveKind) => (
    <button key={k} type="button" className={`chip${v.kind === k ? ' on' : ''}${isIn(k) ? ' lb-in' : ' lb-out'}`} aria-pressed={v.kind === k} onClick={() => setV({ ...v, kind: k })}>
      {t('lb.k.' + k)}
    </button>
  );
  return (
    <form className="grid-form" onSubmit={submit}>
      <div className="full stack tight">
        <span className="row rv-direction" aria-label={t('lb.in')}>
          <span className="muted small-print lb-dir">{t('lb.in')}</span>
          {MOVE_IN.map(chip)}
        </span>
        <span className="row rv-direction" aria-label={t('lb.out')}>
          <span className="muted small-print lb-dir">{t('lb.out')}</span>
          {MOVE_OUT.map(chip)}
        </span>
      </div>
      <ItemSelect items={items} value={v.item} onChange={(item) => setV({ ...v, item })} stock={stock} />
      <label>
        {t('th.qty')} {unit && `(${unit})`}
        <input type="number" inputMode="decimal" min={0.01} step="any" max={out && v.item ? Math.max(0, stock[v.item] ?? 0) : undefined} value={v.qty} onChange={(e) => setV({ ...v, qty: e.target.value })} required />
      </label>
      <label>
        {t('bs.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      {v.kind === 'setor' ? (
        <label>
          {t('lb.member')}
          <select value={v.member} onChange={(e) => setV({ ...v, member: e.target.value })}>
            <option value="">—</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
      ) : v.kind !== 'susut' ? (
        <label>
          {t('lb.party.' + v.kind)}
          <input value={v.party} onChange={(e) => setV({ ...v, party: e.target.value })} maxLength={120} placeholder={t('lb.partyPh.' + v.kind)} />
        </label>
      ) : null}
      {v.kind === 'distribusi' && (
        <label>
          {t('lb.households')}
          <input type="number" inputMode="numeric" min={0} value={v.households} onChange={(e) => setV({ ...v, households: e.target.value })} />
        </label>
      )}
      {(v.kind === 'beli' || v.kind === 'jual') && (
        <label>
          {t('lb.amount')}
          <input type="number" inputMode="numeric" min={0} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} />
        </label>
      )}
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('lb.notePh.' + v.kind)} />
      </label>
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.item || !(Number(v.qty) > 0)}>
          <Icon path={mdiCheck} /> {t('lb.move.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Pinjamkan pangan ke anggota: jumlah, jasa (%), jatuh tempo. */
export function LoanForm({ userId, items, members, stock }: { userId: string; items: LbItem[]; members: LbMember[]; stock: Record<string, number> }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const empty = { member: '', item: items.length === 1 ? items[0].id : '', date: todayIn(), qty: '', fee: '10', due: '', note: '' };
  const [v, setV] = useState(empty);
  const unit = items.find((i) => i.id === v.item)?.unit ?? '';
  const qty = Number(v.qty) || 0;
  const owed = Math.round(qty * (1 + (Number(v.fee) || 0) / 100) * 100) / 100;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      (sb) =>
        sb.from('lb_loans').insert({ owner_id: userId, member_id: v.member, item_id: v.item, date: v.date, qty: Math.round(qty * 100) / 100, fee_pct: Number(v.fee) || 0, due: v.due || null, note: v.note.trim() }),
      t('bs.saved'),
    );
    if (ok) setV({ ...empty, item: v.item, date: v.date, fee: v.fee });
  }
  return (
    <form className="grid-form" onSubmit={submit}>
      <label>
        {t('lb.member')}
        <select value={v.member} onChange={(e) => setV({ ...v, member: e.target.value })} required>
          <option value="">{t('lb.member.pick')}</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
      </label>
      <ItemSelect items={items} value={v.item} onChange={(item) => setV({ ...v, item })} stock={stock} />
      <label>
        {t('th.qty')} {unit && `(${unit})`}
        <input type="number" inputMode="decimal" min={0.01} step="any" max={v.item ? Math.max(0, stock[v.item] ?? 0) : undefined} value={v.qty} onChange={(e) => setV({ ...v, qty: e.target.value })} required />
      </label>
      <label>
        {t('lb.loan.fee')}
        <input type="number" inputMode="decimal" min={0} max={100} step="any" value={v.fee} onChange={(e) => setV({ ...v, fee: e.target.value })} />
      </label>
      <label>
        {t('lb.loan.date')}
        <input type="date" min="2000-01-01" max="2100-12-31" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('lb.loan.due')}
        <input type="date" max="2100-12-31" value={v.due} min={v.date} onChange={(e) => setV({ ...v, due: e.target.value })} />
      </label>
      <label className="full">
        {t('bs.note')}
        <input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={300} placeholder={t('lb.loan.notePh')} />
      </label>
      {qty > 0 && <p className="full muted">{t('lb.loan.owed', { n: f.num(owed), unit })}</p>}
      <div className="full">
        <button className="btn aksen" disabled={busy || !v.member || !v.item || !(qty > 0)}>
          <Icon path={mdiHandCoinOutline} /> {t('lb.loan.submit')}
        </button>
      </div>
      <div className="full">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

/** Catat pengembalian satu pinjaman (dalam bentuk pangan). */
export function RepayForm({ userId, loan, left, unit }: { userId: string; loan: LbLoan; left: number; unit: string }) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState({ date: todayIn(), qty: String(left) });
  return (
    <form
      className="row kt-check"
      onSubmit={async (e) => {
        e.preventDefault();
        await run((sb) => sb.from('lb_repays').insert({ owner_id: userId, loan_id: loan.id, date: v.date, qty: Math.round((Number(v.qty) || 0) * 100) / 100 }), t('bs.saved'));
      }}
    >
      <label>
        {t('bs.date')}
        <input type="date" max="2100-12-31" value={v.date} min={loan.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
      </label>
      <label>
        {t('lb.repay.qty', { unit })}
        <input type="number" inputMode="decimal" min={0.01} max={left} step="any" value={v.qty} onChange={(e) => setV({ ...v, qty: e.target.value })} required />
      </label>
      <button className="btn small" disabled={busy || !(Number(v.qty) > 0)}>
        <Icon path={mdiCheck} /> {t('lb.repay.submit')}
      </button>
      <Msg msg={msg} />
    </form>
  );
}

/** Hapus satu catatan (dengan konfirmasi). */
export function DeleteLb({ table, id }: { table: 'lb_moves' | 'lb_loans' | 'lb_repays'; id: string }) {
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
