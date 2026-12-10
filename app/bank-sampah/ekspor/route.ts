import { NextResponse, type NextRequest } from 'next/server';
import { buildLedger, monthRange, summarize, toCsv, todayIn } from '@/lib/bank-sampah';
import { getBalances, getCustomers, getDeposits, getPayouts } from '@/lib/bank-sampah-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV: ?jenis=rekap|transaksi|nasabah&bulan=YYYY-MM. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const kind = req.nextUrl.searchParams.get('jenis') ?? 'rekap';
  const m = monthRange(req.nextUrl.searchParams.get('bulan'), todayIn());
  const unit = (u: string) => t('bs.unit.' + u);
  let rows: (string | number)[][];

  try {
    if (kind === 'nasabah') {
      const [customers, balances] = await Promise.all([getCustomers(supabase, user.id), getBalances(supabase, user.id)]);
      const bal = new Map(balances.map((b) => [b.customer_id, b]));
      rows = [
        [t('bs.cust.code'), t('bs.cust.name'), t('bs.cust.phone'), t('bs.cust.address'), t('bs.csv.status'), t('bs.csv.deposited'), t('bs.csv.paid'), t('bs.balance'), t('bs.cust.last')],
        ...customers.map((c) => {
          const b = bal.get(c.id);
          return [c.code, c.name, c.phone, c.address, c.active ? t('bs.csv.active') : t('bs.cust.inactive'), Number(b?.deposited ?? 0), Number(b?.paid_out ?? 0), Number(b?.balance ?? 0), b?.last_date ?? ''];
        }),
      ];
    } else {
      const [deposits, payouts, customers] = await Promise.all([getDeposits(supabase, user.id, m), getPayouts(supabase, user.id, m), getCustomers(supabase, user.id)]);
      if (kind === 'transaksi') {
        const cust = new Map(customers.map((c) => [c.id, c]));
        rows = [[t('bs.date'), t('bs.cust.code'), t('bs.cust.name'), t('bs.csv.kind'), t('bs.type.name'), t('bs.rep.qty'), t('bs.type.unit'), t('bs.type.price'), t('bs.csv.amount'), t('bs.note')]];
        for (const r of buildLedger(deposits, payouts)) {
          const c = cust.get(r.customer_id);
          if (r.kind === 'payout') rows.push([r.date, c?.code ?? '', c?.name ?? '', t('bs.payout'), '', '', '', '', r.amount, r.note]);
          else for (const it of r.items) rows.push([r.date, c?.code ?? '', c?.name ?? '', t('bs.csv.deposit'), it.type_name, Number(it.quantity), unit(it.unit), it.price, it.amount, r.note]);
        }
      } else {
        const s = summarize(deposits, payouts);
        rows = [
          [t('bs.type.name'), t('bs.rep.qty'), t('bs.type.unit'), t('bs.rep.value')],
          ...s.byType.map((r) => [r.name, r.quantity, unit(r.unit), r.amount]),
          [],
          [t('bs.stat.deposits'), s.depositTotal],
          [t('bs.rep.payouts'), s.payoutTotal],
          [t('bs.csv.depositCount'), s.depositCount],
          [t('bs.csv.activeCustomers'), s.activeCustomers],
        ];
      }
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }

  const name = kind === 'nasabah' ? `nasabah-${todayIn()}` : `${kind === 'transaksi' ? 'transaksi' : 'rekap'}-${m.ym}`;
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="bank-sampah-${name}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
