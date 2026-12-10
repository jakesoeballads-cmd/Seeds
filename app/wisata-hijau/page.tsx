import Link from 'next/link';
import { mdiAccountGroupOutline, mdiCashMultiple, mdiHandCoinOutline, mdiPlus, mdiSprout } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { BookingList } from '@/components/wisata/BookingList';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { addDays, quotaGrid, summarizeEco } from '@/lib/wisata-hijau';
import { getBookings, getPackages, getPartners } from '@/lib/wisata-hijau-data';

export const dynamic = 'force-dynamic';

/** Ringkasan wisata hijau: angka bulan ini, tamu 14 hari ke depan, dan sisa kuota per paket. */
export default async function WisataHome() {
  const { t, f, lang } = await getI18n();
  const weekday = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-GB' : 'id-ID', { weekday: 'short', timeZone: 'UTC' });
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  const month = monthRange(null, today);
  const until = addDays(today, 14);
  let data;
  try {
    const [packages, partners, monthRows, upcoming] = await Promise.all([
      getPackages(supabase, user.id),
      getPartners(supabase, user.id),
      getBookings(supabase, user.id, month),
      getBookings(supabase, user.id, { start: today, end: until }),
    ]);
    data = { packages, partners, monthRows, upcoming };
  } catch {
    return null; // Tabel belum ada: pesannya ditampilkan oleh layout.
  }
  const { packages, partners, monthRows, upcoming } = data;

  if (packages.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('wh.start.title')}</h2>
        <p>{t('wh.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/wisata-hijau/paket">{t('wh.start.packages')}</Link>
          </li>
          <li className={partners.length ? 'done' : ''}>
            <Link href="/wisata-hijau/mitra">{t('wh.start.partners')}</Link>
          </li>
          <li>{t('wh.start.booking')}</li>
        </ol>
      </section>
    );
  }

  const s = summarizeEco(monthRows);
  const active = packages.filter((p) => p.active);
  const grid = quotaGrid(active.filter((p) => p.capacity > 0), upcoming, today, 14);
  const next = upcoming.filter((b) => b.status === 'dipesan');

  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/wisata-hijau/pemesanan#baru">
          <Icon path={mdiPlus} /> {t('wh.bk.new')}
        </Link>
        <Link className="btn ghost" href="/wisata-hijau/paket">{t('wh.nav.packages')}</Link>
        <Link className="btn ghost" href="/wisata-hijau/mitra">{t('wh.nav.partners')}</Link>
      </div>
      <h2 className="bank-sub">{t('bs.thisMonth', { month: f.monthYear(month.start) })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('wh.stat.guests')}</span>
          <span className="stat-value">
            <Icon path={mdiAccountGroupOutline} /> {f.num(s.guests)}
          </span>
          <span className="muted">{t('wh.stat.visits', { n: s.done, b: s.booked })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('wh.stat.revenue')}</span>
          <span className="stat-value">
            <Icon path={mdiCashMultiple} /> {f.rp(s.revenue)}
          </span>
          {s.unpaid > 0 && <span className="muted">{t('wh.stat.unpaid', { amount: f.rp(s.unpaid) })}</span>}
        </div>
        <div className="stat">
          <span className="stat-label">{t('wh.stat.local')}</span>
          <span className="stat-value">
            <Icon path={mdiHandCoinOutline} /> {f.rp(s.local)}
          </span>
          <span className="muted">{t('wh.stat.localPct', { pct: f.num(s.localPct, { style: 'percent', maximumFractionDigits: 0 }) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('wh.stat.impact')}</span>
          <span className="stat-value">
            <Icon path={mdiSprout} /> {t('wh.treesN', { n: f.num(s.trees) })}
          </span>
          <span className="muted">
            {f.num(s.wasteKg, { maximumFractionDigits: 1 })} kg · {f.rp(s.conservation)}
          </span>
        </div>
      </div>

      {grid.rows.length > 0 && (
        <section className="card stack tight">
          <h2>{t('wh.quota.title')}</h2>
          <div className="table-wrap">
            <table className="table eco-quota">
              <thead>
                <tr>
                  <th>{t('wh.bk.package')}</th>
                  {grid.dates.map((d) => (
                    <th key={d} className="num">
                      {f.num(Number(d.slice(8)))}
                      <br />
                      <span className="muted small-print">{weekday.format(new Date(d + 'T00:00:00Z'))}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.rows.map((r) => (
                  <tr key={r.pkg.id}>
                    <td>
                      {r.pkg.name}
                      <br />
                      <span className="muted small-print">{t('wh.bk.capacity', { n: r.pkg.capacity })}</span>
                    </td>
                    {r.cells.map((c) => (
                      <td key={c.date} className={`num q-${c.left === 0 ? 'full' : c.used > 0 ? 'some' : 'free'}`} title={t('wh.quota.cell', { used: c.used, cap: c.capacity })}>
                        {c.left}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small-print">{t('wh.quota.hint')}</p>
        </section>
      )}

      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('wh.upcoming')}</h2>
          <Link href="/wisata-hijau/pemesanan">{t('wh.nav.bookings')}</Link>
        </div>
        <BookingList rows={next} />
      </section>
    </>
  );
}
