import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getKbActivities, getKbHarvests, getKbPlantings, getKbPlots } from '@/lib/kebun-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV setahun: ?jenis=panen|tanam|perawatan&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const raw = req.nextUrl.searchParams.get('jenis');
  const kind = raw === 'tanam' || raw === 'perawatan' ? raw : 'panen';
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), todayIn());
  let rows: (string | number)[][];
  try {
    const plots = await getKbPlots(supabase, user.id);
    const pn = (id: string | null) => (id ? (plots.find((p) => p.id === id)?.name ?? '') : '');
    if (kind === 'tanam') {
      const list = (await getKbPlantings(supabase, user.id, y.start)).filter((p) => p.date >= y.start && p.date < y.end);
      rows = [[t('kb.plant.date'), t('kb.crop'), t('kb.plot.one'), t('th.qty'), t('kb.unit'), t('kb.plant.expected'), t('kb.plant.status'), t('bs.note')], ...list.reverse().map((p) => [p.date, p.crop, pn(p.plot_id), Number(p.quantity), t('kb.u.' + p.unit), p.expected_harvest ?? '', t('kb.st.' + p.status), p.note])];
    } else if (kind === 'perawatan') {
      const list = await getKbActivities(supabase, user.id, y);
      rows = [[t('bs.date'), t('kb.act.kind'), t('kb.plot.one'), t('th.qty'), t('kb.act.people'), t('kb.act.hours'), t('bs.note')], ...list.reverse().map((a) => [a.date, t('kb.act.' + a.kind), pn(a.plot_id), Number(a.quantity), a.participants, Number(a.hours), a.note])];
    } else {
      const list = await getKbHarvests(supabase, user.id, y);
      rows = [[t('bs.date'), t('kb.crop'), t('kb.plot.one'), 'kg', t('kb.harv.use'), t('kb.harv.amount'), t('kb.harv.recipient'), t('bs.note')], ...list.reverse().map((h) => [h.date, h.crop, pn(h.plot_id), Number(h.kg), t('kb.use.' + h.use), h.amount, h.recipient, h.note])];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="kebun-${kind}-${y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
