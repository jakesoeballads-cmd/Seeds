import Link from 'next/link';
import type { LedgerRow } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { DeleteEntry } from './DeleteEntry';

/** Daftar transaksi (setoran +, penarikan −). `names` diisi bila daftar mencakup banyak nasabah. */
export async function EntryList({ rows, names, showBalance }: { rows: LedgerRow[]; names?: Map<string, string>; showBalance: boolean }) {
  const { t, f } = await getI18n();
  if (rows.length === 0) return <p className="muted">{t('bs.noEntries')}</p>;
  return (
    <ul className="history bank-entries">
      {rows.map((r) => (
        <li key={r.kind + r.id}>
          <span>
            <span className="muted">{f.date(r.date)}</span>
            {names && (
              <>
                {' · '}
                <Link href={`/bank-sampah/nasabah/${r.customer_id}`}>{names.get(r.customer_id) ?? '—'}</Link>
              </>
            )}
            <br />
            {r.kind === 'deposit'
              ? r.items.map((it) => `${it.type_name} ${f.num(Number(it.quantity), { maximumFractionDigits: 2 })} ${t('bs.unit.' + it.unit)}`).join(', ')
              : t('bs.payout')}
            {r.note && (
              <>
                <br />
                <span className="muted">“{r.note}”</span>
              </>
            )}
            <br />
            <DeleteEntry kind={r.kind} id={r.id} />
          </span>
          <span className="bank-amount">
            <strong className={r.kind === 'deposit' ? 'plus' : 'minus'}>
              {r.kind === 'deposit' ? '+' : '−'}
              {f.rp(Math.abs(r.amount))}
            </strong>
            {showBalance && <span className="muted">{t('bs.balanceAfter', { amount: f.rp(r.balance) })}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
