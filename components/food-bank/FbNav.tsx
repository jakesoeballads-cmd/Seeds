'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiAccountGroupOutline, mdiChartBar, mdiHandHeartOutline, mdiTrayArrowDown, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/food-bank', key: 'fb.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/food-bank/masuk', key: 'fb.nav.in', icon: mdiTrayArrowDown },
  { href: '/food-bank/salur', key: 'fb.nav.out', icon: mdiHandHeartOutline },
  { href: '/food-bank/mitra', key: 'fb.nav.partners', icon: mdiAccountGroupOutline },
  { href: '/food-bank/laporan', key: 'fb.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku food bank. */
export function FbNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('fb.title')}>
      {TABS.map((x) => {
        const on = x.href === '/food-bank' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
