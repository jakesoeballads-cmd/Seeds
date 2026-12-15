import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getOgInputs, getOgLands, getOgLots, getOgSales } from '@/lib/tani-organik-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV setahun: ?jenis=panen|penjualan|input&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const raw = req.nextUrl.searchParams.get('jenis');
  const kind = raw === 'penjualan' || raw === 'input' ? raw : 'panen';
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), todayIn());
  let rows: (string | number)[][];
  try {
    const lands = await getOgLands(supabase, user.id);
    const ln = (id: string | null) => (id ? (lands.find((l) => l.id === id)?.name ?? '') : '');
    if (kind === 'input') {
      const list = await getOgInputs(supabase, user.id, y);
      rows = [
        [t('bs.date'), t('og.in.kind'), t('og.in.product'), t('og.land.one'), t('og.in.source'), t('og.in.supplier'), t('th.qty'), t('kb.unit'), t('og.in.allowedShort'), t('bs.note')],
        ...list.reverse().map((i) => [i.date, t('og.ik.' + i.kind), i.product, ln(i.land_id), t('og.src.' + i.source), i.supplier, Number(i.quantity), i.unit, i.allowed ? t('og.yes') : t('og.no'), i.note]),
      ];
    } else if (kind === 'penjualan') {
      const list = await getOgSales(supabase, user.id, y);
      const lots = await getOgLots(supabase, user.id, { start: '2000-01-01', end: y.end });
      const lot = new Map(lots.map((l) => [l.id, l]));
      rows = [
        [t('bs.date'), t('og.lot.code'), t('kb.crop'), t('og.sale.buyer'), t('og.sale.channel'), 'kg', t('og.sale.amount'), t('bs.note')],
        ...list.reverse().map((s) => [s.date, lot.get(s.lot_id)?.code ?? '', lot.get(s.lot_id)?.crop ?? '', s.buyer, t('og.ch.' + s.channel), Number(s.kg), Number(s.amount), s.note]),
      ];
    } else {
      const list = await getOgLots(supabase, user.id, y);
      rows = [[t('og.lot.date'), t('og.lot.code'), t('kb.crop'), t('og.land.one'), 'kg', t('og.lot.grade'), t('bs.note')], ...list.reverse().map((l) => [l.date, l.code, l.crop, ln(l.land_id), Number(l.kg), l.grade, l.note])];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="tani-organik-${kind}-${y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
