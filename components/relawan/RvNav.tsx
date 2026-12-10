'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiAccountGroupOutline, mdiCalendarCheckOutline, mdiCashMultiple, mdiChartBar, mdiTent, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/relawan', key: 'rv.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/relawan/kegiatan', key: 'rv.nav.events', icon: mdiCalendarCheckOutline },
  { href: '/relawan/anggota', key: 'rv.nav.members', icon: mdiAccountGroupOutline },
  { href: '/relawan/alat', key: 'rv.nav.items', icon: mdiTent },
  { href: '/relawan/kas', key: 'rv.nav.cash', icon: mdiCashMultiple },
  { href: '/relawan/laporan', key: 'rv.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku komunitas relawan. */
export function RvNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('rv.title')}>
      {TABS.map((x) => {
        const on = x.href === '/relawan' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
