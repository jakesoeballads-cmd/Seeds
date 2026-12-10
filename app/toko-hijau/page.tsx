import Link from 'next/link';
import { mdiCashMultiple, mdiCashRegister, mdiPackageVariantPlus, mdiRecycle, mdiStorefrontOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { TxList } from '@/components/toko/TxList';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { lowStock, summarizeShop } from '@/lib/toko-hijau';
import { getProducts, getRecentShop, getSales } from '@/lib/toko-hijau-data';

export const dynamic = 'force-dynamic';

/** Ringkasan toko hijau: penjualan hari ini dan bulan ini, kemasan yang dihemat, produk lokal, stok menipis. */
export default async function TokoHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  const month = monthRange(null, today);
  let data;
  try {
    const [products, sales, recent] = await Promise.all([getProducts(supabase, user.id), getSales(supabase, user.id, month), getRecentShop(supabase, user.id, 10)]);
    data = { products, sales, recent };
  } catch {
    return null;
  }
  const { products, sales, recent } = data;
  if (products.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('th.start.title')}</h2>
        <p>{t('th.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/toko-hijau/produk">{t('th.start.products')}</Link>
          </li>
          <li>
            <Link href="/toko-hijau/stok">{t('th.start.stock')}</Link>
          </li>
          <li>{t('th.start.sale')}</li>
        </ol>
      </section>
    );
  }
  const s = summarizeShop(sales);
  const todaySum = summarizeShop(sales.filter((x) => x.date === today));
  const low = lowStock(products);
  const refill = Object.entries(s.refillQty).map(([u, q]) => `${f.num(q, { maximumFractionDigits: 1 })} ${t('th.unit.' + u)}`).join(' + ');

  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/toko-hijau/penjualan">
          <Icon path={mdiCashRegister} /> {t('th.sale.new')}
        </Link>
        <Link className="btn ghost" href="/toko-hijau/stok">
          <Icon path={mdiPackageVariantPlus} /> {t('th.stock.add')}
        </Link>
      </div>
      <h2 className="bank-sub">{t('bs.thisMonth', { month: f.monthYear(month.start) })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('th.stat.today')}</span>
          <span className="stat-value">
            <Icon path={mdiCashRegister} /> {f.rp(todaySum.revenue)}
          </span>
          <span className="muted">{t('th.stat.salesN', { n: todaySum.sales })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('th.stat.revenue')}</span>
          <span className="stat-value">
            <Icon path={mdiCashMultiple} /> {f.rp(s.revenue)}
          </span>
          <span className="muted">{t('th.stat.avg', { n: s.sales, avg: f.rp(s.avg) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('th.stat.containers')}</span>
          <span className="stat-value">
            <Icon path={mdiRecycle} /> {f.num(s.containers)}
          </span>
          <span className="muted">{refill ? t('th.stat.refill', { q: refill }) : t('th.stat.containersHint')}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('th.stat.local')}</span>
          <span className="stat-value">
            <Icon path={mdiStorefrontOutline} /> {f.num(s.localPct, { style: 'percent', maximumFractionDigits: 0 })}
          </span>
          <span className="muted">{t('th.stat.localAmount', { amount: f.rp(s.localRevenue) })}</span>
        </div>
      </div>

      {low.length > 0 && (
        <section className="card stack tight">
          <h2>{t('th.low.title')}</h2>
          <ul className="history">
            {low.map((p) => (
              <li key={p.id}>
                <span>{p.name}</span>
                <span className="row nowrap">
                  <span className="minus">
                    {f.num(Number(p.stock), { maximumFractionDigits: 2 })} / {f.num(Number(p.min_stock))} {t('th.unit.' + p.unit)}
                  </span>
                  <Link className="btn small ghost" href={`/toko-hijau/stok?produk=${p.id}`}>
                    {t('th.stock.add')}
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('bs.recent')}</h2>
          <Link href="/toko-hijau/laporan">{t('th.nav.report')}</Link>
        </div>
        <TxList sales={recent.sales} restocks={recent.restocks} limit={10} />
      </section>
    </>
  );
}
