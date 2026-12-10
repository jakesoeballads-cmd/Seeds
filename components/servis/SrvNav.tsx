'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiChartBar, mdiHanger, mdiTent, mdiToolboxOutline, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/servis-sewa', key: 'sr.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/servis-sewa/servis', key: 'sr.nav.repair', icon: mdiToolboxOutline },
  { href: '/servis-sewa/sewa', key: 'sr.nav.rent', icon: mdiTent },
  { href: '/servis-sewa/thrift', key: 'sr.nav.thrift', icon: mdiHanger },
  { href: '/servis-sewa/laporan', key: 'sr.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku thrift, servis & sewa. */
export function SrvNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('sr.title')}>
      {TABS.map((x) => {
        const on = x.href === '/servis-sewa' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
