import Link from 'next/link';
import { DepositForm } from '@/components/bank/DepositForm';
import { getCustomers, getTypes } from '@/lib/bank-sampah-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Catat setoran sampah nasabah. ?nasabah=<id> memilih nasabah lebih dulu. */
export default async function DepositPage({ searchParams }: { searchParams: Promise<{ nasabah?: string }> }) {
  const sp = await searchParams;
  const { t } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let customers, types;
  try {
    [customers, types] = await Promise.all([getCustomers(supabase, user.id), getTypes(supabase, user.id)]);
  } catch {
    return null;
  }
  const active = customers.filter((c) => c.active);
  const activeTypes = types.filter((x) => x.active);
  if (activeTypes.length === 0 || active.length === 0)
    return (
      <p className="alert info">
        {activeTypes.length === 0 ? <Link href="/bank-sampah/jenis">{t('bs.start.types')}</Link> : <Link href="/bank-sampah/nasabah">{t('bs.start.customers')}</Link>}
      </p>
    );
  const initial = active.some((c) => c.id === sp.nasabah) ? sp.nasabah : undefined;
  return <DepositForm key={initial ?? 'baru'} customers={active} types={activeTypes} initialCustomer={initial} />;
}
