import { SpeciesList } from '@/components/persemaian/Species';
import { stockByBatch } from '@/lib/persemaian';
import { getPsBook } from '@/lib/persemaian-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Jenis bibit dengan harga, umur siap tanam, dan stok hidup saat ini. */
export default async function SpeciesPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getPsBook(supabase, user.id);
  } catch {
    return null;
  }
  const stock = stockByBatch(book.batches, book.moves);
  const per: Record<string, { stock: number; n: number }> = {};
  for (const b of book.batches) {
    const p = (per[b.species_id] ??= { stock: 0, n: 0 });
    p.stock += Math.max(0, stock[b.id]);
    p.n += 1;
  }
  const stats = Object.fromEntries(Object.entries(per).map(([id, p]) => [id, t('ps.sp.stat', { n: f.num(p.stock), b: p.n })]));
  return <SpeciesList userId={user.id} species={book.species} stats={stats} />;
}
