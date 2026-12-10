import { NextResponse, type NextRequest } from 'next/server';
import { monthRange, toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { summarizeEco } from '@/lib/wisata-hijau';
import { getBookings } from '@/lib/wisata-hijau-data';

export const dynamic = 'force-dynamic';

/** Ekspor CSV: ?jenis=pemesanan|mitra&bulan=YYYY-MM. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const kind = req.nextUrl.searchParams.get('jenis') === 'mitra' ? 'mitra' : 'pemesanan';
  const m = monthRange(req.nextUrl.searchParams.get('bulan'), todayIn());
  let rows: (string | number)[][];
  try {
    const bookings = await getBookings(supabase, user.id, m);
    if (kind === 'mitra') {
      const s = summarizeEco(bookings);
      rows = [
        [t('wh.ptn.name'), t('wh.ptn.role'), t('wh.rep.visitsCol'), t('wh.rep.share')],
        ...s.byPartner.map((r) => [r.name, t('wh.role.' + r.role), r.visits, r.amount]),
        [],
        [t('wh.stat.revenue'), s.revenue],
        [t('wh.stat.local'), s.local],
      ];
    } else {
      rows = [
        [
          t('wh.bk.date'), t('wh.bk.guest'), t('wh.phone'), t('wh.bk.origin'), t('wh.bk.package'), t('wh.bk.guests'), t('wh.bk.total'),
          t('wh.bk.status'), t('wh.bk.paid'), t('wh.rep.share'), t('wh.bk.trees'), t('wh.bk.waste'), t('wh.bk.conservation'), t('bs.note'),
        ],
        ...bookings.map((b) => [
          b.visit_date, b.guest_name, b.guest_phone, b.origin, b.package_name, b.guests, b.total,
          t('wh.st.' + b.status), b.paid ? t('wh.paid') : t('wh.unpaid'), (b.shares ?? []).reduce((s, x) => s + x.amount, 0),
          b.trees, Number(b.waste_kg), b.conservation, b.note,
        ]),
      ];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="wisata-hijau-${kind}-${m.ym}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
