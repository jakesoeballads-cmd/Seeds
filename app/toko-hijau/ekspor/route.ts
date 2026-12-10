import { NextResponse, type NextRequest } from 'next/server';
import { monthRange, toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { summarizeShop } from '@/lib/toko-hijau';
import { getRestocks, getSales } from '@/lib/toko-hijau-data';

export const dynamic = 'force-dynamic';

/** Ekspor CSV: ?jenis=produk|penjualan|stok&bulan=YYYY-MM. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const raw = req.nextUrl.searchParams.get('jenis');
  const kind = raw === 'penjualan' || raw === 'stok' ? raw : 'produk';
  const m = monthRange(req.nextUrl.searchParams.get('bulan'), todayIn());
  const unit = (u: string) => t('th.unit.' + u);
  let rows: (string | number)[][];
  try {
    if (kind === 'stok') {
      const restocks = await getRestocks(supabase, user.id, m);
      rows = [[t('bs.date'), t('th.prod.name'), t('th.qty'), t('th.prod.unit'), t('th.prod.supplier'), t('th.stock.cost'), t('bs.note')], ...restocks.map((r) => [r.date, r.product_name, Number(r.quantity), unit(r.unit), r.supplier_name, r.cost, r.note])];
    } else {
      const sales = await getSales(supabase, user.id, m);
      if (kind === 'penjualan') {
        rows = [[t('bs.date'), t('th.sale.method'), t('th.prod.name'), t('th.qty'), t('th.prod.unit'), t('th.prod.price'), t('th.csv.amount'), t('th.prod.localShort'), t('th.sale.own'), t('bs.note')]];
        for (const s of sales) for (const it of s.items ?? []) rows.push([s.date, t('th.pay.' + s.method), it.product_name, Number(it.quantity), unit(it.unit), it.price, it.amount, it.local ? 1 : 0, it.own_container ? 1 : 0, s.note]);
      } else {
        const s = summarizeShop(sales);
        rows = [
          [t('th.prod.name'), t('th.qty'), t('th.prod.unit'), t('th.stat.revenue'), t('th.prod.localShort')],
          ...s.byProduct.map((r) => [r.name, r.quantity, unit(r.unit), r.amount, r.local ? 1 : 0]),
          [],
          [t('th.stat.revenue'), s.revenue],
          [t('th.csv.salesCount'), s.sales],
          [t('th.stat.containers'), s.containers],
          [t('th.stat.local'), s.localRevenue],
        ];
      }
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="toko-hijau-${kind}-${m.ym}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
