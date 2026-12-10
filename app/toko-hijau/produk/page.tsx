import { Products } from '@/components/toko/Products';
import { getUser } from '@/lib/supabase/server';
import { getProducts, getSuppliers } from '@/lib/toko-hijau-data';

export const dynamic = 'force-dynamic';

/** Produk, harga, stok, dan batas stok minimum. */
export default async function ProductsPage() {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [products, suppliers] = await Promise.all([getProducts(supabase, user.id), getSuppliers(supabase, user.id)]);
    data = { products, suppliers };
  } catch {
    return null;
  }
  return <Products userId={user.id} products={data.products} suppliers={data.suppliers.filter((s) => s.active)} />;
}
