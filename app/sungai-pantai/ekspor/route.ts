import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { wasteByCleanup } from '@/lib/sungai-pantai';
import { getSgBook } from '@/lib/sungai-pantai-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV setahun: ?jenis=aksi|sampah|pantau&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const q = req.nextUrl.searchParams.get('jenis');
  const kind = q === 'sampah' || q === 'pantau' ? q : 'aksi';
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), todayIn());
  const inR = (d: string) => d >= y.start && d < y.end;
  let rows: (string | number)[][];
  try {
    const { sites, cleanups, waste, checks } = await getSgBook(supabase, user.id);
    const site = new Map(sites.map((s) => [s.id, s.name]));
    const cs = cleanups.filter((c) => inR(c.date)).reverse();
    if (kind === 'pantau') {
      rows = [
        [t('bs.date'), t('sg.site'), t('sg.ck.color'), t('sg.ck.trash'), t('sg.ck.smell'), 'pH', t('bs.note')],
        ...checks
          .filter((c) => inR(c.date))
          .reverse()
          .map((c) => [c.date, site.get(c.site_id) ?? '', t('sg.color.' + c.color), t('sg.trash.' + c.trash), c.smell ? '1' : '0', c.ph ?? '', c.note]),
      ];
    } else if (kind === 'sampah') {
      const byId = new Map(cs.map((c) => [c.id, c]));
      rows = [
        [t('bs.date'), t('sg.site'), t('fb.category'), 'kg', t('sg.cl.fate')],
        ...waste.filter((w) => byId.has(w.cleanup_id)).map((w) => {
          const c = byId.get(w.cleanup_id)!;
          return [c.date, site.get(c.site_id) ?? '', t('sg.cat.' + w.category), Number(w.kg), t('sg.fate.' + w.fate)];
        }),
      ];
    } else {
      const w = wasteByCleanup(waste);
      rows = [
        [t('bs.date'), t('sg.site'), t('sg.cl.volunteers'), t('sg.cl.hours'), t('sg.cl.length'), 'kg', t('sg.cl.partner'), t('bs.note')],
        ...cs.map((c) => [c.date, site.get(c.site_id) ?? '', c.volunteers, Number(c.hours), c.length_m, w[c.id]?.kg ?? 0, c.partner, c.note]),
      ];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="sungai-pantai-${kind}-${y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
