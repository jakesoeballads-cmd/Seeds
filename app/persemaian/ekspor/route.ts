import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { getPsBook } from '@/lib/persemaian-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV setahun: ?jenis=batch|keluar&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const kind = req.nextUrl.searchParams.get('jenis') === 'keluar' ? 'keluar' : 'batch';
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), todayIn());
  const inR = (d: string) => d >= y.start && d < y.end;
  let rows: (string | number)[][];
  try {
    const { species, batches, moves } = await getPsBook(supabase, user.id);
    const sp = new Map(species.map((s) => [s.id, s.name]));
    const batch = new Map(batches.map((b) => [b.id, b]));
    if (kind === 'keluar') {
      rows = [
        [t('bs.date'), t('ps.o.kind'), t('ps.species'), t('ps.b.code'), t('ps.o.qty'), t('ps.sp.price'), 'Rp', t('ps.o.party'), t('ps.o.place'), t('ps.o.cause'), t('bs.note')],
        ...moves
          .filter((m) => inR(m.date))
          .reverse()
          .map((m) => {
            const b = batch.get(m.batch_id);
            return [m.date, t('ps.o.k.' + m.kind), sp.get(b?.species_id ?? '') ?? '', b?.code ?? '', m.qty, m.price, m.qty * m.price, m.party, m.place, m.cause ? t('ps.c.' + m.cause) : '', m.note];
          }),
      ];
    } else {
      rows = [
        [t('ps.b.code'), t('ps.species'), t('ps.b.method'), t('ps.b.sown'), t('ps.b.qty'), t('ps.b.alive'), t('ps.b.checkedOn'), t('ps.b.readyCol'), t('ps.b.place'), t('bs.note')],
        ...batches
          .filter((b) => inR(b.sown))
          .reverse()
          .map((b) => [b.code, sp.get(b.species_id) ?? '', t('ps.m.' + b.method), b.sown, b.sown_qty, b.alive ?? '', b.checked_on ?? '', b.ready_on ?? '', b.place, b.note]),
      ];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="persemaian-${kind}-${y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
