import { NextResponse, type NextRequest } from 'next/server';
import { monthRange, toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getRentals, getRentItems, getRepairs, getThrift } from '@/lib/servis-sewa-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

const inMonth = (d: string | null, m: { start: string; end: string }) => !!d && d >= m.start && d < m.end;

/** Ekspor CSV satu bulan: ?jenis=servis|sewa|thrift&bulan=YYYY-MM. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const raw = req.nextUrl.searchParams.get('jenis');
  const kind = raw === 'sewa' || raw === 'thrift' ? raw : 'servis';
  const m = monthRange(req.nextUrl.searchParams.get('bulan'), todayIn());
  let rows: (string | number)[][];
  try {
    if (kind === 'sewa') {
      const [items, rentals] = await Promise.all([getRentItems(supabase, user.id), getRentals(supabase, user.id, m.start)]);
      const name = new Map(items.map((i) => [i.id, i.name]));
      rows = [
        [t('sr.rent.item'), t('th.qty'), t('sr.rep.customer'), t('wh.phone'), t('sr.rent.start'), t('sr.rent.due'), t('rv.loan.return'), t('sr.rent.total'), t('sr.paid'), t('sr.rent.deposit'), t('bs.note')],
        ...rentals
          .filter((r) => inMonth(r.start_date, m))
          .reverse()
          .map((r) => [name.get(r.item_id) ?? '', r.quantity, r.customer, r.phone, r.start_date, r.due_date, r.returned_date ?? '', r.total, r.paid ? 1 : 0, r.deposit, r.note]),
      ];
    } else if (kind === 'thrift') {
      const thrift = await getThrift(supabase, user.id, m.start);
      rows = [
        [t('sr.th.dateIn'), t('sr.th.name'), t('rv.cash.category'), t('sr.th.source'), t('sr.th.consignor'), t('sr.th.cost'), t('sr.th.price'), t('sr.weight'), t('sr.rep.status'), t('bs.date'), t('sr.th.soldPrice')],
        ...thrift.reverse().map((x) => [x.date_in, x.name, t('sr.cat.' + x.category), t('sr.src.' + x.source), x.consignor, x.cost, x.price, Number(x.weight_kg), t('sr.thst.' + x.status), x.sold_date ?? '', x.sold_price ?? '']),
      ];
    } else {
      const repairs = await getRepairs(supabase, user.id, addDays(m.start, -365));
      rows = [
        [t('sr.rep.received'), t('sr.rep.customer'), t('wh.phone'), t('sr.rep.item'), t('rv.cash.category'), t('sr.rep.problem'), t('sr.rep.status'), t('sr.rep.estimate'), t('sr.rep.price'), t('sr.paid'), t('sr.rep.done'), t('sr.rep.picked'), t('sr.rep.warranty'), t('sr.weight'), t('bs.note')],
        ...repairs
          .filter((r) => inMonth(r.received, m) || inMonth(r.picked_date ?? r.done_date, m))
          .reverse()
          .map((r) => [r.received, r.customer, r.phone, r.item, t('sr.cat.' + r.category), r.problem, t('sr.status.' + r.status), r.estimate, r.price, r.paid ? 1 : 0, r.done_date ?? '', r.picked_date ?? '', r.warranty_days, Number(r.weight_kg), r.note]),
      ];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="servis-sewa-${kind}-${m.start.slice(0, 7)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
