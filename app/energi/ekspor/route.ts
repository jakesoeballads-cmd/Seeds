import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { isGas } from '@/lib/energi';
import { getEtBook } from '@/lib/energi-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV setahun: ?jenis=produksi|perawatan&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const kind = req.nextUrl.searchParams.get('jenis') === 'perawatan' ? 'perawatan' : 'produksi';
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), todayIn());
  const inR = (d: string) => d >= y.start && d < y.end;
  let rows: (string | number)[][];
  try {
    const { units, readings, maint } = await getEtBook(supabase, user.id);
    const unit = new Map(units.map((u) => [u.id, u]));
    if (kind === 'perawatan') {
      rows = [
        [t('bs.date'), t('et.unit'), t('et.mt.kind'), t('et.mt.downtime'), t('et.mt.cost'), t('et.mt.resolved'), t('bs.note')],
        ...maint
          .filter((m) => inR(m.date))
          .reverse()
          .map((m) => [m.date, unit.get(m.unit_id)?.name ?? '', t('et.mt.k.' + m.kind), Number(m.downtime_h), m.cost, m.resolved ? '1' : '0', m.note]),
      ];
    } else {
      rows = [
        [t('et.rd.date'), t('et.unit'), t('et.unit.kind'), t('et.rd.amount'), t('et.rd.unitCol'), t('et.rd.days'), t('bs.note')],
        ...readings
          .filter((r) => inR(r.date))
          .reverse()
          .map((r) => {
            const u = unit.get(r.unit_id);
            return [r.date, u?.name ?? '', u ? t('et.k.' + u.kind) : '', Number(r.amount), isGas(u?.kind ?? '') ? 'm3' : 'kWh', r.days, r.note];
          }),
      ];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="energi-${kind}-${y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
