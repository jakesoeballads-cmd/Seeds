'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiAccountGroupOutline, mdiChartBar, mdiScaleBalance, mdiTagOutline, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/bank-sampah', key: 'bs.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/bank-sampah/setoran', key: 'bs.nav.deposit', icon: mdiScaleBalance },
  { href: '/bank-sampah/nasabah', key: 'bs.nav.customers', icon: mdiAccountGroupOutline },
  { href: '/bank-sampah/jenis', key: 'bs.nav.types', icon: mdiTagOutline },
  { href: '/bank-sampah/laporan', key: 'bs.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku bank sampah. */
export function BankNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('bs.title')}>
      {TABS.map((x) => {
        const on = x.href === '/bank-sampah' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
