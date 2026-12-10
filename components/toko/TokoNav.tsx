'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiCashRegister, mdiChartBar, mdiPackageVariantClosed, mdiTagOutline, mdiTruckOutline, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/toko-hijau', key: 'th.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/toko-hijau/penjualan', key: 'th.nav.sales', icon: mdiCashRegister },
  { href: '/toko-hijau/produk', key: 'th.nav.products', icon: mdiTagOutline },
  { href: '/toko-hijau/stok', key: 'th.nav.restock', icon: mdiPackageVariantClosed },
  { href: '/toko-hijau/pemasok', key: 'th.nav.suppliers', icon: mdiTruckOutline },
  { href: '/toko-hijau/laporan', key: 'th.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku toko hijau. */
export function TokoNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('th.title')}>
      {TABS.map((x) => {
        const on = x.href === '/toko-hijau' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
