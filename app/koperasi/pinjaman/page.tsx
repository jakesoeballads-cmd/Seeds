import Link from 'next/link';
import { LoanForm, RepayForm } from '@/components/koperasi/Loans';
import { DeleteKop } from '@/components/koperasi/SavingForm';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { loanStatus } from '@/lib/koperasi';
import { getKopLoans, getKopMembers, getKopRepayments, getKopSettings } from '@/lib/koperasi-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Pinjaman anggota: form pinjaman baru, pinjaman berjalan dengan angsuran, dan pinjaman lunas. */
export default async function KopLoansPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  let data;
  try {
    const [loans, repayments, members, settings] = await Promise.all([getKopLoans(supabase, user.id), getKopRepayments(supabase, user.id), getKopMembers(supabase, user.id), getKopSettings(supabase, user.id)]);
    data = { loans, repayments, members, settings };
  } catch {
    return null;
  }
  const names = new Map(data.members.map((x) => [x.id, x.name]));
  const all = data.loans.map((l) => ({ l, s: loanStatus(l, data.repayments, today), pays: data.repayments.filter((r) => r.loan_id === l.id) }));
  const open = all.filter((x) => !x.s.done);
  const done = all.filter((x) => x.s.done);
  const Item = ({ x, active }: { x: (typeof all)[number]; active: boolean }) => (
    <li className="kop-loan">
      <div className="list-header">
        <span>
          <Link href={`/koperasi/anggota/${x.l.member_id}`}>
            <strong>{names.get(x.l.member_id) ?? '—'}</strong>
          </Link>{' '}
          · {f.rp(x.l.principal)} · {f.date(x.l.date)} · {t('ko.loan.terms', { rate: f.num(Number(x.l.rate)), months: x.l.months })}
          {x.l.purpose && <span className="muted"> · {x.l.purpose}</span>}
        </span>
        <strong className={x.s.arrears ? 'minus' : ''}>{active ? t('ko.loan.left', { amount: f.rp(x.s.left) }) : t('ko.loan.done')}</strong>
      </div>
      <div className="kop-bar" aria-hidden>
        <span style={{ width: `${Math.min(100, Math.round((x.s.paid / x.s.due) * 100))}%` }} />
      </div>
      <span className="muted small-print">
        {t('ko.loan.paidOf', { paid: f.rp(x.s.paid), due: f.rp(x.s.due) })} · {t('ko.loan.monthly', { amount: f.rp(x.s.monthly) })}
        {active && x.s.next && ` · ${t('ko.loan.next', { date: f.date(x.s.next) })}`}
        {x.s.arrears > 0 && <span className="minus"> · {t('ko.loan.arrears', { amount: f.rp(x.s.arrears) })}</span>}
      </span>
      {active && <RepayForm userId={user.id} loanId={x.l.id} suggested={Math.min(x.s.monthly, x.s.left)} />}
      {x.pays.length > 0 && (
        <details>
          <summary className="small-print">{t('ko.loan.history', { n: x.pays.length })}</summary>
          <ul className="history bank-entries">
            {x.pays.map((p) => (
              <li key={p.id}>
                <span className="stack tight">
                  <span>{f.date(p.date)}</span>
                  <DeleteKop table="kop_repayments" id={p.id} />
                </span>
                <span className="bank-amount">{f.rp(p.amount)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <DeleteKop table="kop_loans" id={x.l.id} />
    </li>
  );
  return (
    <>
      <details className="card" open={data.loans.length === 0}>
        <summary className="bank-summary">{t('ko.loan.new')}</summary>
        {data.members.length === 0 ? <p className="muted">{t('rv.ev.noMembers')}</p> : <LoanForm userId={user.id} members={data.members.filter((m) => m.active)} settings={data.settings} />}
      </details>
      <section className="card stack tight">
        <h2>{t('ko.loan.open', { n: open.length })}</h2>
        {open.length === 0 ? (
          <p className="muted">{t('ko.loan.none')}</p>
        ) : (
          <ul className="stack kop-loans">
            {open.map((x) => (
              <Item key={x.l.id} x={x} active />
            ))}
          </ul>
        )}
        {done.length > 0 && (
          <details>
            <summary className="bank-summary">{t('ko.loan.closed', { n: done.length })}</summary>
            <ul className="stack kop-loans">
              {done.map((x) => (
                <Item key={x.l.id} x={x} active={false} />
              ))}
            </ul>
          </details>
        )}
      </section>
    </>
  );
}
