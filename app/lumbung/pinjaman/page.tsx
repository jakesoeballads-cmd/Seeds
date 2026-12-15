import { DeleteLb, LoanForm, RepayForm } from '@/components/lumbung/Forms';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { loanStatus, stockByItem } from '@/lib/lumbung';
import { getLbItems, getLbLedger, getLbMembers } from '@/lib/lumbung-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Pinjaman pangan: form pinjam, pinjaman berjalan dengan form kembali, dan yang sudah lunas. */
export default async function LoansPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [items, members, ledger] = await Promise.all([getLbItems(supabase, user.id), getLbMembers(supabase, user.id), getLbLedger(supabase, user.id)]);
    data = { items, members, ...ledger };
  } catch {
    return null;
  }
  const today = todayIn();
  const stock = stockByItem(data.moves, data.loans, data.repays);
  const item = new Map(data.items.map((i) => [i.id, i]));
  const memberName = new Map(data.members.map((x) => [x.id, x.name]));
  const all = data.loans.map((l) => ({ l, s: loanStatus(l, data.repays, today) }));
  const open = all.filter((x) => x.s.state !== 'lunas').sort((a, b) => (a.s.state === b.s.state ? ((a.l.due ?? '9') < (b.l.due ?? '9') ? -1 : 1) : a.s.state === 'terlambat' ? -1 : 1));
  const done = all.filter((x) => x.s.state === 'lunas').slice(0, 15);
  const repaysOf = (id: string) => data.repays.filter((r) => r.loan_id === id).sort((a, b) => (a.date < b.date ? -1 : 1));
  return (
    <>
      <section className="card stack tight">
        <h2>{t('lb.loan.new')}</h2>
        <LoanForm userId={user.id} items={data.items.filter((i) => i.active)} members={data.members.filter((x) => x.active)} stock={stock} />
        <p className="muted small-print">{t('lb.loan.hint')}</p>
      </section>
      <section className="card stack tight">
        <h2>{t('lb.loan.open', { n: open.length })}</h2>
        {open.length === 0 ? (
          <p className="muted">{t('lb.loan.noneOpen')}</p>
        ) : (
          <ul className="history bank-entries">
            {open.map(({ l, s }) => {
              const i = item.get(l.item_id);
              return (
                <li key={l.id} className="kt-planting">
                  <span className="stack tight">
                    <span>
                      <strong>{memberName.get(l.member_id)}</strong> · {f.num(Number(l.qty))} {i?.unit} {i?.name}
                      <span className="muted">
                        {' '}
                        · {f.date(l.date)}
                        {Number(l.fee_pct) > 0 && ` · ${t('lb.loan.feeN', { n: f.num(Number(l.fee_pct)) })}`}
                      </span>
                      {l.note && <span className="muted"> · {l.note}</span>}
                    </span>
                    {repaysOf(l.id).length > 0 && (
                      <span className="small-print muted">
                        {t('lb.repay.list')} {repaysOf(l.id).map((r) => `${f.date(r.date)} ${f.num(Number(r.qty))}`).join(', ')}
                      </span>
                    )}
                    <RepayForm userId={user.id} loan={l} left={s.left} unit={i?.unit ?? ''} />
                    <DeleteLb table="lb_loans" id={l.id} />
                  </span>
                  <span className="bank-amount">
                    <strong>
                      {t('lb.loan.left', { n: f.num(s.left), unit: i?.unit ?? '' })}
                    </strong>
                    <span className={`eco-badge lb-st-${s.state}`}>{l.due ? t('lb.st.' + s.state, { date: f.date(l.due) }) : t('lb.st.noDue')}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {done.length > 0 && (
        <section className="card stack tight">
          <h2>{t('lb.loan.done')}</h2>
          <ul className="history bank-entries">
            {done.map(({ l, s }) => {
              const i = item.get(l.item_id);
              return (
                <li key={l.id}>
                  <span>
                    <strong>{memberName.get(l.member_id)}</strong> · {f.num(Number(l.qty))} {i?.unit} {i?.name}
                    <span className="muted"> · {f.date(l.date)}</span>
                  </span>
                  <span className="bank-amount">
                    <span className="plus small-print">{t('lb.loan.returned', { n: f.num(s.paid), unit: i?.unit ?? '' })}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
