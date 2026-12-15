import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { SaleForm } from '@/components/tani-organik/Forms';
import { DeleteOg } from '@/components/tani-organik/Lands';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { lotBalances } from '@/lib/tani-organik';
import { getOgLots, getOgSales, getOgSalesOfLots } from '@/lib/tani-organik-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Penjualan per lot: form (lot setahun terakhir yang masih bersisa) dan daftar per bulan. ?lot=<id> memilih lot. */
export default async function SalesPage({ searchParams }: { searchParams: Promise<{ bulan?: string; lot?: string }> }) {
  const sp = await searchParams;
  const today = todayIn();
  const m = monthRange(sp.bulan, today);
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [lots, rows] = await Promise.all([getOgLots(supabase, user.id, { start: addDays(today, -400), end: addDays(today, 2) }), getOgSales(supabase, user.id, m)]);
    const sales = await getOgSalesOfLots(supabase, user.id, lots);
    data = { lots, rows, sales };
  } catch {
    return null;
  }
  const bal = lotBalances(data.lots, data.sales);
  const left = Object.fromEntries(Object.entries(bal).map(([k, v]) => [k, v.left]));
  const lotById = new Map(data.lots.map((l) => [l.id, l]));
  const kg = data.rows.reduce((s, x) => s + Number(x.kg), 0);
  const amount = data.rows.reduce((s, x) => s + Number(x.amount), 0);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 2 });
  return (
    <>
      <section className="card stack tight">
        <h2>{t('og.sale.new')}</h2>
        <SaleForm key={sp.lot ?? 'baru'} userId={user.id} lots={data.lots} left={left} from={sp.lot && left[sp.lot] > 0 ? sp.lot : undefined} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/tani-organik/penjualan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/tani-organik/penjualan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>
          {t('bs.rep.total')} <strong>{num(kg)} kg</strong> · <strong className="plus">{f.rp(amount)}</strong>
        </p>
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((s) => {
              const l = lotById.get(s.lot_id);
              return (
                <li key={s.id}>
                  <span className="stack tight">
                    <span>
                      <span className="muted">{f.date(s.date)}</span> · <strong>{s.buyer || t('og.sale.noBuyer')}</strong> · <span className="eco-badge">{t('og.ch.' + s.channel)}</span>
                      {l && (
                        <span className="muted">
                          {' '}
                          · <code className="og-code">{l.code}</code> {l.crop}
                        </span>
                      )}
                      {s.note && <span className="muted"> · {s.note}</span>}
                    </span>
                    <DeleteOg table="og_sales" id={s.id} />
                  </span>
                  <span className="bank-amount">
                    <strong>{num(Number(s.kg))} kg</strong>
                    {Number(s.amount) > 0 && <span className="plus small-print">{f.rp(Number(s.amount))}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
