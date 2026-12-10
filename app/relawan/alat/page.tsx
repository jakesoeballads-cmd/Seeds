import { DeleteRv } from '@/components/relawan/CashForm';
import { Items, LoanForm, ReturnButton } from '@/components/relawan/Items';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { itemStatus } from '@/lib/relawan';
import { getRvItems, getRvLoans, getRvMembers } from '@/lib/relawan-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Inventaris alat, form peminjaman, pinjaman berjalan, dan yang kembali 30 hari terakhir. */
export default async function ItemsPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  let data;
  try {
    const [items, loans, members] = await Promise.all([getRvItems(supabase, user.id), getRvLoans(supabase, user.id, addDays(today, -30)), getRvMembers(supabase, user.id)]);
    data = { items, loans, members };
  } catch {
    return null;
  }
  const st = itemStatus(data.items, data.loans, today);
  const itemName = new Map(data.items.map((i) => [i.id, i.name]));
  const open = data.loans.filter((l) => !l.returned_date);
  const back = data.loans.filter((l) => l.returned_date);
  const overdue = new Set(st.overdue.map((l) => l.id));
  const Loan = ({ l }: { l: (typeof data.loans)[number] }) => (
    <li>
      <span className="stack tight">
        <span>
          <strong>{itemName.get(l.item_id) ?? '—'}</strong> × {l.quantity} · {l.borrower}
        </span>
        <span className={overdue.has(l.id) ? 'minus small-print' : 'muted small-print'}>
          {t('rv.loan.since', { date: f.date(l.out_date) })}
          {l.due_date && ` · ${t('rv.loan.dueOn', { date: f.date(l.due_date) })}`}
          {l.returned_date && ` · ${t('rv.loan.returnedOn', { date: f.date(l.returned_date) })}`}
          {overdue.has(l.id) && ` · ${t('rv.loan.late')}`}
          {l.note && ` · ${l.note}`}
        </span>
        <DeleteRv table="rv_loans" id={l.id} />
      </span>
      <span className="bank-amount">
        <ReturnButton loan={l} />
      </span>
    </li>
  );
  return (
    <>
      <section className="card stack tight">
        <h2>{t('rv.loan.new')}</h2>
        {data.items.length === 0 ? <p className="muted">{t('rv.item.empty')}</p> : <LoanForm userId={user.id} items={data.items} available={st.available} names={data.members.filter((m) => m.active).map((m) => m.name)} />}
        <h3>{t('rv.loan.open', { n: open.length })}</h3>
        {open.length === 0 ? (
          <p className="muted">{t('rv.loan.none')}</p>
        ) : (
          <ul className="history bank-entries">
            {open.map((l) => (
              <Loan key={l.id} l={l} />
            ))}
          </ul>
        )}
        {back.length > 0 && (
          <details>
            <summary className="bank-summary">{t('rv.loan.back', { n: back.length })}</summary>
            <ul className="history bank-entries">
              {back.map((l) => (
                <Loan key={l.id} l={l} />
              ))}
            </ul>
          </details>
        )}
      </section>
      <Items userId={user.id} items={data.items} available={st.available} />
    </>
  );
}
