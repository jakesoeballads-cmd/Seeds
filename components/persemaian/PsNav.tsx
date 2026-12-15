'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiChartBar, mdiSeedOutline, mdiTagOutline, mdiTruckDeliveryOutline, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/persemaian', key: 'ps.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/persemaian/batch', key: 'ps.nav.batch', icon: mdiSeedOutline },
  { href: '/persemaian/keluar', key: 'ps.nav.out', icon: mdiTruckDeliveryOutline },
  { href: '/persemaian/jenis', key: 'ps.nav.species', icon: mdiTagOutline },
  { href: '/persemaian/laporan', key: 'ps.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku persemaian. */
export function PsNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('ps.title')}>
      {TABS.map((x) => {
        const on = x.href === '/persemaian' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
