import Link from 'next/link';
import { notFound } from 'next/navigation';
import { mdiPlus } from '@mdi/js';
import { CustomerForm } from '@/components/bank/CustomerForm';
import { EntryList } from '@/components/bank/EntryList';
import { PayoutForm } from '@/components/bank/PayoutForm';
import { Icon } from '@/components/Icon';
import { buildLedger, type WasteCustomer } from '@/lib/bank-sampah';
import { getDeposits, getPayouts } from '@/lib/bank-sampah-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Buku tabungan satu nasabah: saldo, riwayat setoran dan penarikan, catat penarikan, ubah data. */
export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const { data: c, error } = await supabase
    .from('waste_customers')
    .select('id, code, name, phone, address, active, created_at')
    .eq('id', id)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (error) return null;
  if (!c) notFound();
  const customer = c as WasteCustomer;
  const [deposits, payouts] = await Promise.all([getDeposits(supabase, user.id, { customer: id }), getPayouts(supabase, user.id, { customer: id })]);
  const ledger = buildLedger(deposits, payouts);
  const balance = ledger.at(-1)?.balance ?? 0;
  const kg = deposits.flatMap((d) => d.items ?? []).filter((it) => it.unit === 'kg').reduce((s, it) => s + Number(it.quantity), 0);

  return (
    <>
      <p>
        <Link href="/bank-sampah/nasabah">← {t('bs.nav.customers')}</Link>
      </p>
      <section className="card bank-passbook">
        <div>
          <span className="muted">{t('bs.cust.no', { code: customer.code })}</span>
          <h2>{customer.name}</h2>
          {!customer.active && <span className="badge pending">{t('bs.cust.inactive')}</span>}
          <p className="muted">{[customer.phone, customer.address].filter(Boolean).join(' · ') || t('bs.cust.noContact')}</p>
        </div>
        <div className="bank-balance">
          <span className="stat-label">{t('bs.balance')}</span>
          <span className="stat-value">{f.rp(balance)}</span>
          <span className="muted">{t('bs.cust.totalKg', { kg: f.num(kg, { maximumFractionDigits: 1 }), n: deposits.length })}</span>
          <Link className="btn aksen small" href={`/bank-sampah/setoran?nasabah=${customer.id}`}>
            <Icon path={mdiPlus} /> {t('bs.nav.deposit')}
          </Link>
        </div>
      </section>

      <section className="card stack tight">
        <h2>{t('bs.passbook')}</h2>
        <EntryList rows={[...ledger].reverse()} showBalance />
      </section>

      {balance > 0 && (
        <section className="card stack tight">
          <h2>{t('bs.pay.title')}</h2>
          <PayoutForm customerId={customer.id} balance={balance} />
        </section>
      )}

      <details className="card">
        <summary className="bank-summary">{t('bs.cust.edit')}</summary>
        <CustomerForm userId={user.id} customer={customer} />
      </details>
    </>
  );
}
