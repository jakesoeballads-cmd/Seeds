import Link from 'next/link';
import { notFound } from 'next/navigation';
import { mdiChevronLeft } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { DeleteBooking } from '@/components/wisata/BookingActions';
import { BookingForm } from '@/components/wisata/BookingForm';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { getBooking, getPackages, getPartners } from '@/lib/wisata-hijau-data';

export const dynamic = 'force-dynamic';

/** Ubah satu pemesanan: data tamu, status, lunas, bagian mitra warga, dan dampak kunjungan. */
export default async function BookingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ baru?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [booking, packages, partners] = await Promise.all([getBooking(supabase, user.id, id), getPackages(supabase, user.id), getPartners(supabase, user.id)]);
    data = { booking, packages, partners };
  } catch {
    return null;
  }
  const b = data.booking;
  if (!b) notFound();
  const pkgs = data.packages.filter((p) => p.active || p.id === b.package_id);

  return (
    <>
      <div className="row">
        <Link className="btn small ghost" href={`/wisata-hijau/pemesanan?bulan=${b.visit_date.slice(0, 7)}`}>
          <Icon path={mdiChevronLeft} /> {t('wh.nav.bookings')}
        </Link>
      </div>
      {sp.baru && <p className="alert success">{t('wh.bk.created', { date: f.date(b.visit_date) })}</p>}
      <h2 className="bank-sub">
        {b.guest_name} · {f.date(b.visit_date)}
      </h2>
      <BookingForm key={b.id + b.created_at} packages={pkgs} partners={data.partners} booking={b} />
      <DeleteBooking id={b.id} />
    </>
  );
}
