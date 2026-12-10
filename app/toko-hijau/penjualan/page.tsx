import Link from 'next/link';
import { SaleForm } from '@/components/toko/SaleForm';
import { TxList } from '@/components/toko/TxList';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { summarizeShop } from '@/lib/toko-hijau';
import { getProducts, getSales } from '@/lib/toko-hijau-data';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Kasir: catat penjualan, lalu daftar penjualan hari ini. */
export default async function SalesPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  let data;
  try {
    const [products, sales] = await Promise.all([getProducts(supabase, user.id), getSales(supabase, user.id, { start: today, end: addDays(today, 1) })]);
    data = { products, sales };
  } catch {
    return null;
  }
  const active = data.products.filter((p) => p.active);
  if (active.length === 0)
    return (
      <p className="alert info">
        <Link href="/toko-hijau/produk">{t('th.start.products')}</Link>
      </p>
    );
  const s = summarizeShop(data.sales);
  return (
    <>
      <SaleForm products={active} />
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('th.sale.today')}</h2>
          <strong>{f.rp(s.revenue)}</strong>
        </div>
        <TxList sales={data.sales} />
      </section>
    </>
  );
}
