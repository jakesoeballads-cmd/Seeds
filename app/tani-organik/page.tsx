import Link from 'next/link';
import { mdiAlertOutline, mdiBarley, mdiCashMultiple, mdiCertificateOutline, mdiPackageVariantClosed, mdiPlus } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { certStatus, conversionMonths, lotBalances, summarizeOg } from '@/lib/tani-organik';
import { getOgCerts, getOgInputs, getOgLands, getOgLots, getOgSales, getOgSalesOfLots } from '@/lib/tani-organik-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Ringkasan: angka tahun ini, peringatan (sertifikat, input tidak sesuai), stok lot, lahan, penjualan terakhir. */
export default async function OgHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  const y = yearRange(null, today);
  let data;
  try {
    const [lands, certs, inputs, yearLots, recentLots, sales] = await Promise.all([
      getOgLands(supabase, user.id),
      getOgCerts(supabase, user.id),
      getOgInputs(supabase, user.id, y),
      getOgLots(supabase, user.id, y),
      getOgLots(supabase, user.id, { start: addDays(today, -400), end: addDays(today, 2) }),
      getOgSales(supabase, user.id, y),
    ]);
    const lotSales = await getOgSalesOfLots(supabase, user.id, recentLots);
    data = { lands, certs, inputs, yearLots, recentLots, sales, lotSales };
  } catch {
    return null;
  }
  const { lands, certs, inputs, yearLots, recentLots, sales, lotSales } = data;
  if (lands.length === 0 && recentLots.length === 0 && inputs.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('og.start.title')}</h2>
        <p>{t('rv.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/tani-organik/lahan">{t('og.start.lands')}</Link>
          </li>
          <li>
            <Link href="/tani-organik/input">{t('og.start.inputs')}</Link>
          </li>
          <li>
            <Link href="/tani-organik/panen">{t('og.start.lots')}</Link>
          </li>
          <li>
            <Link href="/tani-organik/penjualan">{t('og.start.sales')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const s = summarizeOg(y, yearLots, sales, inputs);
  const bal = lotBalances(recentLots, lotSales);
  const stock = recentLots.filter((l) => bal[l.id].left > 0);
  const stockKg = stock.reduce((a, l) => a + bal[l.id].left, 0);
  const active = lands.filter((l) => l.active);
  const area = (st: string) => active.filter((l) => l.status === st).reduce((a, l) => a + Number(l.area_m2), 0);
  const certWarn = certs.map((c) => ({ c, st: certStatus(c, today) })).filter((x) => x.st.state === 'expired' || x.st.state === 'soon');
  const validCert = certs.some((c) => certStatus(c, today).state !== 'expired');
  const lotById = new Map(recentLots.map((l) => [l.id, l]));
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/tani-organik/panen">
          <Icon path={mdiPlus} /> {t('og.lot.new')}
        </Link>
        <Link className="btn ghost" href="/tani-organik/penjualan">
          <Icon path={mdiPlus} /> {t('og.sale.new')}
        </Link>
        <Link className="btn ghost" href="/tani-organik/input">
          <Icon path={mdiPlus} /> {t('og.in.new')}
        </Link>
      </div>
      {(certWarn.length > 0 || s.notAllowed.length > 0) && (
        <div className="stack tight">
          {certWarn.map(({ c, st }) => (
            <p key={c.id} className="alert info">
              <Icon path={mdiAlertOutline} /> {t(st.state === 'expired' ? 'og.warn.certExpired' : 'og.warn.certSoon', { name: t('og.cs.' + c.scheme), n: st.days, date: f.date(c.expires!) })}{' '}
              <Link href="/tani-organik/lahan">{t('og.nav.lands')}</Link>
            </p>
          ))}
          {s.notAllowed.length > 0 && (
            <p className="alert info">
              <Icon path={mdiAlertOutline} /> {t('og.warn.inputs', { n: s.notAllowed.length })} <Link href="/tani-organik/laporan">{t('og.nav.report')}</Link>
            </p>
          )}
        </div>
      )}
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('og.stat.harvest')}</span>
          <span className="stat-value">
            <Icon path={mdiBarley} /> {num(s.kg)} kg
          </span>
          <span className="muted">{t('og.stat.lots', { n: yearLots.length, crops: s.crops.filter((c) => c.lots).length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('og.stat.sales')}</span>
          <span className="stat-value">
            <Icon path={mdiCashMultiple} /> {f.rp(s.amount)}
          </span>
          <span className="muted">{t('og.stat.soldKg', { kg: num(s.soldKg), n: s.buyers })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('og.stat.stock')}</span>
          <span className="stat-value">
            <Icon path={mdiPackageVariantClosed} /> {num(stockKg)} kg
          </span>
          <span className="muted">{t('og.stat.stockLots', { n: stock.length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('og.stat.land')}</span>
          <span className="stat-value">
            <Icon path={mdiCertificateOutline} /> {num(area('organik'))} m²
          </span>
          <span className="muted">{t('og.stat.conv', { m2: num(area('konversi')) })}</span>
          {!validCert && <span className="muted small-print">{t('og.stat.noCert')}</span>}
        </div>
      </div>
      {stock.length > 0 && (
        <section className="card stack tight">
          <div className="list-header">
            <h2>{t('og.stockTitle')}</h2>
            <Link href="/tani-organik/panen">{t('og.nav.lots')}</Link>
          </div>
          <ul className="history bank-entries">
            {stock.slice(0, 8).map((l) => (
              <li key={l.id}>
                <span>
                  <code className="og-code">{l.code}</code> <strong>{l.crop}</strong>
                  <span className="muted"> · {f.date(l.date)}</span>
                </span>
                <span className="row nowrap">
                  <strong>{num(bal[l.id].left)} kg</strong>
                  <Link className="btn small" href={`/tani-organik/penjualan?lot=${l.id}`}>
                    {t('og.lot.sell')}
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {active.length > 0 && (
        <section className="card stack tight">
          <div className="list-header">
            <h2>{t('og.land.title')}</h2>
            <Link href="/tani-organik/lahan">{t('og.nav.lands')}</Link>
          </div>
          <div className="kb-map">
            {active.map((l) => {
              const mo = l.status === 'konversi' ? conversionMonths(l.conversion_start, today) : 0;
              return (
                <div key={l.id} className={`kb-plot og-${l.status}${l.status === 'organik' ? ' on' : ''}`}>
                  <strong>{l.name}</strong>
                  <span className="muted small-print">
                    {t('og.ls.' + l.status)}
                    {Number(l.area_m2) > 0 && ` · ${num(Number(l.area_m2))} m²`}
                  </span>
                  {mo > 0 && <span className="small-print">{t('og.land.months', { n: mo })}</span>}
                </div>
              );
            })}
          </div>
        </section>
      )}
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('og.recent')}</h2>
          <Link href="/tani-organik/penjualan">{t('og.nav.sales')}</Link>
        </div>
        {sales.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {sales.slice(0, 6).map((x) => (
              <li key={x.id}>
                <span>
                  <span className="muted">{f.date(x.date)}</span> · <strong>{x.buyer || t('og.sale.noBuyer')}</strong>
                  {lotById.get(x.lot_id) && <span className="muted"> · {lotById.get(x.lot_id)!.crop}</span>} · <span className="eco-badge">{t('og.ch.' + x.channel)}</span>
                </span>
                <span className="bank-amount">
                  <strong>{num(Number(x.kg))} kg</strong>
                  {Number(x.amount) > 0 && <span className="plus small-print">{f.rp(Number(x.amount))}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
