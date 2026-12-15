import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { getFbDonors, getFbIn, getFbOut, getFbRecipients } from '@/lib/food-bank-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV setahun: ?jenis=masuk|keluar&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const kind = req.nextUrl.searchParams.get('jenis') === 'keluar' ? 'keluar' : 'masuk';
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), todayIn());
  let rows: (string | number)[][];
  try {
    if (kind === 'keluar') {
      const [list, recs] = await Promise.all([getFbOut(supabase, user.id, y), getFbRecipients(supabase, user.id)]);
      const rn = (id: string | null) => (id ? (recs.find((r) => r.id === id)?.name ?? '') : '');
      rows = [
        [t('bs.date'), t('fb.out.fate'), t('fb.out.recipient'), t('fb.category'), 'kg', t('fb.out.portions'), t('fb.out.people'), t('bs.note')],
        ...list.reverse().map((x) => [x.date, t('fb.fate.' + x.fate), rn(x.recipient_id), t('fb.cat.' + x.category), Number(x.kg), x.portions, x.people, x.note]),
      ];
    } else {
      const [list, donors] = await Promise.all([getFbIn(supabase, user.id, y), getFbDonors(supabase, user.id)]);
      const dn = (id: string | null) => (id ? (donors.find((d) => d.id === id)?.name ?? '') : '');
      rows = [[t('fb.in.date'), t('fb.in.donor'), t('fb.category'), 'kg', t('fb.in.best'), t('bs.note')], ...list.reverse().map((x) => [x.date, dn(x.donor_id), t('fb.cat.' + x.category), Number(x.kg), x.best_before ?? '', x.note])];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="food-bank-${kind}-${y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
