import { Suppliers } from '@/components/toko/Suppliers';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { getProducts, getSuppliers } from '@/lib/toko-hijau-data';

export const dynamic = 'force-dynamic';

/** Pemasok, dengan jumlah produk dari tiap pemasok. */
export default async function SuppliersPage() {
  const { t } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [suppliers, products] = await Promise.all([getSuppliers(supabase, user.id), getProducts(supabase, user.id)]);
    data = { suppliers, products };
  } catch {
    return null;
  }
  const counts: Record<string, number> = {};
  for (const p of data.products) if (p.supplier_id) counts[p.supplier_id] = (counts[p.supplier_id] ?? 0) + 1;
  return (
    <>
      <p className="muted">{t('th.sup.intro')}</p>
      <Suppliers userId={user.id} suppliers={data.suppliers} counts={counts} />
    </>
  );
}
