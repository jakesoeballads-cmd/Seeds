import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { checksByPlanting, survival } from '@/lib/kth';
import { getKtActivities, getKtChecks, getKtMembers, getKtPlantings, getKtPlots, getKtYields } from '@/lib/kth-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV setahun: ?jenis=tanam|hasil|kegiatan&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const raw = req.nextUrl.searchParams.get('jenis');
  const kind = raw === 'hasil' || raw === 'kegiatan' ? raw : 'tanam';
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), todayIn());
  let rows: (string | number)[][];
  try {
    const plots = await getKtPlots(supabase, user.id);
    const pn = (id: string | null) => (id ? (plots.find((p) => p.id === id)?.name ?? '') : '');
    if (kind === 'hasil') {
      const [list, members] = await Promise.all([getKtYields(supabase, user.id, y), getKtMembers(supabase, user.id)]);
      const mn = (id: string | null) => (id ? (members.find((m) => m.id === id)?.name ?? '') : '');
      rows = [
        [t('bs.date'), t('kt.yield.product'), t('th.qty'), t('kb.unit'), t('kt.yield.member'), t('kt.plot.one'), t('kt.yield.amount'), t('og.sale.buyer'), t('bs.note')],
        ...list.reverse().map((x) => [x.date, x.product, Number(x.quantity), t('kt.u.' + x.unit), mn(x.member_id), pn(x.plot_id), Number(x.amount), x.buyer, x.note]),
      ];
    } else if (kind === 'kegiatan') {
      const list = await getKtActivities(supabase, user.id, y);
      rows = [
        [t('bs.date'), t('kb.act.kind'), t('kt.plot.one'), t('kb.act.people'), t('kb.act.hours'), t('kt.act.seedlings'), t('bs.note')],
        ...list.reverse().map((a) => [a.date, t('kt.act.' + a.kind), pn(a.plot_id), a.participants, Number(a.hours), a.seedlings, a.note]),
      ];
    } else {
      const [list, checks] = await Promise.all([getKtPlantings(supabase, user.id, y), getKtChecks(supabase, user.id, y.start)]);
      const byP = checksByPlanting(checks);
      rows = [
        [t('kb.plant.date'), t('kt.species'), t('kt.plant.count'), t('kt.plot.one'), t('kt.plant.source'), t('kt.rep.alive'), t('kt.csv.checkDate'), t('bs.note')],
        ...list.reverse().map((p) => {
          const sv = survival(p, byP[p.id]);
          return [p.date, p.species, p.count, pn(p.plot_id), t('kt.src.' + p.source), sv ? sv.alive : '', sv ? sv.date : '', p.note];
        }),
      ];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="kth-${kind}-${y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
