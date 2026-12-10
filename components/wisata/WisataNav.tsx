'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiAccountGroupOutline, mdiCalendarCheckOutline, mdiChartBar, mdiMapMarkerPath, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/wisata-hijau', key: 'wh.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/wisata-hijau/pemesanan', key: 'wh.nav.bookings', icon: mdiCalendarCheckOutline },
  { href: '/wisata-hijau/paket', key: 'wh.nav.packages', icon: mdiMapMarkerPath },
  { href: '/wisata-hijau/mitra', key: 'wh.nav.partners', icon: mdiAccountGroupOutline },
  { href: '/wisata-hijau/laporan', key: 'wh.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku wisata hijau. */
export function WisataNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('wh.title')}>
      {TABS.map((x) => {
        const on = x.href === '/wisata-hijau' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
