'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiBarley, mdiChartBar, mdiFlaskOutline, mdiMapMarkerRadiusOutline, mdiTruckDeliveryOutline, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/tani-organik', key: 'og.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/tani-organik/panen', key: 'og.nav.lots', icon: mdiBarley },
  { href: '/tani-organik/penjualan', key: 'og.nav.sales', icon: mdiTruckDeliveryOutline },
  { href: '/tani-organik/input', key: 'og.nav.inputs', icon: mdiFlaskOutline },
  { href: '/tani-organik/lahan', key: 'og.nav.lands', icon: mdiMapMarkerRadiusOutline },
  { href: '/tani-organik/laporan', key: 'og.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku tani organik. */
export function OgNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('og.title')}>
      {TABS.map((x) => {
        const on = x.href === '/tani-organik' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
