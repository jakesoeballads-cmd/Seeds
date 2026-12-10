import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { BookingForm } from '@/components/wisata/BookingForm';
import { BookingList } from '@/components/wisata/BookingList';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { getBookings, getPackages, getPartners } from '@/lib/wisata-hijau-data';

export const dynamic = 'force-dynamic';

/** Pemesanan per bulan kunjungan, dengan form pemesanan baru. ?bulan=YYYY-MM, ?status=dipesan|datang|batal. */
export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ bulan?: string; status?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [packages, partners, rows] = await Promise.all([getPackages(supabase, user.id), getPartners(supabase, user.id), getBookings(supabase, user.id, m)]);
    data = { packages, partners, rows };
  } catch {
    return null;
  }
  const active = data.packages.filter((p) => p.active);
  const status = ['dipesan', 'datang', 'batal'].includes(sp.status ?? '') ? sp.status : '';
  const shown = status ? data.rows.filter((b) => b.status === status) : data.rows;
  const href = (o: { bulan?: string; status?: string }) => {
    const q = new URLSearchParams();
    q.set('bulan', o.bulan ?? m.ym);
    const s = o.status ?? status;
    if (s) q.set('status', s);
    return `/wisata-hijau/pemesanan?${q}`;
  };

  return (
    <>
      <details className="card" id="baru" open={data.rows.length === 0}>
        <summary className="bank-summary">{t('wh.bk.new')}</summary>
        {active.length === 0 ? (
          <p className="alert info">
            <Link href="/wisata-hijau/paket">{t('wh.start.packages')}</Link>
          </p>
        ) : (
          <BookingForm packages={active} partners={data.partners} />
        )}
      </details>

      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={href({ bulan: m.prev })} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={href({ bulan: m.next })} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <nav className="row eco-filter" aria-label={t('wh.bk.status')}>
          {['', 'dipesan', 'datang', 'batal'].map((s) => (
            <Link key={s || 'semua'} className={`chip${s === status ? ' on' : ''}`} href={href({ status: s })} aria-current={s === status ? 'page' : undefined}>
              {s ? t('wh.st.' + s) : t('wh.all')} ({s ? data.rows.filter((b) => b.status === s).length : data.rows.length})
            </Link>
          ))}
        </nav>
        <BookingList rows={shown} />
      </section>
    </>
  );
}
