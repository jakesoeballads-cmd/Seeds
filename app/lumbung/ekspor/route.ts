import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { loanStatus } from '@/lib/lumbung';
import { getLbItems, getLbLedger, getLbMembers } from '@/lib/lumbung-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV setahun: ?jenis=mutasi|pinjaman&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const kind = req.nextUrl.searchParams.get('jenis') === 'pinjaman' ? 'pinjaman' : 'mutasi';
  const today = todayIn();
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), today);
  let rows: (string | number)[][];
  try {
    const [items, members, ledger] = await Promise.all([getLbItems(supabase, user.id), getLbMembers(supabase, user.id), getLbLedger(supabase, user.id)]);
    const iname = (id: string) => items.find((i) => i.id === id)?.name ?? '';
    const iunit = (id: string) => items.find((i) => i.id === id)?.unit ?? '';
    const mname = (id: string | null) => (id ? (members.find((m) => m.id === id)?.name ?? '') : '');
    const inR = (d: string) => d >= y.start && d < y.end;
    if (kind === 'pinjaman') {
      const list = ledger.loans.filter((l) => inR(l.date)).reverse();
      rows = [
        [t('lb.loan.date'), t('lb.member'), t('lb.item.one'), t('th.qty'), t('kb.unit'), t('lb.loan.fee'), t('lb.loan.due'), t('lb.rep.owed'), t('lb.rep.returned'), t('lb.rep.left'), t('bs.note')],
        ...list.map((l) => {
          const s = loanStatus(l, ledger.repays, today);
          return [l.date, mname(l.member_id), iname(l.item_id), Number(l.qty), iunit(l.item_id), Number(l.fee_pct), l.due ?? '', s.owed, s.paid, s.left, l.note];
        }),
      ];
    } else {
      const list = ledger.moves.filter((m) => inR(m.date)).reverse();
      rows = [
        [t('bs.date'), t('lb.csv.kind'), t('lb.item.one'), t('th.qty'), t('kb.unit'), t('lb.member'), t('lb.csv.party'), t('lb.households'), t('lb.amount'), t('bs.note')],
        ...list.map((m) => [m.date, t('lb.k.' + m.kind), iname(m.item_id), Number(m.qty), iunit(m.item_id), mname(m.member_id), m.party, m.households, Number(m.amount), m.note]),
      ];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="lumbung-${kind}-${y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
