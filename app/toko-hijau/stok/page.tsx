import Link from 'next/link';
import { RestockForm } from '@/components/toko/RestockForm';
import { TxList } from '@/components/toko/TxList';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { getProducts, getRestocks } from '@/lib/toko-hijau-data';

export const dynamic = 'force-dynamic';

/** Stok masuk: form dan daftar bulan ini. ?produk=<id> memilih produk lebih dulu. */
export default async function RestockPage({ searchParams }: { searchParams: Promise<{ produk?: string }> }) {
  const sp = await searchParams;
  const { t } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const m = monthRange(null, todayIn());
  let data;
  try {
    const [products, restocks] = await Promise.all([getProducts(supabase, user.id), getRestocks(supabase, user.id, m)]);
    data = { products, restocks };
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
  const initial = active.some((p) => p.id === sp.produk) ? sp.produk : undefined;
  return (
    <>
      <section className="card stack tight">
        <h2>{t('th.stock.add')}</h2>
        <RestockForm key={initial ?? 'baru'} products={active} initial={initial} />
      </section>
      <section className="card stack tight">
        <h2>{t('th.stock.month')}</h2>
        <TxList restocks={data.restocks} />
      </section>
    </>
  );
}
