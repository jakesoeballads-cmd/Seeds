import Link from 'next/link';
import type { EcoBooking } from '@/lib/wisata-hijau';
import { getI18n } from '@/lib/i18n-server';
import { BookingQuick } from './BookingActions';

/** Daftar pemesanan dengan status, lunas, dan tombol cepat. */
export async function BookingList({ rows, quick = true }: { rows: EcoBooking[]; quick?: boolean }) {
  const { t, f } = await getI18n();
  if (rows.length === 0) return <p className="muted">{t('wh.bk.none')}</p>;
  return (
    <ul className="history bank-entries eco-bookings">
      {rows.map((b) => (
        <li key={b.id} className={b.status === 'batal' ? 'inactive' : ''}>
          <span className="stack tight">
            <span>
              <span className="muted">{f.date(b.visit_date)}</span>
              {' · '}
              <Link href={`/wisata-hijau/pemesanan/${b.id}`}>
                <strong>{b.guest_name}</strong>
              </Link>
              {b.origin && <span className="muted"> ({b.origin})</span>}
            </span>
            <span className="muted">
              {b.package_name} · {t('wh.guestsN', { n: b.guests })}
            </span>
            {quick && <BookingQuick id={b.id} status={b.status} paid={b.paid} />}
          </span>
          <span className="bank-amount">
            <strong>{f.rp(b.total)}</strong>
            <span className={`eco-badge st-${b.status}`}>{t('wh.st.' + b.status)}</span>
            {b.status !== 'batal' && <span className={b.paid ? 'plus small-print' : 'minus small-print'}>{b.paid ? t('wh.paid') : t('wh.unpaid')}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
